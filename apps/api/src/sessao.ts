import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { obterConfiguracao } from "./configuracao.ts";

const NOME_DO_COOKIE_DE_SESSAO = "sessao";

export function obterCookieDeSessao(contexto: Context): string | undefined {
  return getCookie(contexto, NOME_DO_COOKIE_DE_SESSAO);
}

export function gravarCookieDeSessao({ contexto, valor }: { contexto: Context; valor: string }): void {
  const configuracao = obterConfiguracao();
  setCookie(contexto, NOME_DO_COOKIE_DE_SESSAO, valor, {
    httpOnly: true,
    secure: configuracao.cookieSeguro,
    sameSite: "Lax",
    path: "/",
    maxAge: configuracao.sessaoDuracaoSegundos,
  });
}

export function apagarCookieDeSessao(contexto: Context): void {
  deleteCookie(contexto, NOME_DO_COOKIE_DE_SESSAO, { path: "/", secure: obterConfiguracao().cookieSeguro });
}
