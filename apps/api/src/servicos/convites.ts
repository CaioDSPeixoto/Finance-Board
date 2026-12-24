import { randomInt } from "node:crypto";
import { FieldValue, Timestamp, type DocumentData } from "firebase-admin/firestore";
import {
  ENTIDADES_DO_HISTORICO,
  HORAS_DE_VALIDADE_DO_CONVITE,
  LETRAS_DO_CODIGO_DE_CONVITE,
  PAPEIS_QUE_GERENCIAM,
  TAMANHO_DO_CODIGO_DE_CONVITE,
  type PapelConvidavel,
} from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterAutenticacao, obterBanco } from "../firebase.ts";
import type { FamiliaDto } from "./familias.ts";
import { registrarHistorico } from "./historico.ts";
import { exigirPapel } from "./permissoes.ts";

export type ConviteDto = { codigo: string; papel: PapelConvidavel; expiraEm: string };
export type ConsultaDeConviteDto = { familiaNome: string; papel: PapelConvidavel; expiraEm: string };

const TENTATIVAS_DE_GERAR_CODIGO = 3;
const MILISSEGUNDOS_POR_HORA = 60 * 60 * 1000;

export async function gerarConvite({ familiaId, uid, papel }: { familiaId: string; uid: string; papel: PapelConvidavel }): Promise<ConviteDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_GERENCIAM });
  const expiraEm = Timestamp.fromMillis(Date.now() + HORAS_DE_VALIDADE_DO_CONVITE * MILISSEGUNDOS_POR_HORA);
  for (let tentativa = 1; tentativa <= TENTATIVAS_DE_GERAR_CODIGO; tentativa++) {
    const codigo = sortearCodigo();
    try {
      await obterBanco()
        .doc(`convites/${codigo}`)
        .create({ familiaId, papel, criadoPor: uid, criadoEm: FieldValue.serverTimestamp(), expiraEm, usadoEm: null, usadoPor: null, canceladoEm: null });
      return { codigo: formatarCodigo({ codigo }), papel, expiraEm: expiraEm.toDate().toISOString() };
    } catch (erro) {
      if ((erro as { code?: number }).code !== 6 || tentativa === TENTATIVAS_DE_GERAR_CODIGO) throw erro;
    }
  }
  throw new ErroDeNegocio({ codigo: "convite_indisponivel", mensagem: "Não foi possível gerar o convite. Tente de novo.", status: 503 });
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
  const familia = await banco.doc(`familias/${dados.familiaId}`).get();
  if (!familia.exists || familia.data()?.excluidoEm) throw erroDeConviteInvalido();
  return { familiaNome: familia.data()?.nome ?? "", papel: dados.papel, expiraEm: (dados.expiraEm as Timestamp).toDate().toISOString() };
}

export async function aceitarConvite({ codigo, uid, email }: { codigo: string; uid: string; email: string }): Promise<FamiliaDto> {
  const banco = obterBanco();
  const conviteRef = banco.doc(`convites/${codigo}`);
  return banco.runTransaction(async (transacao) => {
    const convite = await transacao.get(conviteRef);
    const dados = convite.data();
    if (!dados || !ehConviteValido({ dados })) throw erroDeConviteInvalido();
    const familiaRef = banco.doc(`familias/${dados.familiaId}`);
    const membroRef = familiaRef.collection("membros").doc(uid);
    const [familia, membro] = await Promise.all([transacao.get(familiaRef), transacao.get(membroRef)]);
    if (!familia.exists || familia.data()?.excluidoEm) throw erroDeConviteInvalido();
    if (membro.exists) {
      throw new ErroDeNegocio({ codigo: "ja_e_membro", mensagem: "Você já faz parte desta família.", status: 409 });
    }
    transacao.set(membroRef, { papel: dados.papel, nomeExibicao: email.split("@")[0], entrouEm: FieldValue.serverTimestamp(), conviteUsado: convite.id });
    transacao.set(banco.doc(`usuarios/${uid}`), { familiaIds: FieldValue.arrayUnion(dados.familiaId) }, { merge: true });
    transacao.update(conviteRef, { usadoEm: FieldValue.serverTimestamp(), usadoPor: uid });
    transacao.update(familiaRef, { versao: FieldValue.increment(1) });
    registrarHistorico({
      transacao,
      familiaId: dados.familiaId,
      uid,
      entidade: ENTIDADES_DO_HISTORICO.membro,
      entidadeId: uid,
      acao: "entrou_por_convite",
      antes: null,
      depois: { papel: dados.papel, convite: convite.id },
    });
    return { id: dados.familiaId, nome: familia.data()?.nome, papel: dados.papel, fuso: familia.data()?.fuso };
  });
}

export async function cadastrarComConvite({ email, senha, codigo }: { email: string; senha: string; codigo: string }): Promise<FamiliaDto> {
  await consultarConvite({ codigo });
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
    return await aceitarConvite({ codigo, uid, email });
  } catch (erro) {
    await autenticacao.deleteUser(uid).catch(() => {
      console.error(JSON.stringify({ nivel: "erro", tipo: "cadastro_sem_convite", motivo: "usuario_orfao_nao_apagado", uid }));
    });
    throw erro;
  }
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
  return { codigo: formatarCodigo({ codigo }), papel: dados.papel, expiraEm: (dados.expiraEm as Timestamp).toDate().toISOString() };
}

function erroDeConviteInvalido(): ErroDeNegocio {
  return new ErroDeNegocio({ codigo: "convite_invalido", mensagem: "Este convite não vale mais. Peça um novo para quem convidou você.", status: 404 });
}
