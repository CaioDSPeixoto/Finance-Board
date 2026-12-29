import { obterHojeNoFuso, somarMeses } from "../dominio/datas.ts";
import { ehPacoteLegado } from "../cifra/criptografia.ts";
import { gravarDocumento, atualizarDocumento } from "../cifra/cifraNoFirestore.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { permissoesDe } from "./permissoes.ts";
import type { Permissao } from "../dominio/tipos.ts";
import { FieldValue } from "firebase-admin/firestore";
import { CATEGORIAS_PADRAO } from "../dominio/categorias-padrao.ts";
import {
  CONTA_PADRAO,
  ENTIDADES_DO_HISTORICO,
  ID_DA_CONTA_PADRAO,
  PAPEIS_QUE_EXCLUEM,
  PAPEIS_QUE_GERENCIAM,
  PAPEIS_QUE_LEEM,
  type PapelConvidavel,
  type PapelNaFamilia,
} from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterAutenticacao, obterBanco } from "../firebase.ts";
import { lerCamposAbertos } from "../cifra/cifraNoFirestore.ts";
import { carregarChaveDaFamilia, criarChaveDaFamilia, liberarAcessosPendentes } from "./chavesDoUsuario.ts";
import { registrarHistorico } from "./historico.ts";
import { exigirPapel } from "./permissoes.ts";
import { executarEmTransacao } from "./transacoes.ts";

export type FamiliaDto = { inicioAcompanhamento?: string; id: string; nome: string; papel: PapelNaFamilia; permissoes?: Permissao[]; fuso: string; acessoPendente: boolean };
export type MembroDto = { uid: string; email: string; papel: PapelNaFamilia; permissoes?: Permissao[]; recebeNotificacoes: boolean; ehVoce: boolean };

const LIMITE_DE_USUARIOS_POR_CONSULTA = 100;

export async function listarFamilias({ uid }: { uid: string }): Promise<FamiliaDto[]> {
  const banco = obterBanco();
  const usuario = await banco.doc(`usuarios/${uid}`).get();
  const familiaIds: string[] = lerDocumento(usuario)?.familiaIds ?? [];

  const familias = await Promise.all(
    familiaIds.map(async (familiaId) => {
      const [familia, membro] = await Promise.all([
        banco.doc(`familias/${familiaId}`).get(),
        banco.doc(`familias/${familiaId}/membros/${uid}`).get(),
      ]);
      const abertos = lerCamposAbertos({ documento: familia });
      if (!abertos || !membro.exists || abertos.excluidoEm) return null;
      const temAcesso = carregarChaveDaFamilia({ familiaId, membro: lerDocumento(membro) });
      if (temAcesso) await liberarAcessosPendentes({ familiaId });
      const nome = temAcesso ? (lerDocumento(familia)?.nome as string) : "";
      return { id: familia.id, nome: ehPacoteLegado(nome) ? "Família · nome indisponível" : nome, permissoes: permissoesDe(lerDocumento(membro)), papel: lerDocumento(membro)?.papel, fuso: abertos.fuso, inicioAcompanhamento: abertos.inicioAcompanhamento??undefined, otimizarFaturas: abertos.indiceFaturas !== 1, acessoPendente: !temAcesso } as FamiliaDto;
    }),
  );
  return familias.filter((familia): familia is FamiliaDto => familia !== null);
}

export async function criarFamilia({
  uid,
  nome,
  fuso, proximoMes,
}: {
  proximoMes?: boolean;
  uid: string;
  nome: string;
  fuso: string;
}): Promise<FamiliaDto> {
  const banco = obterBanco();
  const familiaRef = banco.collection("familias").doc();
  const chaveDaFamilia = await criarChaveDaFamilia({ familiaId: familiaRef.id, uid });
  const lote = banco.batch();

  const inicioAcompanhamento = proximoMes ? somarMeses({mes:obterHojeNoFuso({fuso}).slice(0,7),meses:1})+"-01" : undefined;
  const config = inicioAcompanhamento ? {inicioAcompanhamento,pendenciasMantidas:[],saldosDeAbertura:[]} : {};
  gravarDocumento(lote, familiaRef, { ...config, nome, donoId: uid, moeda: "BRL", fuso, indiceFaturas: 1, versao: 0, criadoEm: FieldValue.serverTimestamp() });
  gravarDocumento(lote, familiaRef.collection("membros").doc(uid), {
    papel: "dono",
    chaveDaFamilia,
    entrouEm: FieldValue.serverTimestamp(),
  });
  gravarDocumento(lote, familiaRef.collection("contas").doc(ID_DA_CONTA_PADRAO), { ...CONTA_PADRAO, efeitosAcumuladosCentavos: 0, criadoEm: FieldValue.serverTimestamp() });
  for (const { id, ...categoria } of CATEGORIAS_PADRAO) {
    gravarDocumento(lote, familiaRef.collection("categorias").doc(id), { ...categoria, ativa: true, criadoEm: FieldValue.serverTimestamp() });
  }
  gravarDocumento(lote, banco.doc(`usuarios/${uid}`), { familiaIds: FieldValue.arrayUnion(familiaRef.id) }, { merge: true });
  await lote.commit();

  return { inicioAcompanhamento, id: familiaRef.id, nome, papel: "dono", fuso, acessoPendente: false };
}

