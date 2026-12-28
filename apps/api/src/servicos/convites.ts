import { gravarDocumento, atualizarDocumento } from "../cifra/cifraNoFirestore.ts";
import { permissoesDe } from "./permissoes.ts";
import type { Permissao } from "../dominio/tipos.ts";
import { randomInt } from "node:crypto";
import { FieldValue, Timestamp, type DocumentData } from "firebase-admin/firestore";
import {
  ENTIDADES_DO_HISTORICO,
  HORAS_DE_VALIDADE_DO_CONVITE,
  LETRAS_DO_CODIGO_DE_CONVITE,
  PAPEIS_QUE_GERENCIAM,
  TAMANHO_DO_CODIGO_DE_CONVITE,
  TIPOS_DE_CONVITE,
  type PapelConvidavel,
  type TipoDeConvite,
} from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterAutenticacao, obterBanco } from "../firebase.ts";
import type { KeyObject } from "node:crypto";
import { lerCamposAbertos } from "../cifra/cifraNoFirestore.ts";
import { exigirNomeDoResponsavelValido, montarChavesNovas, type ChavesGravadas, type Recuperacao } from "./chavesDoUsuario.ts";
import type { FamiliaDto } from "./familias.ts";
import { registrarHistorico } from "./historico.ts";
import { exigirPapel } from "./permissoes.ts";
import { ehAdministrador, podeConvidarPessoas, registrarUsuarioConvidado } from "./usuarios.ts";
export type ConviteDto = { codigo: string; permissoes: Permissao[]; papel: PapelConvidavel; recebeNotificacoes: boolean; expiraEm: string };
export type ConviteDoSistemaDto = { codigo: string; podeConvidar: boolean; expiraEm: string };
export type ConsultaDeConviteDto = {
  tipo: TipoDeConvite;
  familiaNome: string | null;
  papel: PapelConvidavel | null;
  permissoes?:Permissao[]; recebeNotificacoes?:boolean;
  permiteContaNova: boolean;
  expiraEm: string;
};

const TENTATIVAS_DE_GERAR_CODIGO = 3;
const MILISSEGUNDOS_POR_HORA = 60 * 60 * 1000;
const CODIGO_DE_DOCUMENTO_JA_EXISTENTE = 6;

export async function gerarConvite({
  familiaId,
  uid,
  papel, permissoes,
  recebeNotificacoes,
}: {
  familiaId: string;
  uid: string;
  papel: PapelConvidavel; permissoes?: Permissao[];
  recebeNotificacoes: boolean;
}): Promise<ConviteDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_GERENCIAM });
  const { codigo, expiraEm } = await gravarConvite({ dados: { tipo: TIPOS_DE_CONVITE.familia, familiaId, papel, permissoes: permissoesDe({ papel, permissoes }), recebeNotificacoes, criadoPor: uid } });
  return { codigo, papel, permissoes: permissoesDe({ papel, permissoes }), recebeNotificacoes, expiraEm };
}

export async function gerarConviteDoSistema({ uid, email, podeConvidar }: { uid: string; email: string; podeConvidar: boolean }): Promise<ConviteDoSistemaDto> {
  if (!(await podeConvidarPessoas({ uid, email }))) {
    throw new ErroDeNegocio({ codigo: "sem_permissao", mensagem: "Você não tem permissão para esta ação.", status: 403 });
  }
  if (podeConvidar && !ehAdministrador({ email })) {
    throw new ErroDeNegocio({ codigo: "sem_permissao", mensagem: "Só um administrador pode dar a permissão de convidar.", status: 403 });
  }
  const concedePodeConvidar = podeConvidar;
  const { codigo, expiraEm } = await gravarConvite({
    dados: { tipo: TIPOS_DE_CONVITE.sistema, familiaId: null, papel: null, podeConvidar: concedePodeConvidar, criadoPor: uid },
  });
  return { codigo, podeConvidar: concedePodeConvidar, expiraEm };
}

export async function listarConvitesDoSistema({ uid }: { uid: string }): Promise<ConviteDoSistemaDto[]> {
  const snapshot = await obterBanco().collection("convites").where("criadoPor", "==", uid).where("tipo", "==", TIPOS_DE_CONVITE.sistema).get();
  return snapshot.docs
    .filter((documento) => ehConviteValido({ dados: documento.data() }))
    .map((documento) => ({
      codigo: formatarCodigo({ codigo: documento.id }),
      podeConvidar: documento.data().podeConvidar === true,
      expiraEm: (documento.data().expiraEm as Timestamp).toDate().toISOString(),
    }))
    .sort((a, b) => a.expiraEm.localeCompare(b.expiraEm));
}

