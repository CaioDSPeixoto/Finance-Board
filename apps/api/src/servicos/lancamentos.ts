import { FieldValue, type DocumentData, type DocumentReference, type Transaction } from "firebase-admin/firestore";
import { obterIntervaloDoMes } from "../dominio/datas.ts";
import {
  ACOES_DO_HISTORICO_DO_LANCAMENTO,
  CONTA_PADRAO,
  ENTIDADES_DO_HISTORICO,
  ID_DA_CATEGORIA_SEM_CATEGORIA,
  ID_DA_CONTA_PADRAO,
  PAPEIS_QUE_ESCREVEM,
  PAPEIS_QUE_EXCLUEM,
  PAPEIS_QUE_LEEM,
  ORIGENS_DE_LANCAMENTO,
  type TipoDeLancamento,
  type TipoDePagamento,
} from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterBanco } from "../firebase.ts";
import { registrarHistorico } from "./historico.ts";
import { lerParaSomar } from "./somasNaTransacao.ts";
import { exigirPapel } from "./permissoes.ts";
import { executarEmTransacao } from "./transacoes.ts";

export type LancamentoDto = {
  id: string;
  tipo: TipoDeLancamento;
  titulo: string | null;
  valorCentavos: number;
  vencimento: string;
  competencia: string;
  categoriaId: string;
  contaId: string | null;
  pagoCentavos: number;
  abertoCentavos: number;
  quitado: boolean;
  observacao: string | null;
  fixoId: string | null;
  metaId: string | null;
  valorEstimado: boolean;
};

export type PagamentoDto = {
  id: string;
  lancamentoId: string;
  tipo: TipoDePagamento;
  valorCentavos: number;
  data: string;
  contaId: string | null;
  estornado: boolean;
  criadoEm: string;
};

export type DadosParaCriarLancamento = {
  tipo: TipoDeLancamento;
  titulo: string | null;
  valorCentavos: number;
  vencimento: string;
  categoriaId: string | undefined;
  contaId: string | null | undefined;
  observacao: string | null | undefined;
};

export type AlteracoesDoLancamento = {
  titulo?: string | null;
  valorCentavos?: number;
  categoriaId?: string;
  contaId?: string | null;
  observacao?: string | null;
};

export async function listarLancamentosDoMes({
  familiaId,
  uid,
  mes,
}: {
  familiaId: string;
  uid: string;
  mes: string;
}): Promise<LancamentoDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const { inicio, fim } = obterIntervaloDoMes({ mes });
  return listarLancamentosPorVencimento({ familiaId, inicio, fim });
}

export async function listarLancamentosPorVencimento({
  familiaId,
  inicio,
  fim,
}: {
  familiaId: string;
  inicio: string;
  fim: string;
}): Promise<LancamentoDto[]> {
  const snapshot = await obterBanco()
    .collection(`familias/${familiaId}/lancamentos`)
    .where("vencimento", ">=", inicio)
    .where("vencimento", "<=", fim)
    .get();

  return snapshot.docs
    .filter((documento) => documento.data().excluidoEm === null && !documento.data().cartaoId)
    .map((documento) => paraLancamentoDto({ id: documento.id, dados: documento.data() }))
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento) || (a.titulo ?? "").localeCompare(b.titulo ?? "", "pt-BR"));
}

