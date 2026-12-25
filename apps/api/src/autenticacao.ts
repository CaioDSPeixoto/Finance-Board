import { obterConfiguracao } from "./configuracao.ts";
import { ErroDeNegocio } from "./erros.ts";
import { obterAutenticacao } from "./firebase.ts";

export type UsuarioDaSessao = {
  uid: string;
  email: string;
  emailVerificado: boolean;
};

export function enderecoAuth(acao: string, chave: string) {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const base = host ? "http://" + host + "/identitytoolkit.googleapis.com" : "https://identitytoolkit.googleapis.com";
  return base + "/v1/accounts:" + acao + "?key=" + encodeURIComponent(chave);
}
const TEMPO_LIMITE_DO_LOGIN_EM_MS = 10_000;
const MILISSEGUNDOS_POR_SEGUNDO = 1000;

const MOTIVOS_DE_CREDENCIAL_INVALIDA = new Set([
  "INVALID_LOGIN_CREDENTIALS",
  "INVALID_PASSWORD",
  "EMAIL_NOT_FOUND",
  "INVALID_EMAIL",
  "MISSING_PASSWORD",
]);

const CODIGOS_DE_SESSAO_INVALIDA = new Set([
  "auth/session-cookie-expired",
  "auth/session-cookie-revoked",
  "auth/user-disabled",
  "auth/user-not-found",
  "auth/argument-error",
]);

export async function criarSessaoComEmailESenha({ email, senha }: { email: string; senha: string }): Promise<string> {
  const configuracao = obterConfiguracao();
  const idToken = await autenticarComSenha({ email, senha, chaveWeb: configuracao.chaveWebFirebase });
  try {
    return await obterAutenticacao().createSessionCookie(idToken, {
      expiresIn: configuracao.sessaoDuracaoSegundos * MILISSEGUNDOS_POR_SEGUNDO,
    });
  } catch (erro) {
    console.error(JSON.stringify({ nivel: "erro", tipo: "criacao_de_sessao", codigo: (erro as { code?: string }).code ?? "" }));
    throw erroDeLoginIndisponivel();
  }
}

export async function validarSessao({
  cookieDeSessao,
  verificarRevogacao,
}: {
  cookieDeSessao: string;
  verificarRevogacao: boolean;
}): Promise<UsuarioDaSessao> {
  try {
    const decodificado = await obterAutenticacao().verifySessionCookie(cookieDeSessao, verificarRevogacao);
    if (!decodificado.email) throw Object.assign(new Error("sessão sem e-mail"), { code: "auth/argument-error" });
    return {
      uid: decodificado.uid,
      email: decodificado.email,
      emailVerificado: decodificado.email_verified ?? false,
    };
  } catch (erro) {
    const codigo = (erro as { code?: string }).code ?? "";
    if (CODIGOS_DE_SESSAO_INVALIDA.has(codigo)) {
      throw new ErroDeNegocio({ codigo: "sessao_invalida", mensagem: "Sessão inválida ou expirada. Entre novamente.", status: 401 });
    }
    console.error(JSON.stringify({ nivel: "erro", tipo: "verificacao_de_sessao", codigo }));
    throw new ErroDeNegocio({ codigo: "autenticacao_indisponivel", mensagem: "Não foi possível validar a sessão agora.", status: 503 });
  }
}

export async function autenticarComSenha({ email, senha, chaveWeb }: { email: string; senha: string; chaveWeb: string }): Promise<string> {
  let resposta: Response;
  try {
    resposta = await fetch(enderecoAuth("signInWithPassword", chaveWeb), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: senha, returnSecureToken: true }),
      signal: AbortSignal.timeout(TEMPO_LIMITE_DO_LOGIN_EM_MS),
    });
  } catch {
    console.error(JSON.stringify({ nivel: "erro", tipo: "login_firebase", motivo: "falha_de_rede" }));
    throw erroDeLoginIndisponivel();
  }

  if (resposta.ok) {
    const corpo = (await resposta.json().catch(() => null)) as { idToken?: string } | null;
    if (!corpo?.idToken) {
      console.error(JSON.stringify({ nivel: "erro", tipo: "login_firebase", motivo: "resposta_sem_token" }));
      throw erroDeLoginIndisponivel();
    }
    return corpo.idToken;
  }

  const motivo = await obterMotivoDoErro({ resposta });
  if (MOTIVOS_DE_CREDENCIAL_INVALIDA.has(motivo)) {
    throw new ErroDeNegocio({ codigo: "credenciais_invalidas", mensagem: "E-mail ou senha inválidos.", status: 401 });
  }
  if (motivo === "USER_DISABLED") {
    throw new ErroDeNegocio({ codigo: "usuario_desativado", mensagem: "Esta conta está desativada.", status: 403 });
  }
  if (motivo === "TOO_MANY_ATTEMPTS_TRY_LATER") {
    throw new ErroDeNegocio({ codigo: "muitas_tentativas", mensagem: "Muitas tentativas. Aguarde alguns minutos.", status: 429 });
  }
  console.error(JSON.stringify({ nivel: "erro", tipo: "login_firebase", status: resposta.status, motivo }));
  throw erroDeLoginIndisponivel();
}

async function obterMotivoDoErro({ resposta }: { resposta: Response }): Promise<string> {
  try {
    const corpo = (await resposta.json()) as { error?: { message?: string } };
    return (corpo.error?.message ?? "").split(" : ")[0] ?? "";
  } catch {
    return "";
  }
}

function erroDeLoginIndisponivel(): ErroDeNegocio {
  return new ErroDeNegocio({ codigo: "login_indisponivel", mensagem: "Não foi possível entrar agora. Tente novamente.", status: 502 });
}
