import { routePath } from "hono/route";
import { isIP } from "node:net";
import type { MiddlewareHandler } from "hono";
import { validarSessao, type UsuarioDaSessao } from "./autenticacao.ts";
import { obterConfiguracao } from "./configuracao.ts";
import { ErroDeNegocio } from "./erros.ts";
import { obterCookieDasChaves, obterCookieDeSessao } from "./sessao.ts";
import { executarComChaves, leiturasEstimadas } from "./cifra/chavesDaRequisicao.ts";
import { decifrarChavePrivadaDaSessao } from "./cifra/criptografia.ts";
import { erroDeChavesAusentes } from "./cifra/errosDasChaves.ts";

export type AmbienteDaRequisicao = { Variables: { usuario: UsuarioDaSessao } };

const METODOS_DE_ESCRITA = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const ROTAS_PUBLICAS = new Set(["/api/saude", "/api/auth/entrar", "/api/auth/sair", "/api/auth/cadastrar", "/api/auth/recuperar", "/api/auth/solicitar-recuperacao"]);
const CONSULTA_PUBLICA_DE_CONVITE = /^\/api\/convites\/[A-Za-z0-9-]+$/;

const CABECALHOS_DA_ORIGEM = ["x-vercel-forwarded-for", "x-forwarded-for", "x-real-ip"] as const;
const GRUPOS_DO_PREFIXO_IPV6 = 4;
const PREFIXO_DE_IPV4_EM_IPV6 = "::ffff:";

export type OrigemDaRequisicao = { endereco: string; fonte: (typeof CABECALHOS_DA_ORIGEM)[number] };

export function obterOrigemDaRequisicao({ cabecalho }: { cabecalho: (nome: string) => string | undefined }): OrigemDaRequisicao | null {
  const fonte = CABECALHOS_DA_ORIGEM.find((nome) => cabecalho(nome)?.trim());
  if (!fonte) return null;
  const endereco = normalizarEndereco({ endereco: cabecalho(fonte)?.split(",")[0]?.trim() ?? "" });
  return endereco ? { endereco, fonte } : null;
}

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
  const ehConsultaDeConvite = contexto.req.method === "GET" && CONSULTA_PUBLICA_DE_CONVITE.test(contexto.req.path);
  if (ROTAS_PUBLICAS.has(contexto.req.path) || ehConsultaDeConvite) {
    await executarComChaves({ chavePrivada: null, acao: proximo });
    return;
  }
  const cookieDeSessao = obterCookieDeSessao(contexto);
  if (!cookieDeSessao) {
    throw new ErroDeNegocio({ codigo: "sessao_ausente", mensagem: "Entre para continuar.", status: 401 });
  }
  const usuario = await validarSessao({ cookieDeSessao, verificarRevogacao: true });
  const cookieDasChaves = obterCookieDasChaves(contexto);
  const chavePrivada = cookieDasChaves
    ? decifrarChavePrivadaDaSessao({ valor: cookieDasChaves, segredoDoServidor: obterConfiguracao().segredoDasChavesDaSessao, uid: usuario.uid })
    : null;
  if (!chavePrivada) throw erroDeChavesAusentes();
  contexto.set("usuario", usuario);
  await executarComChaves({ chavePrivada, acao: async () => {
    await proximo();
    contexto.header("X-Documentos-Estimados", String(leiturasEstimadas()));
    if (process.env.MONITORAR_LEITURAS === "1") console.info(JSON.stringify({
      rota: routePath(contexto), metodo: contexto.req.method, documentosProcessados: leiturasEstimadas()
    }));
  } });
};

function normalizarEndereco({ endereco }: { endereco: string }): string {
  const minusculo = endereco.toLowerCase().replace(/^\[|\](:\d+)?$/g, "");
  const semPrefixoIpv4 = minusculo.startsWith(PREFIXO_DE_IPV4_EM_IPV6) ? minusculo.slice(PREFIXO_DE_IPV4_EM_IPV6.length) : minusculo;
  const ipv4SemPorta = semPrefixoIpv4.replace(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/, "$1");
  if (isIP(ipv4SemPorta) === 4) return ipv4SemPorta;
  if (isIP(ipv4SemPorta) === 6) return recortarPrefixoIpv6({ endereco: ipv4SemPorta });
  return "";
}

function recortarPrefixoIpv6({ endereco }: { endereco: string }): string {
  const [inicio = "", fim = ""] = endereco.split("::");
  const gruposDoInicio = inicio ? inicio.split(":") : [];
  const gruposDoFim = fim ? fim.split(":") : [];
  const zeros = Array.from({ length: Math.max(0, 8 - gruposDoInicio.length - gruposDoFim.length) }, () => "0");
  const grupos = endereco.includes("::") ? [...gruposDoInicio, ...zeros, ...gruposDoFim] : gruposDoInicio;
  return `${grupos.slice(0, GRUPOS_DO_PREFIXO_IPV6).map((grupo) => grupo.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}