export async function criarLancamento({
  familiaId,
  uid,
  dados,
  chaveDeIdempotencia,
}: {
  familiaId: string;
  uid: string;
  dados: DadosParaCriarLancamento;
  chaveDeIdempotencia: string | undefined;
}): Promise<LancamentoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });

  const categoriaId = dados.categoriaId ?? ID_DA_CATEGORIA_SEM_CATEGORIA;
  const contaId = dados.contaId ?? null;
  await validarReferencias({ familiaId, tipo: dados.tipo, categoriaId, contaId });

  const lancamentoRef = obterBanco().collection(`familias/${familiaId}/lancamentos`).doc();
  const documento = {
    tipo: dados.tipo,
    titulo: dados.titulo,
    valorCentavos: dados.valorCentavos,
    vencimento: dados.vencimento,
    competencia: dados.vencimento,
    categoriaId,
    contaId,
    origem: ORIGENS_DE_LANCAMENTO.normal,
    fixoId: null,
    valorEstimado: false,
    pagoCentavos: 0,
    quitado: false,
    observacao: dados.observacao ?? null,
    excluidoEm: null,
    criadoPor: uid,
  };

  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia,
    acao: async (transacao) => {
      transacao.set(lancamentoRef, { ...documento, criadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({ transacao, familiaId, uid, entidade: "lancamento", entidadeId: lancamentoRef.id, acao: "criado", antes: null, depois: documento });
      return paraLancamentoDto({ id: lancamentoRef.id, dados: documento });
    },
  });
}

export async function editarLancamento({
  familiaId,
  uid,
  lancamentoId,
  alteracoes,
}: {
  familiaId: string;
  uid: string;
  lancamentoId: string;
  alteracoes: AlteracoesDoLancamento;
}): Promise<LancamentoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });

  const lancamentoRef = obterBanco().doc(`familias/${familiaId}/lancamentos/${lancamentoId}`);
  const atual = await lerLancamento({ referencia: lancamentoRef });
  recusarItemDeCartao({ dados: atual });
  if (atual.metaId && (alteracoes.valorCentavos !== undefined || alteracoes.categoriaId !== undefined)) recusarItemDeMeta();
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
      const dados = await lerLancamento({ referencia: lancamentoRef, transacao });
      if (alteracoes.valorCentavos !== undefined && alteracoes.valorCentavos < dados.pagoCentavos) {
        throw new ErroDeNegocio({
          codigo: "valor_abaixo_do_pago",
          mensagem: "O valor não pode ser menor que o já pago. Estorne o pagamento antes.",
          status: 409,
        });
      }

      const mudancas: DocumentData = {};
      if (alteracoes.titulo !== undefined) mudancas.titulo = alteracoes.titulo;
      if (alteracoes.valorCentavos !== undefined) mudancas.valorCentavos = alteracoes.valorCentavos;
      if (alteracoes.categoriaId !== undefined) mudancas.categoriaId = alteracoes.categoriaId;
      if (alteracoes.contaId !== undefined) mudancas.contaId = alteracoes.contaId;
      if (alteracoes.observacao !== undefined) mudancas.observacao = alteracoes.observacao;

      const depois = { ...dados, ...mudancas };
      mudancas.quitado = depois.pagoCentavos >= depois.valorCentavos;
      transacao.update(lancamentoRef, { ...mudancas, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: "lancamento",
        entidadeId: lancamentoId,
        acao: "editado",
        antes: recortarCampos({ dados, campos: Object.keys(mudancas) }),
        depois: mudancas,
      });
      return paraLancamentoDto({ id: lancamentoId, dados: { ...depois, quitado: mudancas.quitado } });
    },
  });
}

