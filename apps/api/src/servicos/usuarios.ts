import type { UserRecord } from "firebase-admin/auth";
import { FieldValue, type Transaction } from "firebase-admin/firestore";
import type { UsuarioDaSessao } from "../autenticacao.ts";
import { obterConfiguracao } from "../configuracao.ts";
import { ErroDeNegocio } from "../erros.ts";
import type { ResponsavelDaRecuperacao } from "../dominio/tipos.ts";
import { obterAutenticacao, obterBanco } from "../firebase.ts";
import { lerResponsavelDaRecuperacao, type ChavesGravadas } from "./chavesDoUsuario.ts";

export type UsuarioDto = UsuarioDaSessao & {
  ehAdministrador: boolean;
  podeConvidar: boolean;
  responsavelDaRecuperacao: ResponsavelDaRecuperacao | null;
};

export type UsuarioDoSistemaDto = {
  uid: string;
  email: string;
  ehAdministrador: boolean;
  podeConvidar: boolean;
  bloqueado: boolean;
  criadoEm: string;
  ultimoAcessoEm: string | null;
};

export type AlteracoesDoUsuarioDoSistema = { podeConvidar?: boolean; bloqueado?: boolean };

const USUARIOS_POR_PAGINA = 1000;

export async function montarUsuario({ usuarioDaSessao }: { usuarioDaSessao: UsuarioDaSessao }): Promise<UsuarioDto> {
  return {
    ...usuarioDaSessao,
    ehAdministrador: ehAdministrador({ email: usuarioDaSessao.email }),
    podeConvidar: await podeConvidarPessoas({ uid: usuarioDaSessao.uid, email: usuarioDaSessao.email }),
    responsavelDaRecuperacao: await lerResponsavelDaRecuperacao({ uid: usuarioDaSessao.uid }),
  };
}

export function ehAdministrador({ email }: { email: string }): boolean {
  return obterConfiguracao().administradoresDoSistema.includes(email.toLowerCase());
}

export async function podeConvidarPessoas({ uid, email }: { uid: string; email: string }): Promise<boolean> {
  if (ehAdministrador({ email })) return true;
  const usuario = await obterBanco().doc(`usuarios/${uid}`).get();
  return usuario.data()?.podeConvidar === true;
}

export function registrarUsuarioConvidado({
  transacao,
  uid,
  email,
  podeConvidar,
  convidadoPor,
  chaves,
}: {
  transacao: Transaction;
  uid: string;
  email: string;
  podeConvidar: boolean;
  convidadoPor: string;
  chaves: ChavesGravadas;
}): void {
  transacao.set(obterBanco().doc(`usuarios/${uid}`), { email, podeConvidar, convidadoPor, chaves, criadoEm: FieldValue.serverTimestamp() }, { merge: true });
}

export async function listarUsuariosDoSistema({ email }: { email: string }): Promise<UsuarioDoSistemaDto[]> {
  exigirAdministrador({ email });
  const autenticacao = obterAutenticacao();
  const contas: UserRecord[] = [];
  let proximaPagina: string | undefined;
  do {
    const pagina = await autenticacao.listUsers(USUARIOS_POR_PAGINA, proximaPagina);
    contas.push(...pagina.users);
    proximaPagina = pagina.pageToken;
  } while (proximaPagina);
  if (contas.length === 0) return [];
  const banco = obterBanco();
  const documentos = await banco.getAll(...contas.map((conta) => banco.doc(`usuarios/${conta.uid}`)));
  const podeConvidarPorUid = new Map(documentos.map((documento) => [documento.id, documento.data()?.podeConvidar === true]));
  return contas
    .map((conta) => paraUsuarioDoSistemaDto({ conta, podeConvidar: podeConvidarPorUid.get(conta.uid) ?? false }))
    .sort((a, b) => Number(b.ehAdministrador) - Number(a.ehAdministrador) || a.email.localeCompare(b.email, "pt-BR"));
}

export async function alterarUsuarioDoSistema({
  uid,
  email,
  uidAlvo,
  alteracoes,
}: {
  uid: string;
  email: string;
  uidAlvo: string;
  alteracoes: AlteracoesDoUsuarioDoSistema;
}): Promise<UsuarioDoSistemaDto> {
  exigirAdministrador({ email });
  const autenticacao = obterAutenticacao();
  const alvo = await autenticacao.getUser(uidAlvo).catch(() => {
    throw new ErroDeNegocio({ codigo: "usuario_nao_encontrado", mensagem: "Usuário não encontrado.", status: 404 });
  });
  if (ehAdministrador({ email: alvo.email ?? "" })) {
    throw new ErroDeNegocio({ codigo: "administrador_protegido", mensagem: "As permissões de um administrador vêm da configuração do sistema.", status: 409 });
  }
  if (alteracoes.podeConvidar !== undefined) {
    await obterBanco().doc(`usuarios/${uidAlvo}`).set({ podeConvidar: alteracoes.podeConvidar, alteradoPor: uid, alteradoEm: FieldValue.serverTimestamp() }, { merge: true });
  }
  if (alteracoes.bloqueado !== undefined) {
    await autenticacao.updateUser(uidAlvo, { disabled: alteracoes.bloqueado });
    if (alteracoes.bloqueado) await autenticacao.revokeRefreshTokens(uidAlvo);
  }
  console.info(JSON.stringify({ nivel: "info", tipo: "usuario_do_sistema_alterado", por: uid, uidAlvo, alteracoes }));
  const [contaAlterada, documento] = await Promise.all([autenticacao.getUser(uidAlvo), obterBanco().doc(`usuarios/${uidAlvo}`).get()]);
  return paraUsuarioDoSistemaDto({ conta: contaAlterada, podeConvidar: documento.data()?.podeConvidar === true });
}

function paraUsuarioDoSistemaDto({ conta, podeConvidar }: { conta: UserRecord; podeConvidar: boolean }): UsuarioDoSistemaDto {
  const email = conta.email ?? "";
  const administrador = ehAdministrador({ email });
  return {
    uid: conta.uid,
    email,
    ehAdministrador: administrador,
    podeConvidar: administrador || podeConvidar,
    bloqueado: conta.disabled,
    criadoEm: new Date(conta.metadata.creationTime).toISOString(),
    ultimoAcessoEm: conta.metadata.lastSignInTime ? new Date(conta.metadata.lastSignInTime).toISOString() : null,
  };
}

function exigirAdministrador({ email }: { email: string }): void {
  if (!ehAdministrador({ email })) throw new ErroDeNegocio({ codigo: "sem_permissao", mensagem: "Você não tem permissão para esta ação.", status: 403 });
}
