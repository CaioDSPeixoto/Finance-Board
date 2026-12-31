import { randomBytes } from "node:crypto";
import { obterBanco } from "../firebase.ts";
import { donoDosCodigos } from "../servicos/preferencias.ts";
import { ErroDeNegocio } from "../erros.ts";
import { z, createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { esquemaAlteracoesDasPreferencias, esquemaDadosDaConfiguracaoDaRecuperacao, esquemaDadosDaTrocaDeSenha, esquemaPreferencias } from "../esquemas.ts";
import { configurarRecuperacao } from "../servicos/chavesDoUsuario.ts";
import { obterOrigemDaRequisicao, type AmbienteDaRequisicao } from "../middlewares.ts";
import { exigirDentroDoLimite, exigirDentroDoLimitePorConta } from "../servicos/limiteDeTentativas.ts";
import { conferirSenhaAtual, obterPreferencias, salvarPreferencias, trocarSenha } from "../servicos/preferencias.ts";
import { obterChavePrivada } from "../cifra/chavesDaRequisicao.ts";
import { gravarCookieDasChaves, gravarCookieDeSessao } from "../sessao.ts";
import { respostaDeErro } from "./comum.ts";

const MAXIMO_DE_TROCAS_DE_SENHA_POR_HORA = 5;
const JANELA_DA_TROCA_DE_SENHA_EM_MINUTOS = 60;
const seguranca = [{ cookieDeSessao: [] }];
const respostaDePreferencias = (descricao: string) => ({ description: descricao, content: { "application/json": { schema: esquemaPreferencias } } });

const rotaObterPreferencias = createRoute({
  method: "get",
  path: "/api/eu/preferencias",
  tags: ["Autenticação"],
  summary: "Aparência e privacidade escolhidas pelo usuário; valem em todos os aparelhos",
  security: seguranca,
  responses: { 200: respostaDePreferencias("Preferências"), 401: respostaDeErro },
});

const rotaSalvarPreferencias = createRoute({
  method: "patch",
  path: "/api/eu/preferencias",
  tags: ["Autenticação"],
  summary: "Altera as preferências informadas",
  security: seguranca,
  request: { body: { required: true, content: { "application/json": { schema: esquemaAlteracoesDasPreferencias } } } },
  responses: { 200: respostaDePreferencias("Preferências alteradas"), 400: respostaDeErro, 401: respostaDeErro, 403: respostaDeErro },
});

const rotaTrocarSenha = createRoute({
  method: "post",
  path: "/api/eu/senha",
  tags: ["Autenticação"],
  summary: "Troca a senha conferindo a atual; os outros aparelhos precisam entrar de novo",
  security: seguranca,
  request: { body: { required: true, content: { "application/json": { schema: esquemaDadosDaTrocaDeSenha } } } },
  responses: { 204: { description: "Senha trocada" }, 400: respostaDeErro, 401: respostaDeErro, 403: respostaDeErro, 429: respostaDeErro, 502: respostaDeErro },
});

const rotaConfigurarRecuperacao = createRoute({
  method: "post",
  path: "/api/eu/recuperacao",
  tags: ["Autenticação"],
  summary: "Define o nome do responsável (mãe ou pai) que permite recuperar a conta e os dados se a senha for esquecida",
  security: seguranca,
  request: { body: { required: true, content: { "application/json": { schema: esquemaDadosDaConfiguracaoDaRecuperacao } } } },
  responses: { 204: { description: "Recuperação configurada" }, 400: respostaDeErro, 401: respostaDeErro, 403: respostaDeErro, 429: respostaDeErro },
});
const pedido = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("revelar") }),
  z.object({ acao: z.literal("remover") }),
  z.object({ acao: z.enum(["consultar","ativar"]), codigo: z.string().trim().min(1).max(80) }),
]);
const codigos = createRoute({
  method: "post", path: "/api/eu/codigos", security: seguranca,
  summary: "Consulta e gerencia recursos desbloqueados na própria conta",
  request: { body: { required: true, content: { "application/json": { schema: pedido } } } },
  responses: {
    200: { description: "Recurso", content: { "application/json": { schema: z.object({
      recurso: z.literal("radical"), codigo: z.string().optional()
    }) } } },
    400: respostaDeErro, 401: respostaDeErro, 403: respostaDeErro, 429: respostaDeErro,
  },
});

