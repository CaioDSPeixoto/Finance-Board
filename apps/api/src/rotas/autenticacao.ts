import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { criarSessaoComEmailESenha, validarSessao } from "../autenticacao.ts";
import { esquemaDadosDoCadastro, esquemaRespostaDoCadastro } from "../esquemas-financeiro.ts";
import { esquemaDadosDeEntrada, esquemaRespostaDeUsuario } from "../esquemas.ts";
import { obterAutenticacao } from "../firebase.ts";
import { JANELA_DO_LIMITE_PUBLICO_EM_MINUTOS, LIMITE_DE_TENTATIVAS_PUBLICAS_POR_HORA } from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterOrigemDaRequisicao, type AmbienteDaRequisicao } from "../middlewares.ts";
import { cadastrarComConvite } from "../servicos/convites.ts";
import { exigirDentroDoLimite } from "../servicos/limiteDeTentativas.ts";
import { apagarCookieDeSessao, gravarCookieDeSessao } from "../sessao.ts";
import { respostaDeErro } from "./comum.ts";

const rotaDeEntrada = createRoute({
  method: "post",
  path: "/api/auth/entrar",
  tags: ["Autenticação"],
  summary: "Entra com e-mail e senha e cria a sessão (cookie)",
  request: { body: { required: true, content: { "application/json": { schema: esquemaDadosDeEntrada } } } },
  responses: {
    200: { description: "Sessão criada", content: { "application/json": { schema: esquemaRespostaDeUsuario } } },
    400: respostaDeErro,
    401: respostaDeErro,
    403: respostaDeErro,
    429: respostaDeErro,
    502: respostaDeErro,
  },
});

const rotaDeCadastro = createRoute({
  method: "post",
  path: "/api/auth/cadastrar",
  tags: ["Autenticação"],
  summary: "Cria a conta com um convite válido, entra na família do convite e já abre a sessão",
  request: { body: { required: true, content: { "application/json": { schema: esquemaDadosDoCadastro } } } },
  responses: {
    201: { description: "Conta criada", content: { "application/json": { schema: esquemaRespostaDoCadastro } } },
    400: respostaDeErro,
    403: respostaDeErro,
    404: respostaDeErro,
    409: respostaDeErro,
    429: respostaDeErro,
    502: respostaDeErro,
  },
});

const rotaDeSaida = createRoute({
  method: "post",
  path: "/api/auth/sair",
  tags: ["Autenticação"],
  summary: "Encerra a sessão deste aparelho",
  responses: { 204: { description: "Sessão encerrada" }, 403: respostaDeErro },
});

const rotaDeSaidaEmTodosOsAparelhos = createRoute({
  method: "post",
  path: "/api/auth/sair-em-todos",
  tags: ["Autenticação"],
  summary: "Encerra as sessões de todos os aparelhos",
  security: [{ cookieDeSessao: [] }],
  responses: { 204: { description: "Sessões encerradas" }, 401: respostaDeErro, 403: respostaDeErro },
});

const rotaDoUsuarioAtual = createRoute({
  method: "get",
  path: "/api/eu",
  tags: ["Autenticação"],
  summary: "Dados do usuário da sessão",
  security: [{ cookieDeSessao: [] }],
  responses: {
    200: { description: "Usuário da sessão", content: { "application/json": { schema: esquemaRespostaDeUsuario } } },
    401: respostaDeErro,
  },
});

export const rotasDeAutenticacao = new OpenAPIHono<AmbienteDaRequisicao>()
  .openapi(rotaDeEntrada, async (contexto) => {
    const { email, senha } = contexto.req.valid("json");
    const cookieDeSessao = await criarSessaoComEmailESenha({ email: email.toLowerCase(), senha });
    const usuario = await validarSessao({ cookieDeSessao, verificarRevogacao: false });
    gravarCookieDeSessao({ contexto, valor: cookieDeSessao });
    return contexto.json({ usuario }, 200);
  })
  .openapi(rotaDeCadastro, async (contexto) => {
    const { email, senha, codigo } = contexto.req.valid("json");
    await exigirDentroDoLimite({
      acao: "convite_publico",
      origem: obterOrigemDaRequisicao({ cabecalho: (nome) => contexto.req.header(nome) }),
      maximo: LIMITE_DE_TENTATIVAS_PUBLICAS_POR_HORA,
      janelaEmMinutos: JANELA_DO_LIMITE_PUBLICO_EM_MINUTOS,
    });
    const emailNormalizado = email.toLowerCase();
    const familia = await cadastrarComConvite({ email: emailNormalizado, senha, codigo });
    try {
      const cookieDeSessao = await criarSessaoComEmailESenha({ email: emailNormalizado, senha });
      const usuario = await validarSessao({ cookieDeSessao, verificarRevogacao: false });
      gravarCookieDeSessao({ contexto, valor: cookieDeSessao });
      return contexto.json({ usuario, familia }, 201);
    } catch (erro) {
      console.error(JSON.stringify({ nivel: "erro", tipo: "sessao_apos_cadastro", codigo: erro instanceof ErroDeNegocio ? erro.codigo : ((erro as { code?: string }).code ?? (erro as Error).name) }));
      throw new ErroDeNegocio({
        codigo: "conta_criada_sem_sessao",
        mensagem: "Sua conta foi criada e você já está na família. Entre com o seu e-mail e senha.",
        status: 502,
      });
    }
  })
  .openapi(rotaDeSaida, (contexto) => {
    apagarCookieDeSessao(contexto);
    return contexto.body(null, 204);
  })
  .openapi(rotaDeSaidaEmTodosOsAparelhos, async (contexto) => {
    await obterAutenticacao().revokeRefreshTokens(contexto.get("usuario").uid);
    apagarCookieDeSessao(contexto);
    return contexto.body(null, 204);
  })
  .openapi(rotaDoUsuarioAtual, (contexto) => contexto.json({ usuario: contexto.get("usuario") }, 200));