export async function cancelarConviteDoSistema({ uid, codigo }: { uid: string; codigo: string }): Promise<void> {
  const conviteRef = obterBanco().doc(`convites/${codigo}`);
  const convite = await conviteRef.get();
  if (!convite.exists || convite.data()?.tipo !== TIPOS_DE_CONVITE.sistema || convite.data()?.criadoPor !== uid) {
    throw new ErroDeNegocio({ codigo: "convite_nao_encontrado", mensagem: "Convite não encontrado.", status: 404 });
  }
  if (!convite.data()?.usadoEm) await conviteRef.update({ canceladoEm: FieldValue.serverTimestamp() });
}

export async function listarConvitesAtivos({ familiaId, uid }: { familiaId: string; uid: string }): Promise<ConviteDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_GERENCIAM });
  const snapshot = await obterBanco().collection("convites").where("familiaId", "==", familiaId).get();
  return snapshot.docs
    .filter((documento) => ehConviteValido({ dados: documento.data() }))
    .map((documento) => paraConviteDto({ codigo: documento.id, dados: documento.data() }))
    .sort((a, b) => a.expiraEm.localeCompare(b.expiraEm));
}

export async function cancelarConvite({ familiaId, uid, codigo }: { familiaId: string; uid: string; codigo: string }): Promise<void> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_GERENCIAM });
  const conviteRef = obterBanco().doc(`convites/${codigo}`);
  const convite = await conviteRef.get();
  if (!convite.exists || convite.data()?.familiaId !== familiaId) {
    throw new ErroDeNegocio({ codigo: "convite_nao_encontrado", mensagem: "Convite não encontrado.", status: 404 });
  }
  if (!convite.data()?.usadoEm) await conviteRef.update({ canceladoEm: FieldValue.serverTimestamp() });
}

export async function consultarConvite({ codigo }: { codigo: string }): Promise<ConsultaDeConviteDto> {
  const banco = obterBanco();
  const convite = await banco.doc(`convites/${codigo}`).get();
  const dados = convite.data();
  if (!dados || !ehConviteValido({ dados })) throw erroDeConviteInvalido();
  const expiraEm = (dados.expiraEm as Timestamp).toDate().toISOString();
  if (dados.tipo === TIPOS_DE_CONVITE.sistema) {
    return {
      tipo: TIPOS_DE_CONVITE.sistema,
      familiaNome: null,
      papel: null,
      permiteContaNova: (await lerQuemConvidou({ criadoPor: dados.criadoPor })).podeTrazerPessoasNovas,
      expiraEm,
    };
  }
  const familia = lerCamposAbertos({ documento: await banco.doc(`familias/${dados.familiaId}`).get() });
  if (!familia || familia.excluidoEm) throw erroDeConviteInvalido();
  return {
    tipo: TIPOS_DE_CONVITE.familia,
    familiaNome: null,
    papel: dados.papel, permissoes:permissoesDe(dados),recebeNotificacoes:dados.recebeNotificacoes!==false,
    permiteContaNova: (await lerQuemConvidou({ criadoPor: dados.criadoPor })).contaAtiva,
    expiraEm,
  };
}

