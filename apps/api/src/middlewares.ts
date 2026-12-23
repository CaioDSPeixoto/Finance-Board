import type { MiddlewareHandler } from "hono";
import { validarSessao, type UsuarioDaSessao } from "./autenticacao.ts";
import { obterConfiguracao } from "./configuracao.ts";
import { ErroDeNegocio } from "./erros.ts";
import { obterCookieDeSessao } from "./sessao.ts";

export type AmbienteDaRequisicao = { Variables: { usuario: UsuarioDaSessao } };

const METODOS_DE_ESCRITA = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const ROTAS_PUBLICAS = new Set(["/api/saude", "/api/auth/entrar", "/api/auth/sair"]);

export const semCacheNoNavegador: MiddlewareHandler = async (contexto, proximo) => {
  await proximo();
  contexto.header("Cache-Control", "no-store");
};

export const exigirOrigemConfiavel: MiddlewareHandler = async (contexto, proximo) => {
  if (METODOS_DE_ESCRITA.has(contexto.req.method) && contexto.req.header("Origin") !== obterConfiguracao().origemPermitida) {
    throw new ErroDeNegocio({ codigo: "origem_invalida", mensagem: "Origem da requisição não permitida.", status: 403 });
  }
  await proximo();
};

export const exigirSessaoExcetoRotasPublicas: MiddlewareHandler<AmbienteDaRequisicao> = async (contexto, proximo) => {
  if (ROTAS_PUBLICAS.has(contexto.req.path)) {
    await proximo();
    return;
  }

  const cookieDeSessao = obterCookieDeSessao(contexto);
  if (!cookieDeSessao) {
    throw new ErroDeNegocio({ codigo: "sessao_ausente", mensagem: "Entre para continuar.", status: 401 });
  }
  contexto.set("usuario", await validarSessao({ cookieDeSessao, verificarRevogacao: true }));
  await proximo();
};
