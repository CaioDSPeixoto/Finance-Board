import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { criarSessaoComEmailESenha, validarSessao } from "../autenticacao.ts";
import { esquemaDadosDeEntrada, esquemaRespostaDeUsuario } from "../esquemas.ts";
import { obterAutenticacao } from "../firebase.ts";
import type { AmbienteDaRequisicao } from "../middlewares.ts";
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