export async function obterVersaoDaFamilia({ familiaId, uid }: { familiaId: string; uid: string }): Promise<number> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const familia = await obterBanco().doc(`familias/${familiaId}`).get();
  return lerDocumento(familia)?.versao ?? 0;
}

export async function renomearFamilia({ familiaId, uid, nome }: { familiaId: string; uid: string; nome: string }): Promise<FamiliaDto> {
  const papel = await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_GERENCIAM });
  const familiaRef = obterBanco().doc(`familias/${familiaId}`);
  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const familia = await transacao.get(familiaRef);
      const nomeAnterior = String(lerDocumento(familia)?.nome ?? "");
      atualizarDocumento(transacao, familiaRef, { nome, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.familia,
        entidadeId: familiaId,
        acao: "renomeada",
        antes: { nome: nomeAnterior },
        depois: { nome },
      });
      return { id: familiaId, nome, papel, fuso: lerDocumento(familia)?.fuso, acessoPendente: false };
    },
  });
}

export async function excluirFamilia({ familiaId, uid, nomeDeConfirmacao }: { familiaId: string; uid: string; nomeDeConfirmacao: string }): Promise<void> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_EXCLUEM });
  const banco = obterBanco();
  const familiaRef = banco.doc(`familias/${familiaId}`);
  await banco.runTransaction(async (transacao) => {
    const familia = await transacao.get(familiaRef);
    if (lerDocumento(familia)?.excluidoEm) return;
    const nome = String(lerDocumento(familia)?.nome ?? "");
    if (nome.trim().toLocaleLowerCase("pt-BR") !== nomeDeConfirmacao.trim().toLocaleLowerCase("pt-BR")) {
      throw new ErroDeNegocio({ codigo: "nome_nao_confere", mensagem: "Digite o nome da família exatamente como está para confirmar.", status: 400 });
    }
    const membros = await transacao.get(familiaRef.collection("membros"));
    const convites = await transacao.get(banco.collection("convites").where("familiaId", "==", familiaId));
    atualizarDocumento(transacao, familiaRef, { excluidoEm: FieldValue.serverTimestamp(), excluidoPor: uid, versao: FieldValue.increment(1) });
    for (const membro of membros.docs) {
      atualizarDocumento(transacao, membro.ref, { familiaExcluida: true });
      gravarDocumento(transacao, banco.doc(`usuarios/${membro.id}`), { familiaIds: FieldValue.arrayRemove(familiaId) }, { merge: true });
    }
    registrarHistorico({
      transacao,
      familiaId,
      uid,
      entidade: ENTIDADES_DO_HISTORICO.familia,
      entidadeId: familiaId,
      acao: "excluida",
      antes: null,
      depois: { membros: membros.docs.map((membro) => ({ uid: membro.id, papel: lerDocumento(membro).papel })) },
    });
    for (const convite of convites.docs) {
      if (!lerDocumento(convite).usadoEm && !lerDocumento(convite).canceladoEm) atualizarDocumento(transacao, convite.ref, { canceladoEm: FieldValue.serverTimestamp() });
    }
  });
}

export async function listarMembros({ familiaId, uid }: { familiaId: string; uid: string }): Promise<MembroDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const membros = await obterBanco().collection(`familias/${familiaId}/membros`).get();
  const emailPorUid = await buscarEmails({ uids: membros.docs.map((membro) => membro.id) });
  return membros.docs
    .map((membro) => ({
      uid: membro.id,
      email: emailPorUid.get(membro.id) ?? "",
      permissoes: permissoesDe(lerDocumento(membro)), papel: lerDocumento(membro).papel as PapelNaFamilia,
      recebeNotificacoes: lerDocumento(membro).recebeNotificacoes !== false,
      ehVoce: membro.id === uid,
    }))
    .sort((a, b) => Number(b.papel === "dono") - Number(a.papel === "dono") || a.email.localeCompare(b.email, "pt-BR"));
}

