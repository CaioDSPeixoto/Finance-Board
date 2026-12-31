import { gravarDocumento, atualizarDocumento } from "../cifra/cifraNoFirestore.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { FieldValue, type DocumentData, type DocumentReference, type QueryDocumentSnapshot, type Transaction } from "firebase-admin/firestore";
import { listarMesesEntre, montarDataNoMes, obterHojeNoFuso, obterMesDaData, somarMeses } from "../dominio/datas.ts";
import {
  ENTIDADES_DO_HISTORICO,
  ID_DA_CATEGORIA_SEM_CATEGORIA,
  MESES_GERADOS_A_FRENTE,
  ORIGENS_DE_LANCAMENTO,
  PAPEIS_QUE_ESCREVEM,
  PAPEIS_QUE_EXCLUEM,
  PAPEIS_QUE_LEEM,
  type SituacaoDoFixo,
  type TipoDeLancamento,
} from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterBanco } from "../firebase.ts";
import { registrarHistorico } from "./historico.ts";
import { exigirContaAtiva, validarReferencias } from "./lancamentos.ts";
import { exigirPapel } from "./permissoes.ts";
import { executarEmTransacao } from "./transacoes.ts";

export type FixoDto = {
  id: string;
  tipo: TipoDeLancamento;
  titulo: string;
  valorCentavos: number;
  valorEstimado: boolean;
  categoriaId: string;
  contaId: string | null;
  diaDoVencimento: number;
  primeiroMes: string;
  ultimoMes: string | null;
  situacao: SituacaoDoFixo;
};

export type DadosParaCriarFixo = {
  tipo: TipoDeLancamento;
  titulo: string;
  valorCentavos: number;
  valorEstimado: boolean;
  categoriaId: string | undefined;
  contaId: string | null | undefined;
  diaDoVencimento: number;
  primeiroMes: string;
  ultimoMes: string | null | undefined;
};

export type AlteracoesDoFixo = {
  titulo?: string;
  valorCentavos?: number;
  valorEstimado?: boolean;
  categoriaId?: string;
  contaId?: string | null;
  diaDoVencimento?: number;
};

const CAMPOS_COPIADOS_PARA_O_LANCAMENTO = ["titulo", "valorCentavos", "valorEstimado", "categoriaId", "contaId"] as const;

export async function listarFixos({ familiaId, uid }: { familiaId: string; uid: string }): Promise<FixoDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const mesAtual = await obterMesAtualDaFamilia({ familiaId });
  const snapshot = await obterBanco().collection(`familias/${familiaId}/fixos`).where("excluidoEm", "==", null).get();
  return snapshot.docs
    .map((documento) => paraFixoDto({ id: documento.id, dados: lerDocumento(documento), mesAtual }))
    .sort((a, b) => a.diaDoVencimento - b.diaDoVencimento || a.titulo.localeCompare(b.titulo, "pt-BR"));
}

export async function criarFixo({
  familiaId,
  uid,
  dados,
  chaveDeIdempotencia,
}: {
  familiaId: string;
  uid: string;
  dados: DadosParaCriarFixo;
  chaveDeIdempotencia: string | undefined;
}): Promise<FixoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "fixos" });
  const categoriaId = dados.categoriaId ?? ID_DA_CATEGORIA_SEM_CATEGORIA;
  const contaId = dados.contaId ?? null;
  const ultimoMes = dados.ultimoMes ?? null;
  exigirPeriodoValido({ primeiroMes: dados.primeiroMes, ultimoMes });
  await validarReferencias({ familiaId, tipo: dados.tipo, categoriaId, contaId });
  const mesAtual = await obterMesAtualDaFamilia({ familiaId });
  const fixoRef = obterBanco().collection(`familias/${familiaId}/fixos`).doc();
  const fixo = {
    tipo: dados.tipo,
    titulo: dados.titulo,
    valorCentavos: dados.valorCentavos,
    valorEstimado: dados.valorEstimado,
    categoriaId,
    contaId,
    diaDoVencimento: dados.diaDoVencimento,
    primeiroMes: dados.primeiroMes,
    ultimoMes,
    pausado: false,
    excluidoEm: null,
    criadoPor: uid,
  };
  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia,
    pedido: { operacao: "fixo", dados },
    acao: async (transacao) => {
      if (contaId) await exigirContaAtiva({ familiaId, contaId: contaId, transacao });
      const meses = calcularMesesDaJanela({ fixo, mesAtual, aPartirDe: fixo.primeiroMes });
      const gravarLancamentos = await prepararLancamentosDoFixo({ transacao, familiaId, fixoId: fixoRef.id, fixo, meses, uid });
      gravarDocumento(transacao, fixoRef, { ...fixo, geradoAte: meses.at(-1) ?? null, criadoEm: FieldValue.serverTimestamp() });
      gravarLancamentos();
      registrarHistorico({ transacao, familiaId, uid, entidade: ENTIDADES_DO_HISTORICO.fixo, entidadeId: fixoRef.id, acao: "criado", antes: null, depois: fixo });
      return paraFixoDto({ id: fixoRef.id, dados: fixo, mesAtual });
    },
  });
}