export const rotasDePreferencias = new OpenAPIHono<AmbienteDaRequisicao>()
  .openapi(codigos, async c => {
    const {uid,email} = c.get("usuario");
    const dados = c.req.valid("json");
    const banco = obterBanco();
    const ref = banco.doc("codigosPrivados/radical");
    const recurso = "radical" as const;
    if (dados.acao === "revelar") {
      if (!donoDosCodigos(email)) throw new ErroDeNegocio({status:403,codigo:"proibido",mensagem:"Acesso restrito."});
      const codigo = await banco.runTransaction(async tx => {
        const existente = (await tx.get(ref)).get("codigo");
        if (typeof existente === "string" && existente.length) return existente;
        const novo = randomBytes(12).toString("hex").toUpperCase();
        tx.set(ref,{codigo:novo});
        return novo;
      });
      return c.json({recurso,codigo},200);
    }
    if (dados.acao !== "remover") {
      await exigirDentroDoLimitePorConta({acao:"codigos",conta:uid,maximo:20,janelaEmMinutos:15});
      if ((await ref.get()).get("codigo") !== dados.codigo.toUpperCase())
        throw new ErroDeNegocio({status:400,codigo:"codigo_invalido",mensagem:"Código inválido. Confira e tente de novo."});
      if (dados.acao === "consultar") return c.json({recurso},200);
    }
    await banco.doc("usuarios/"+uid).set({recursos:{[recurso]:dados.acao === "ativar"}},{merge:true});
    return c.json({recurso},200);
  })
  .openapi(rotaConfigurarRecuperacao, async (contexto) => {
    const usuario = contexto.get("usuario");
    const { senhaAtual, responsavel, nome } = contexto.req.valid("json");
    await exigirDentroDoLimitePorConta({
      acao: "configurar_recuperacao",
      conta: usuario.uid,
      maximo: MAXIMO_DE_TROCAS_DE_SENHA_POR_HORA,
      janelaEmMinutos: JANELA_DA_TROCA_DE_SENHA_EM_MINUTOS,
    });
    await conferirSenhaAtual({ email: usuario.email, senhaAtual });
    await configurarRecuperacao({ uid: usuario.uid, recuperacao: { responsavel, nome } });
    return contexto.body(null, 204);
  })
  .openapi(rotaObterPreferencias, async (contexto) => contexto.json({ ...await obterPreferencias({ uid: contexto.get("usuario").uid }), podeVerCodigos: donoDosCodigos(contexto.get("usuario").email) }, 200))
  .openapi(rotaSalvarPreferencias, async (contexto) =>
    contexto.json({ ...await salvarPreferencias({ uid: contexto.get("usuario").uid, alteracoes: contexto.req.valid("json") }), podeVerCodigos: donoDosCodigos(contexto.get("usuario").email) }, 200),
  )
  .openapi(rotaTrocarSenha, async (contexto) => {
    const { senhaAtual, novaSenha } = contexto.req.valid("json");
    const usuario = contexto.get("usuario");
    await exigirDentroDoLimite({
      acao: `trocar_senha_${usuario.uid}`,
      origem: obterOrigemDaRequisicao({ cabecalho: (nome) => contexto.req.header(nome) }),
      maximo: MAXIMO_DE_TROCAS_DE_SENHA_POR_HORA,
      janelaEmMinutos: JANELA_DA_TROCA_DE_SENHA_EM_MINUTOS,
    });
    const cookieDeSessao = await trocarSenha({ uid: usuario.uid, email: usuario.email, senhaAtual, novaSenha });
    gravarCookieDeSessao({ contexto, valor: cookieDeSessao });
    gravarCookieDasChaves({ contexto, uid: usuario.uid, chavePrivada: obterChavePrivada() });
    return contexto.body(null, 204);
  });