export async function pagarLancamento({
  familiaId,
  uid,
  lancamentoId,
  valorCentavos,
  valorReal,
  data,
  contaId,
  chaveDeIdempotencia,
}: {
  familiaId: string;
  uid: string;
  lancamentoId: string;
  valorCentavos: number | undefined;
  valorReal: number | undefined;
  data: string;
  contaId: string | null | undefined;
  chaveDeIdempotencia: string | undefined;
}): Promise<LancamentoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });

  const banco = obterBanco();
  const lancamentoRef = banco.doc(`familias/${familiaId}/lancamentos/${lancamentoId}`);
  const pagamentoRef = banco.collection(`familias/${familiaId}/pagamentos`).doc();

  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia,
    acao: async (transacao) => {
      const dados = await lerLancamento({ referencia: lancamentoRef, transacao });
      recusarItemDeCartao({ dados });
      if (valorReal !== undefined && dados.quitado === true) {
        throw new ErroDeNegocio({ codigo: "lancamento_quitado", mensagem: "Esta conta já está paga.", status: 409 });
      }
      if (valorReal !== undefined && dados.valorEstimado !== true) {
        throw new ErroDeNegocio({
          codigo: "valor_nao_estimado",
          mensagem: "Só é possível informar o valor real de uma conta com valor aproximado.",
          status: 409,
        });
      }
      if (valorReal !== undefined && valorReal < dados.pagoCentavos) {
        throw new ErroDeNegocio({ codigo: "valor_abaixo_do_pago", mensagem: "O valor real não pode ser menor que o já pago.", status: 409 });
      }
      const valorDoLancamento: number = valorReal ?? dados.valorCentavos;
      const restante = valorDoLancamento - dados.pagoCentavos;
      if (valorReal !== undefined && restante === 0 && valorCentavos === undefined) {
        const confirmado = { valorCentavos: valorReal, valorEstimado: false, quitado: true };
        transacao.update(lancamentoRef, { ...confirmado, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
        registrarHistorico({
          transacao,
          familiaId,
          uid,
          entidade: "lancamento",
          entidadeId: lancamentoId,
          acao: "valor_confirmado",
          antes: { valorCentavos: dados.valorCentavos },
          depois: { valorCentavos: valorReal },
        });
        return paraLancamentoDto({ id: lancamentoId, dados: { ...dados, ...confirmado } });
      }
      const valorDoPagamento = valorCentavos ?? restante;
      if (valorDoPagamento <= 0 || valorDoPagamento > restante) {
        throw new ErroDeNegocio({
          codigo: "pagamento_acima_do_restante",
          mensagem: "O valor do pagamento deve ser maior que zero e no máximo o que falta pagar.",
          status: 409,
        });
      }
      const contaDoPagamento: string = (contaId === undefined ? dados.contaId : contaId) || ID_DA_CONTA_PADRAO;
      await exigirContaAtiva({ transacao, familiaId, contaId: contaDoPagamento });
      const contaDestinoId = (dados.contaDestinoId as string | undefined) ?? null;
      if (contaDestinoId && contaDestinoId === contaDoPagamento) {
        throw new ErroDeNegocio({ codigo: "conta_da_meta", mensagem: "Escolha a conta de onde o dinheiro sai, não a conta da meta.", status: 409 });
      }
      const sentido = dados.tipo === "entrada" ? 1 : -1;
      const novoPago = dados.pagoCentavos + valorDoPagamento;
      const quitado = novoPago >= valorDoLancamento;
      const contaDoPagamentoRef = banco.doc(`familias/${familiaId}/contas/${contaDoPagamento}`);
      const contaDestinoRef = contaDestinoId ? banco.doc(`familias/${familiaId}/contas/${contaDestinoId}`) : null;
      const somas = await lerParaSomar({ transacao, referencias: contaDestinoRef ? [contaDoPagamentoRef, contaDestinoRef] : [contaDoPagamentoRef] });
      somas.somar({ referencia: contaDoPagamentoRef, deltas: { efeitosAcumuladosCentavos: sentido * valorDoPagamento }, dadosSeNaoExistir: contaDoPagamento === ID_DA_CONTA_PADRAO ? CONTA_PADRAO : undefined });
      if (contaDestinoRef) somas.somar({ referencia: contaDestinoRef, deltas: { efeitosAcumuladosCentavos: valorDoPagamento } });
      somas.gravar();
      transacao.set(pagamentoRef, {
        lancamentoId,
        tipo: "pagamento",
        valorCentavos: valorDoPagamento,
        data,
        contaId: contaDoPagamento,
        contaDestinoId,
        efeitoNoSaldoCentavos: sentido * valorDoPagamento,
        estornado: false,
        criadoPor: uid,
        criadoEm: FieldValue.serverTimestamp(),
      });
      const valorConfirmado = {
        ...(valorReal === undefined ? {} : { valorCentavos: valorReal }),
        ...(valorReal !== undefined || quitado ? { valorEstimado: false } : {}),
      };
      transacao.update(lancamentoRef, {
        ...valorConfirmado,
        pagoCentavos: novoPago,
        quitado,
        atualizadoPor: uid,
        atualizadoEm: FieldValue.serverTimestamp(),
      });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: "lancamento",
        entidadeId: lancamentoId,
        acao: "pago",
        antes: { pagoCentavos: dados.pagoCentavos, valorCentavos: dados.valorCentavos },
        depois: { pagoCentavos: novoPago, valorDoPagamento, valorCentavos: valorDoLancamento },
      });
      return paraLancamentoDto({ id: lancamentoId, dados: { ...dados, ...valorConfirmado, pagoCentavos: novoPago, quitado } });
    },
  });
}