export async function aceitarConvite({
  codigo,
  uid,
  email,
  chavesDaContaNova,
}: {
  codigo: string;
  uid: string;
  email: string;
  chavesDaContaNova: ChavesGravadas | null;
}): Promise<FamiliaDto> {
  const banco = obterBanco();
  const conviteRef = banco.doc(`convites/${codigo}`);
  return banco.runTransaction(async (transacao) => {
    const convite = await transacao.get(conviteRef);
    const dados = convite.data();
    if (!dados || !ehConviteValido({ dados })) throw erroDeConviteInvalido();
    if (dados.tipo === TIPOS_DE_CONVITE.sistema) {
      throw new ErroDeNegocio({ codigo: "convite_para_conta_nova", mensagem: "Este convite é para criar uma conta nova. Você já tem uma.", status: 409 });
    }
    const familiaRef = banco.doc(`familias/${dados.familiaId}`);
    const membroRef = familiaRef.collection("membros").doc(uid);
    const [documentoDaFamilia, membro] = await Promise.all([transacao.get(familiaRef), transacao.get(membroRef)]);
    const familia = lerCamposAbertos({ documento: documentoDaFamilia });
    if (!familia || familia.excluidoEm) throw erroDeConviteInvalido();
    if (membro.exists) {
      throw new ErroDeNegocio({ codigo: "ja_e_membro", mensagem: "Você já faz parte desta família.", status: 409 });
    }
    gravarDocumento(transacao, membroRef, {
      papel: dados.papel, permissoes: permissoesDe(dados),
      recebeNotificacoes: dados.recebeNotificacoes !== false,
      chaveDaFamilia: null,
      entrouEm: FieldValue.serverTimestamp(),
      conviteUsado: convite.id,
    });
    gravarDocumento(transacao, banco.doc(`usuarios/${uid}`), { familiaIds: FieldValue.arrayUnion(dados.familiaId) }, { merge: true });
    if (chavesDaContaNova) registrarUsuarioConvidado({ transacao, uid, email, podeConvidar: false, convidadoPor: dados.criadoPor, chaves: chavesDaContaNova });
    atualizarDocumento(transacao, conviteRef, { usadoEm: FieldValue.serverTimestamp(), usadoPor: uid });
    atualizarDocumento(transacao, familiaRef, { versao: FieldValue.increment(1) });
    registrarHistorico({
      transacao,
      familiaId: dados.familiaId,
      uid,
      entidade: ENTIDADES_DO_HISTORICO.membro,
      entidadeId: uid,
      acao: "entrou_por_convite",
      antes: null,
      depois: null,
    });
    return { id: dados.familiaId, nome: "", papel: dados.papel, fuso: familia.fuso, acessoPendente: true };
  });
}

export async function cadastrarComConvite({
  email,
  senha,
  codigo,
  recuperacao,
}: {
  email: string;
  senha: string;
  codigo: string;
  recuperacao: Recuperacao;
}): Promise<{ familia: FamiliaDto | null; chavePrivada: KeyObject }> {
  if (ehAdministrador({ email })) {
    throw new ErroDeNegocio({ codigo: "cadastro_invalido", mensagem: "Este e-mail não pode ser cadastrado por convite.", status: 400 });
  }
  const consulta = await consultarConvite({ codigo });
  if (!consulta.permiteContaNova) {
    throw new ErroDeNegocio({
      codigo: "convite_sem_conta_nova",
      mensagem: "Este convite é só para quem já tem conta. Entre com a sua conta para usar o convite.",
      status: 403,
    });
  }
  exigirNomeDoResponsavelValido({ nome: recuperacao.nome });
  const { chaves, chavePrivada } = await montarChavesNovas({ senha, recuperacao });
  const autenticacao = obterAutenticacao();
  let uid: string;
  try {
    uid = (await autenticacao.createUser({ email, password: senha })).uid;
  } catch (erro) {
    const codigoDoErro = (erro as { code?: string }).code ?? "";
    if (codigoDoErro === "auth/email-already-exists") {
      throw new ErroDeNegocio({ codigo: "email_em_uso", mensagem: "Já existe uma conta com este e-mail. Entre com ela para usar o convite.", status: 409 });
    }
    if (codigoDoErro === "auth/invalid-password" || codigoDoErro === "auth/invalid-email") {
      throw new ErroDeNegocio({ codigo: "cadastro_invalido", mensagem: "E-mail ou senha inválidos.", status: 400 });
    }
    console.error(JSON.stringify({ nivel: "erro", tipo: "cadastro_firebase", codigo: codigoDoErro }));
    throw new ErroDeNegocio({ codigo: "cadastro_indisponivel", mensagem: "Não foi possível criar a conta agora.", status: 502 });
  }
  try {
    const familia =
      consulta.tipo === TIPOS_DE_CONVITE.sistema
        ? await usarConviteDoSistema({ codigo, uid, email, chaves })
        : await aceitarConvite({ codigo, uid, email, chavesDaContaNova: chaves });
    return { familia, chavePrivada };
  } catch (erro) {
    await autenticacao.deleteUser(uid).catch(() => {
      console.error(JSON.stringify({ nivel: "erro", tipo: "cadastro_sem_convite", motivo: "usuario_orfao_nao_apagado", uid }));
    });
    throw erro;
  }
}