export async function mudarPapelDoMembro({
  familiaId,
  uid,
  membroUid,
  papel, permissoes,
}: {
  familiaId: string;
  uid: string;
  membroUid: string;
  papel: PapelConvidavel; permissoes?: Permissao[];
}): Promise<MembroDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_GERENCIAM });
  const membroRef = obterBanco().doc(`familias/${familiaId}/membros/${membroUid}`);
  const emailPorUid = await buscarEmails({ uids: [membroUid] });
  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const membro = await transacao.get(membroRef);
      exigirMembroQueNaoEhDono({ papel: membro.exists ? lerDocumento(membro)?.papel : undefined });
      const novas = permissoesDe({ papel, permissoes });
      atualizarDocumento(transacao, membroRef, { papel, permissoes: novas });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.membro,
        entidadeId: membroUid,
        acao: "papel_alterado",
        antes: { papel: lerDocumento(membro)?.papel, permissoes: permissoesDe(lerDocumento(membro)) },
        depois: { papel, permissoes: novas },
      });
      return { uid: membroUid, email: emailPorUid.get(membroUid) ?? "", papel, permissoes: novas, recebeNotificacoes: lerDocumento(membro)?.recebeNotificacoes !== false, ehVoce: membroUid === uid };
    },
  });
}

export async function mudarNotificacoesDoMembro({
  familiaId,
  uid,
  membroUid,
  recebeNotificacoes,
}: {
  familiaId: string;
  uid: string;
  membroUid: string;
  recebeNotificacoes: boolean;
}): Promise<MembroDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_GERENCIAM });
  const membroRef = obterBanco().doc(`familias/${familiaId}/membros/${membroUid}`);
  const emailPorUid = await buscarEmails({ uids: [membroUid] });
  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const membro = await transacao.get(membroRef);
      if (!membro.exists) throw new ErroDeNegocio({ codigo: "membro_nao_encontrado", mensagem: "Membro não encontrado.", status: 404 });
      atualizarDocumento(transacao, membroRef, { recebeNotificacoes });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.membro,
        entidadeId: membroUid,
        acao: "notificacoes_alteradas",
        antes: { recebeNotificacoes: lerDocumento(membro)?.recebeNotificacoes !== false },
        depois: { recebeNotificacoes },
      });
      return { uid: membroUid, email: emailPorUid.get(membroUid) ?? "", papel: lerDocumento(membro)?.papel as PapelNaFamilia, recebeNotificacoes, ehVoce: membroUid === uid };
    },
  });
}

export async function removerMembro({ familiaId, uid, membroUid }: { familiaId: string; uid: string; membroUid: string }): Promise<void> {
  const saindoSozinho = membroUid === uid;
  await exigirPapel({ familiaId, uid, papeisPermitidos: saindoSozinho ? PAPEIS_QUE_LEEM : PAPEIS_QUE_GERENCIAM });
  const banco = obterBanco();
  const membroRef = banco.doc(`familias/${familiaId}/membros/${membroUid}`);
  await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const membro = await transacao.get(membroRef);
      exigirMembroQueNaoEhDono({ papel: membro.exists ? lerDocumento(membro)?.papel : undefined });
      transacao.delete(membroRef);
      gravarDocumento(transacao, banco.doc(`usuarios/${membroUid}`), { familiaIds: FieldValue.arrayRemove(familiaId) }, { merge: true });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.membro,
        entidadeId: membroUid,
        acao: saindoSozinho ? "saiu" : "removido",
        antes: { papel: lerDocumento(membro)?.papel },
        depois: null,
      });
    },
  });
}

async function buscarEmails({ uids }: { uids: string[] }): Promise<Map<string, string>> {
  const emailPorUid = new Map<string, string>();
  for (let inicio = 0; inicio < uids.length; inicio += LIMITE_DE_USUARIOS_POR_CONSULTA) {
    const lote = uids.slice(inicio, inicio + LIMITE_DE_USUARIOS_POR_CONSULTA).map((uidDoLote) => ({ uid: uidDoLote }));
    const resultado = await obterAutenticacao().getUsers(lote);
    for (const usuario of resultado.users) emailPorUid.set(usuario.uid, usuario.email ?? "");
  }
  return emailPorUid;
}

function exigirMembroQueNaoEhDono({ papel }: { papel: PapelNaFamilia | undefined }): void {
  if (papel === undefined) {
    throw new ErroDeNegocio({ codigo: "membro_nao_encontrado", mensagem: "Membro não encontrado.", status: 404 });
  }
  if (papel === "dono") {
    throw new ErroDeNegocio({ codigo: "dono_protegido", mensagem: "O dono da família não pode ser removido nem mudar de papel.", status: 409 });
  }
}