export async function estornarPagamento({
  familiaId,
  uid,
  lancamentoId,
  pagamentoId,
  data,
}: {
  familiaId: string;
  uid: string;
  lancamentoId: string;
  pagamentoId: string;
  data: string;
}): Promise<LancamentoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });

  const banco = obterBanco();
  const lancamentoRef = banco.doc(`familias/${familiaId}/lancamentos/${lancamentoId}`);
  const pagamentoRef = banco.doc(`familias/${familiaId}/pagamentos/${pagamentoId}`);
  const estornoRef = banco.collection(`familias/${familiaId}/pagamentos`).doc();

  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const dados = await lerLancamento({ referencia: lancamentoRef, transacao });
      const pagamento = await transacao.get(pagamentoRef);
      const dadosDoPagamento = pagamento.data();
      if (!pagamento.exists || dadosDoPagamento?.lancamentoId !== lancamentoId || dadosDoPagamento?.tipo !== "pagamento") {
        throw new ErroDeNegocio({ codigo: "pagamento_nao_encontrado", mensagem: "Pagamento não encontrado.", status: 404 });
      }
      if (dadosDoPagamento.estornado === true) {
        throw new ErroDeNegocio({ codigo: "pagamento_ja_estornado", mensagem: "Este pagamento já foi estornado.", status: 409 });
      }

      const valorEstornado = dadosDoPagamento.valorCentavos as number;
      const novoPago = dados.pagoCentavos - valorEstornado;
      const contaRef = dadosDoPagamento.contaId ? banco.doc(`familias/${familiaId}/contas/${dadosDoPagamento.contaId}`) : null;
      const contaDestinoRef = dadosDoPagamento.contaDestinoId ? banco.doc(`familias/${familiaId}/contas/${dadosDoPagamento.contaDestinoId}`) : null;
      const somas = await lerParaSomar({ transacao, referencias: [contaRef, contaDestinoRef].filter((referencia) => referencia !== null) });
      if (contaRef) somas.somar({ referencia: contaRef, deltas: { efeitosAcumuladosCentavos: -(dadosDoPagamento.efeitoNoSaldoCentavos as number) } });
      if (contaDestinoRef) somas.somar({ referencia: contaDestinoRef, deltas: { efeitosAcumuladosCentavos: -valorEstornado } });
      somas.gravar();

      transacao.update(pagamentoRef, { estornado: true });
      transacao.set(estornoRef, {
        lancamentoId,
        tipo: "estorno",
        referenciaId: pagamentoId,
        valorCentavos: valorEstornado,
        data,
        contaId: dadosDoPagamento.contaId ?? null,
        contaDestinoId: dadosDoPagamento.contaDestinoId ?? null,
        efeitoNoSaldoCentavos: -(dadosDoPagamento.efeitoNoSaldoCentavos as number),
        estornado: false,
        criadoPor: uid,
        criadoEm: FieldValue.serverTimestamp(),
      });
      transacao.update(lancamentoRef, { pagoCentavos: novoPago, quitado: false, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: "lancamento",
        entidadeId: lancamentoId,
        acao: "pagamento_estornado",
        antes: { pagoCentavos: dados.pagoCentavos },
        depois: { pagoCentavos: novoPago, pagamentoId },
      });
      return paraLancamentoDto({ id: lancamentoId, dados: { ...dados, pagoCentavos: novoPago, quitado: false } });
    },
  });
}