export async function editarFixo({
  familiaId,
  uid,
  fixoId,
  alteracoes,
}: {
  familiaId: string;
  uid: string;
  fixoId: string;
  alteracoes: AlteracoesDoFixo;
}): Promise<FixoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "editarFixos" });
  const fixoRef = obterBanco().doc(`familias/${familiaId}/fixos/${fixoId}`);
  const atual = await lerFixo({ referencia: fixoRef });
  const mesAtual = await obterMesAtualDaFamilia({ familiaId });
  if (Object.keys(separarMudancas({ dados: atual, alteracoes })).length === 0) {
    return paraFixoDto({ id: fixoId, dados: atual, mesAtual });
  }
  await validarReferencias({
    familiaId,
    tipo: atual.tipo,
    categoriaId: alteracoes.categoriaId ?? atual.categoriaId,
    contaId: alteracoes.contaId === undefined ? atual.contaId : alteracoes.contaId,
  });
  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      if (alteracoes.contaId) await exigirContaAtiva({ familiaId, contaId: alteracoes.contaId, transacao });
      const dados = await lerFixo({ referencia: fixoRef, transacao });
      const emAberto = await lerLancamentosEmAbertoDoFixo({ transacao, familiaId, fixoId, aPartirDe: mesAtual });
      const mudancas = separarMudancas({ dados, alteracoes });
      const depois = { ...dados, ...mudancas };
      atualizarDocumento(transacao, fixoRef, { ...mudancas, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      for (const lancamento of emAberto) {
        const mudancasDoLancamento: DocumentData = {};
        for (const campo of CAMPOS_COPIADOS_PARA_O_LANCAMENTO) {
          if (campo in mudancas) mudancasDoLancamento[campo] = mudancas[campo];
        }
        const mesDoFixo = lerDocumento(lancamento).mesDoFixo as string;
        const vencimentoOriginal = montarDataNoMes({ mes: mesDoFixo, dia: dados.diaDoVencimento });
        const foiAdiado = lerDocumento(lancamento).vencimento !== vencimentoOriginal;
        if (mudancas.diaDoVencimento !== undefined && !foiAdiado) {
          const vencimento = montarDataNoMes({ mes: mesDoFixo, dia: mudancas.diaDoVencimento });
          mudancasDoLancamento.vencimento = vencimento;
          mudancasDoLancamento.competencia = vencimento;
        }
        if (Object.keys(mudancasDoLancamento).length === 0) continue;
        atualizarDocumento(transacao, lancamento.ref, { ...mudancasDoLancamento, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      }
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.fixo,
        entidadeId: fixoId,
        acao: "editado",
        antes: Object.fromEntries(Object.keys(mudancas).map((campo) => [campo, dados[campo]])),
        depois: mudancas,
      });
      return paraFixoDto({ id: fixoId, dados: depois, mesAtual });
    },
  });
}

export async function pausarFixo({ familiaId, uid, fixoId }: { familiaId: string; uid: string; fixoId: string }): Promise<FixoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "editarFixos" });
  const fixoRef = obterBanco().doc(`familias/${familiaId}/fixos/${fixoId}`);
  const mesAtual = await obterMesAtualDaFamilia({ familiaId });
  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const dados = await lerFixo({ referencia: fixoRef, transacao });
      const emAberto = await lerLancamentosEmAbertoDoFixo({ transacao, familiaId, fixoId, aPartirDe: mesAtual });
      atualizarDocumento(transacao, fixoRef, { pausado: true, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      retirarLancamentosDoFixo({ transacao, lancamentos: emAberto, uid });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.fixo,
        entidadeId: fixoId,
        acao: "pausado",
        antes: null,
        depois: { lancamentosRetirados: emAberto.map((lancamento) => lancamento.id) },
      });
      return paraFixoDto({ id: fixoId, dados: { ...dados, pausado: true }, mesAtual });
    },
  });
}

