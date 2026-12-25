import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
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
export const rotasDePreferencias = new OpenAPIHono<AmbienteDaRequisicao>()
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
  .openapi(rotaObterPreferencias, async (contexto) => contexto.json(await obterPreferencias({ uid: contexto.get("usuario").uid }), 200))
  .openapi(rotaSalvarPreferencias, async (contexto) =>
    contexto.json(await salvarPreferencias({ uid: contexto.get("usuario").uid, alteracoes: contexto.req.valid("json") }), 200),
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