export async function adiarLancamento({
  familiaId,
  uid,
  lancamentoId,
  vencimento,
}: {
  familiaId: string;
  uid: string;
  lancamentoId: string;
  vencimento: string;
}): Promise<LancamentoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });

  const lancamentoRef = obterBanco().doc(`familias/${familiaId}/lancamentos/${lancamentoId}`);

  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const dados = await lerLancamento({ referencia: lancamentoRef, transacao });
      recusarItemDeCartao({ dados });
      if (dados.metaId) recusarItemDeMeta();
      if (dados.quitado) {
        throw new ErroDeNegocio({ codigo: "lancamento_quitado", mensagem: "Um lançamento quitado não pode ser adiado.", status: 409 });
      }

      transacao.update(lancamentoRef, { vencimento, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.lancamento,
        entidadeId: lancamentoId,
        acao: ACOES_DO_HISTORICO_DO_LANCAMENTO.adiado,
        antes: { vencimento: dados.vencimento },
        depois: { vencimento },
      });
      return paraLancamentoDto({ id: lancamentoId, dados: { ...dados, vencimento } });
    },
  });
}

export async function excluirLancamento({
  familiaId,
  uid,
  lancamentoId,
}: {
  familiaId: string;
  uid: string;
  lancamentoId: string;
}): Promise<void> {
  const papel = await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });

  const lancamentoRef = obterBanco().doc(`familias/${familiaId}/lancamentos/${lancamentoId}`);

  await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const dados = await lerLancamento({ referencia: lancamentoRef, transacao });
      const pulandoOMesDaMeta = Boolean(dados.metaId);
      if (!pulandoOMesDaMeta && !PAPEIS_QUE_EXCLUEM.includes(papel)) {
        throw new ErroDeNegocio({ codigo: "sem_permissao", mensagem: "Você não tem permissão para esta ação.", status: 403 });
      }
      recusarItemDeCartao({ dados });
      if (dados.pagoCentavos > 0) {
        throw new ErroDeNegocio({
          codigo: "lancamento_com_pagamento",
          mensagem: "Estorne os pagamentos antes de excluir o lançamento.",
          status: 409,
        });
      }

      transacao.update(lancamentoRef, { excluidoEm: FieldValue.serverTimestamp(), atualizadoPor: uid });
      registrarHistorico({ transacao, familiaId, uid, entidade: ENTIDADES_DO_HISTORICO.lancamento, entidadeId: lancamentoId, acao: ACOES_DO_HISTORICO_DO_LANCAMENTO.excluido, antes: null, depois: null });
    },
  });
}

export async function listarPagamentosDoLancamento({
  familiaId,
  uid,
  lancamentoId,
}: {
  familiaId: string;
  uid: string;
  lancamentoId: string;
}): Promise<PagamentoDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });

  const snapshot = await obterBanco()
    .collection(`familias/${familiaId}/pagamentos`)
    .where("lancamentoId", "==", lancamentoId)
    .get();

  return snapshot.docs
    .map((documento): PagamentoDto => {
      const dados = documento.data();
      return {
        id: documento.id,
        lancamentoId: dados.lancamentoId,
        tipo: dados.tipo,
        valorCentavos: dados.valorCentavos,
        data: dados.data,
        contaId: dados.contaId ?? null,
        estornado: dados.estornado === true,
        criadoEm: (dados.criadoEm?.toDate?.() as Date | undefined)?.toISOString() ?? "",
      };
    })
    .sort((a, b) => a.criadoEm.localeCompare(b.criadoEm) || a.data.localeCompare(b.data));
}