export async function retomarFixo({
  familiaId,
  uid,
  fixoId,
  reabrir,
}: {
  familiaId: string;
  uid: string;
  fixoId: string;
  reabrir: boolean;
}): Promise<FixoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "editarFixos" });
  const fixoRef = obterBanco().doc(`familias/${familiaId}/fixos/${fixoId}`);
  const mesAtual = await obterMesAtualDaFamilia({ familiaId });
  const atual = await lerFixo({ referencia: fixoRef });
  const nadaAMudar = reabrir ? !atual.ultimoMes : atual.pausado !== true;
  if (nadaAMudar) return paraFixoDto({ id: fixoId, dados: atual, mesAtual });
  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const dados = await lerFixo({ referencia: fixoRef, transacao });
      const ultimoMes = reabrir ? null : (dados.ultimoMes ?? null);
      const pausado = reabrir ? dados.pausado === true : false;
      const fixo: DocumentData = { ...dados, pausado, ultimoMes };
      const meses = calcularMesesDaJanela({ fixo, mesAtual, aPartirDe: fixo.primeiroMes });
      const gravarLancamentos = await prepararLancamentosDoFixo({ transacao, familiaId, fixoId, fixo, meses, uid });
      atualizarDocumento(transacao, fixoRef, {
        pausado,
        ultimoMes,
        geradoAte: meses.at(-1) ?? dados.geradoAte ?? null,
        atualizadoPor: uid,
        atualizadoEm: FieldValue.serverTimestamp(),
      });
      gravarLancamentos();
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.fixo,
        entidadeId: fixoId,
        acao: reabrir ? "reaberto" : "retomado",
        antes: { pausado: dados.pausado === true, ultimoMes: dados.ultimoMes ?? null },
        depois: { pausado, ultimoMes },
      });
      return paraFixoDto({ id: fixoId, dados: fixo, mesAtual });
    },
  });
}

export async function encerrarFixo({
  familiaId,
  uid,
  fixoId,
  ultimoMes,
}: {
  familiaId: string;
  uid: string;
  fixoId: string;
  ultimoMes: string;
}): Promise<FixoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "editarFixos" });
  const fixoRef = obterBanco().doc(`familias/${familiaId}/fixos/${fixoId}`);
  const mesAtual = await obterMesAtualDaFamilia({ familiaId });
  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const dados = await lerFixo({ referencia: fixoRef, transacao });
      exigirPeriodoValido({ primeiroMes: dados.primeiroMes, ultimoMes });
      const posteriores = await lerLancamentosEmAbertoDoFixo({
        transacao,
        familiaId,
        fixoId,
        aPartirDe: somarMeses({ mes: ultimoMes, meses: 1 }),
      });
      const geradoAte = dados.geradoAte && dados.geradoAte > ultimoMes ? ultimoMes : (dados.geradoAte ?? null);
      atualizarDocumento(transacao, fixoRef, { ultimoMes, geradoAte, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      retirarLancamentosDoFixo({ transacao, lancamentos: posteriores, uid });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.fixo,
        entidadeId: fixoId,
        acao: "encerrado",
        antes: { ultimoMes: dados.ultimoMes ?? null },
        depois: { ultimoMes, lancamentosRetirados: posteriores.map((lancamento) => lancamento.id) },
      });
      return paraFixoDto({ id: fixoId, dados: { ...dados, ultimoMes }, mesAtual });
    },
  });
}

export async function excluirFixo({ familiaId, uid, fixoId }: { familiaId: string; uid: string; fixoId: string }): Promise<void> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_EXCLUEM });
  const fixoRef = obterBanco().doc(`familias/${familiaId}/fixos/${fixoId}`);
  await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      await lerFixo({ referencia: fixoRef, transacao });
      const emAberto = await lerLancamentosEmAbertoDoFixo({ transacao, familiaId, fixoId, aPartirDe: "" });
      atualizarDocumento(transacao, fixoRef, { excluidoEm: FieldValue.serverTimestamp(), atualizadoPor: uid });
      retirarLancamentosDoFixo({ transacao, lancamentos: emAberto, uid });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.fixo,
        entidadeId: fixoId,
        acao: "excluido",
        antes: null,
        depois: { lancamentosRetirados: emAberto.map((lancamento) => lancamento.id) },
      });
    },
  });
}