async function usarConviteDoSistema({ codigo, uid, email, chaves }: { codigo: string; uid: string; email: string; chaves: ChavesGravadas }): Promise<null> {
  const banco = obterBanco();
  const conviteRef = banco.doc(`convites/${codigo}`);
  const criadoPor = (await conviteRef.get()).data()?.criadoPor as string;
  const quemConvidou = await lerQuemConvidou({ criadoPor });
  if (!quemConvidou.podeTrazerPessoasNovas) throw erroDeConviteInvalido();
  await banco.runTransaction(async (transacao) => {
    const dados = (await transacao.get(conviteRef)).data();
    if (!dados || !ehConviteValido({ dados })) throw erroDeConviteInvalido();
    const concedePodeConvidar = dados.podeConvidar === true && quemConvidou.ehAdministrador;
    registrarUsuarioConvidado({ transacao, uid, email, podeConvidar: concedePodeConvidar, convidadoPor: dados.criadoPor, chaves });
    atualizarDocumento(transacao, conviteRef, { usadoEm: FieldValue.serverTimestamp(), usadoPor: uid });
  });
  return null;
}

async function lerQuemConvidou({
  criadoPor,
}: {
  criadoPor: string;
}): Promise<{ contaAtiva: boolean; podeTrazerPessoasNovas: boolean; ehAdministrador: boolean }> {
  const quemConvidou = await obterAutenticacao()
    .getUser(criadoPor)
    .catch(() => null);
  if (!quemConvidou || quemConvidou.disabled) return { contaAtiva: false, podeTrazerPessoasNovas: false, ehAdministrador: false };
  const email = quemConvidou.email ?? "";
  return { contaAtiva: true, podeTrazerPessoasNovas: await podeConvidarPessoas({ uid: criadoPor, email }), ehAdministrador: ehAdministrador({ email }) };
}

async function gravarConvite({ dados }: { dados: Record<string, unknown> }): Promise<{ codigo: string; expiraEm: string }> {
  const expiraEm = Timestamp.fromMillis(Date.now() + HORAS_DE_VALIDADE_DO_CONVITE * MILISSEGUNDOS_POR_HORA);
  for (let tentativa = 1; tentativa <= TENTATIVAS_DE_GERAR_CODIGO; tentativa++) {
    const codigo = sortearCodigo();
    try {
      await obterBanco()
        .doc(`convites/${codigo}`)
        .create({ ...dados, criadoEm: FieldValue.serverTimestamp(), expiraEm, usadoEm: null, usadoPor: null, canceladoEm: null });
      return { codigo: formatarCodigo({ codigo }), expiraEm: expiraEm.toDate().toISOString() };
    } catch (erro) {
      if ((erro as { code?: number }).code !== CODIGO_DE_DOCUMENTO_JA_EXISTENTE || tentativa === TENTATIVAS_DE_GERAR_CODIGO) throw erro;
    }
  }
  throw new ErroDeNegocio({ codigo: "convite_indisponivel", mensagem: "Não foi possível gerar o convite. Tente de novo.", status: 503 });
}

function ehConviteValido({ dados }: { dados: DocumentData }): boolean {
  return !dados.usadoEm && !dados.canceladoEm && (dados.expiraEm as Timestamp).toMillis() > Date.now();
}

function sortearCodigo(): string {
  return Array.from({ length: TAMANHO_DO_CODIGO_DE_CONVITE }, () => LETRAS_DO_CODIGO_DE_CONVITE[randomInt(LETRAS_DO_CODIGO_DE_CONVITE.length)]).join("");
}

function formatarCodigo({ codigo }: { codigo: string }): string {
  return codigo.match(/.{1,4}/g)?.join("-") ?? codigo;
}

function paraConviteDto({ codigo, dados }: { codigo: string; dados: DocumentData }): ConviteDto {
  return { codigo: formatarCodigo({ codigo }), papel: dados.papel, permissoes: permissoesDe(dados), recebeNotificacoes: dados.recebeNotificacoes !== false, expiraEm: (dados.expiraEm as Timestamp).toDate().toISOString() };
}

function erroDeConviteInvalido(): ErroDeNegocio {
  return new ErroDeNegocio({ codigo: "convite_invalido", mensagem: "Este convite não vale mais. Peça um novo para quem convidou você.", status: 404 });
}