export async function validarReferencias({
  familiaId,
  tipo,
  categoriaId,
  contaId,
}: {
  familiaId: string;
  tipo: TipoDeLancamento;
  categoriaId: string;
  contaId: string | null;
}): Promise<void> {
  const banco = obterBanco();
  const categoria = await banco.doc(`familias/${familiaId}/categorias/${categoriaId}`).get();
  const dadosDaCategoria = categoria.data();
  if (!categoria.exists || dadosDaCategoria?.ativa !== true) {
    throw new ErroDeNegocio({ codigo: "categoria_invalida", mensagem: "Categoria inválida.", status: 400 });
  }
  if (categoria.id !== ID_DA_CATEGORIA_SEM_CATEGORIA && dadosDaCategoria.tipo !== tipo) {
    throw new ErroDeNegocio({ codigo: "categoria_incompativel", mensagem: "A categoria não combina com o tipo do lançamento.", status: 400 });
  }
  if (contaId) await exigirContaAtiva({ familiaId, contaId });
}

export async function exigirContaAtiva({
  transacao,
  familiaId,
  contaId,
}: {
  transacao?: Transaction;
  familiaId: string;
  contaId: string;
}): Promise<void> {
  const referencia = obterBanco().doc(`familias/${familiaId}/contas/${contaId}`);
  const conta = transacao ? await transacao.get(referencia) : await referencia.get();
  if (contaId === ID_DA_CONTA_PADRAO && !conta.exists) return;
  if (!conta.exists || conta.data()?.ativa !== true) {
    throw new ErroDeNegocio({ codigo: "conta_invalida", mensagem: "Conta inválida.", status: 400 });
  }
}

function paraLancamentoDto({ id, dados }: { id: string; dados: DocumentData }): LancamentoDto {
  return {
    id,
    tipo: dados.tipo,
    titulo: dados.titulo ?? null,
    valorCentavos: dados.valorCentavos,
    vencimento: dados.vencimento,
    competencia: dados.competencia,
    categoriaId: dados.categoriaId,
    contaId: dados.contaId ?? null,
    pagoCentavos: dados.pagoCentavos,
    abertoCentavos: dados.valorCentavos - dados.pagoCentavos,
    quitado: dados.quitado,
    observacao: dados.observacao ?? null,
    fixoId: dados.fixoId ?? null,
    metaId: dados.metaId ?? null,
    valorEstimado: dados.valorEstimado === true,
  };
}

async function lerLancamento({
  referencia,
  transacao,
}: {
  referencia: DocumentReference;
  transacao?: Transaction;
}): Promise<DocumentData> {
  const documento = transacao ? await transacao.get(referencia) : await referencia.get();
  const dados = documento.data();
  if (!documento.exists || !dados || dados.excluidoEm !== null) {
    throw new ErroDeNegocio({ codigo: "lancamento_nao_encontrado", mensagem: "Lançamento não encontrado.", status: 404 });
  }
  return dados;
}

function recusarItemDeCartao({ dados }: { dados: DocumentData }): void {
  if (dados.cartaoId) {
    throw new ErroDeNegocio({ codigo: "item_do_cartao", mensagem: "Compras no cartão são mudadas pela fatura do cartão.", status: 409 });
  }
}

function recusarItemDeMeta(): never {
  throw new ErroDeNegocio({
    codigo: "lancamento_da_meta",
    mensagem: "O valor e o mês do lançamento da meta são definidos pela meta. Ajuste a meta ou guarde o quanto quiser.",
    status: 409,
  });
}

function recortarCampos({ dados, campos }: { dados: DocumentData; campos: string[] }): Record<string, unknown> {
  return Object.fromEntries(campos.filter((campo) => campo in dados).map((campo) => [campo, dados[campo]]));
}