export async function completarMesesDosFixos({ familiaId, uid, hoje }: { familiaId: string; uid: string; hoje: string }): Promise<void> {
  const banco = obterBanco();
  const mesAtual = obterMesDaData({ data: hoje });
  let houveGeracao = false;
  try {
    const snapshot = await banco.collection(`familias/${familiaId}/fixos`).where("excluidoEm", "==", null).get();
    const pendentes = snapshot.docs.filter((documento) => calcularMesesQueFaltam({ fixo: lerDocumento(documento), mesAtual }).length > 0);
    for (const documento of pendentes) {
      try {
        const gerou = await banco.runTransaction(async (transacao) => {
          const dados = await lerFixo({ referencia: documento.ref, transacao });
          const meses = calcularMesesQueFaltam({ fixo: dados, mesAtual });
          if (meses.length === 0) return false;
          const gravarLancamentos = await prepararLancamentosDoFixo({ transacao, familiaId, fixoId: documento.id, fixo: dados, meses, uid });
          atualizarDocumento(transacao, documento.ref, { geradoAte: meses.at(-1) });
          gravarLancamentos();
          return true;
        });
        houveGeracao ||= gerou;
      } catch (erro) {
        if (houveGeracao) await banco.doc(`familias/${familiaId}`).update({ versao: FieldValue.increment(1) });
        throw erro;
      }
    }
    if (houveGeracao) await banco.doc(`familias/${familiaId}`).update({ versao: FieldValue.increment(1) });
  } catch {
    throw new ErroDeNegocio({ codigo: "fixos_incompletos", mensagem: "Não foi possível atualizar as contas fixas. Tente novamente.", status: 503 });
  }
}

function separarMudancas({ dados, alteracoes }: { dados: DocumentData; alteracoes: AlteracoesDoFixo }): DocumentData {
  return Object.fromEntries(Object.entries(alteracoes).filter(([campo, valor]) => valor !== undefined && valor !== (dados[campo] ?? null)));
}

export function calcularMesesQueFaltam({ fixo, mesAtual,horizonte }: { fixo: DocumentData; mesAtual: string; horizonte?:number }): string[] {
  const aPartirDe = fixo.geradoAte ? somarMeses({ mes: fixo.geradoAte, meses: 1 }) : fixo.primeiroMes;
  return calcularMesesDaJanela({ fixo, mesAtual, aPartirDe,horizonte });
}

function calcularMesesDaJanela({ fixo, mesAtual, aPartirDe,horizonte=MESES_GERADOS_A_FRENTE }: { horizonte?:number; fixo: DocumentData; mesAtual: string; aPartirDe: string }): string[] {
  if (fixo.pausado === true) return [];
  const ultimoDaJanela = somarMeses({ mes: mesAtual, meses: horizonte - 1 });
  const primeiro = [aPartirDe, fixo.primeiroMes, mesAtual].sort().at(-1) as string;
  const ultimo = fixo.ultimoMes && fixo.ultimoMes < ultimoDaJanela ? fixo.ultimoMes : ultimoDaJanela;
  if (primeiro > ultimo) return [];
  return listarMesesEntre({ primeiro, ultimo });
}

