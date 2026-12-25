import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { KeyObject } from "node:crypto";
import { cifrarChavePrivadaParaASessao } from "./cifra/criptografia.ts";
import { obterConfiguracao } from "./configuracao.ts";

const NOME_DO_COOKIE_DE_SESSAO = "sessao";
const NOME_DO_COOKIE_DAS_CHAVES = "chaves";

export function obterCookieDeSessao(contexto: Context): string | undefined {
  return getCookie(contexto, NOME_DO_COOKIE_DE_SESSAO);
}

export function obterCookieDasChaves(contexto: Context): string | undefined {
  return getCookie(contexto, NOME_DO_COOKIE_DAS_CHAVES);
}
export function gravarCookieDasChaves({ contexto, uid, chavePrivada }: { contexto: Context; uid: string; chavePrivada: KeyObject }): void {
  const configuracao = obterConfiguracao();
  const valor = cifrarChavePrivadaParaASessao({ chavePrivada, segredoDoServidor: configuracao.segredoDasChavesDaSessao, uid });
  setCookie(contexto, NOME_DO_COOKIE_DAS_CHAVES, valor, {
    httpOnly: true,
    secure: configuracao.cookieSeguro,
    sameSite: "Lax",
    path: "/",
    maxAge: configuracao.sessaoDuracaoSegundos,
  });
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
  deleteCookie(contexto, NOME_DO_COOKIE_DAS_CHAVES, { path: "/", secure: obterConfiguracao().cookieSeguro });
}