async function prepararLancamentosDoFixo({
  transacao,
  familiaId,
  fixoId,
  fixo,
  meses,
  uid,
}: {
  transacao: Transaction;
  familiaId: string;
  fixoId: string;
  fixo: DocumentData;
  meses: string[];
  uid: string;
}): Promise<() => void> {
  if (meses.length === 0) return () => {};
  const banco = obterBanco();
  const referencias = meses.map((mes) => banco.doc(`familias/${familiaId}/lancamentos/fixo_${fixoId}_${mes}`));
  const existentes = await transacao.getAll(...referencias);
  return () => {
    existentes.forEach((existente, indice) => {
      const mes = meses[indice] as string;
      const vencimento = montarDataNoMes({ mes, dia: fixo.diaDoVencimento });
      const camposDoFixo = {
        tipo: fixo.tipo,
        titulo: fixo.titulo,
        valorCentavos: fixo.valorCentavos,
        valorEstimado: fixo.valorEstimado === true,
        categoriaId: fixo.categoriaId,
        contaId: fixo.contaId ?? null,
        vencimento,
        competencia: vencimento,
      };
      const dadosExistentes = lerDocumento(existente);
      if (!existente.exists) {
        gravarDocumento(transacao, existente.ref, {
          ...camposDoFixo,
          origem: ORIGENS_DE_LANCAMENTO.fixo,
          fixoId,
          mesDoFixo: mes,
          pagoCentavos: 0,
          quitado: false,
          observacao: null,
          excluidoEm: null,
          retiradoPeloFixo: false,
          criadoPor: uid,
          criadoEm: FieldValue.serverTimestamp(),
        });
      } else if (dadosExistentes?.retiradoPeloFixo === true && dadosExistentes.pagoCentavos === 0) {
        atualizarDocumento(transacao, existente.ref, {
          ...camposDoFixo,
          excluidoEm: null,
          retiradoPeloFixo: false,
          atualizadoPor: uid,
          atualizadoEm: FieldValue.serverTimestamp(),
        });
      }
    });
  };
}

async function lerLancamentosEmAbertoDoFixo({
  transacao,
  familiaId,
  fixoId,
  aPartirDe,
}: {
  transacao: Transaction;
  familiaId: string;
  fixoId: string;
  aPartirDe: string;
}): Promise<QueryDocumentSnapshot[]> {
  const consulta = obterBanco().collection(`familias/${familiaId}/lancamentos`).where("fixoId", "==", fixoId);
  const snapshot = await transacao.get(consulta);
  return snapshot.docs.filter((documento) => {
    const dados = lerDocumento(documento);
    return dados.excluidoEm === null && dados.pagoCentavos === 0 && dados.mesDoFixo >= aPartirDe;
  });
}

function retirarLancamentosDoFixo({ transacao, lancamentos, uid }: { transacao: Transaction; lancamentos: { ref: DocumentReference }[]; uid: string }): void {
  for (const lancamento of lancamentos) {
    atualizarDocumento(transacao, lancamento.ref, { excluidoEm: FieldValue.serverTimestamp(), retiradoPeloFixo: true, atualizadoPor: uid });
  }
}

function exigirPeriodoValido({ primeiroMes, ultimoMes }: { primeiroMes: string; ultimoMes: string | null }): void {
  if (ultimoMes !== null && ultimoMes < primeiroMes) {
    throw new ErroDeNegocio({ codigo: "periodo_invalido", mensagem: "O último mês não pode ser antes do primeiro.", status: 400 });
  }
}

async function obterMesAtualDaFamilia({ familiaId }: { familiaId: string }): Promise<string> {
  const familia = await obterBanco().doc(`familias/${familiaId}`).get();
  return obterMesDaData({ data: obterHojeNoFuso({ fuso: lerDocumento(familia)?.fuso }) });
}

async function lerFixo({ referencia, transacao }: { referencia: DocumentReference; transacao?: Transaction }): Promise<DocumentData> {
  const documento = transacao ? await transacao.get(referencia) : await referencia.get();
  const dados = lerDocumento(documento);
  if (!documento.exists || !dados || dados.excluidoEm !== null) {
    throw new ErroDeNegocio({ codigo: "fixo_nao_encontrado", mensagem: "Conta fixa não encontrada.", status: 404 });
  }
  return dados;
}

function paraFixoDto({ id, dados, mesAtual }: { id: string; dados: DocumentData; mesAtual: string }): FixoDto {
  return {
    id,
    tipo: dados.tipo,
    titulo: dados.titulo,
    valorCentavos: dados.valorCentavos,
    valorEstimado: dados.valorEstimado === true,
    categoriaId: dados.categoriaId,
    contaId: dados.contaId ?? null,
    diaDoVencimento: dados.diaDoVencimento,
    primeiroMes: dados.primeiroMes,
    ultimoMes: dados.ultimoMes ?? null,
    situacao: obterSituacao({ dados, mesAtual }),
  };
}

function obterSituacao({ dados, mesAtual }: { dados: DocumentData; mesAtual: string }): SituacaoDoFixo {
  if (dados.ultimoMes && dados.ultimoMes < mesAtual) return "encerrado";
  if (dados.pausado === true) return "pausado";
  return "ativo";
}
