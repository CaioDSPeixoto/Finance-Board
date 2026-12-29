import type { Lote } from "./transacoes.ts";
import { exigirDataEfetiva, conferirEstorno } from "./dataEfetiva.ts";
import { ehPacoteLegado } from "../cifra/criptografia.ts";
import { consultas } from "../repositorios/index.ts";
import { gravarDocumento, atualizarDocumento } from "../cifra/cifraNoFirestore.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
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
  revisao?: string;
  noCreditoCentavos: number;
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
  pagamentoEm?: string;
  tipo: TipoDeLancamento;
  titulo: string | null;
  valorCentavos: number;
  vencimento: string;
  categoriaId: string | undefined;
  contaId: string | null | undefined;
  observacao: string | null | undefined;
};

export type AlteracoesDoLancamento = {
  revisao: string;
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

// Compartilha apenas snapshots durante a consulta. A decifragem continua por requisição.

export async function listarLancamentosPorVencimento({
  incluirAtrasados = false, somenteAbertos = false,
  familiaId,
  inicio,
  fim,
}: {
  familiaId: string;
  inicio: string;
  incluirAtrasados?: boolean; somenteAbertos?: boolean;
  fim: string;
}): Promise<LancamentoDto[]> {
  const documentos = await consultas.vencimentos(familiaId, inicio, fim, incluirAtrasados, somenteAbertos);
  return documentos
    .flatMap(({ id, dados, revisao }) => {
      if ((dados.aporteLivre && !dados.pagoCentavos) || dados.excluidoEm !== null || dados.cartaoId || dados.vencimento > fim) return [];
      return [{ ...paraLancamentoDto({ id, dados }), revisao }];
    })
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento) || (a.titulo ?? "").localeCompare(b.titulo ?? "", "pt-BR"));
}

export async function criarLancamento({
  lote,
  familiaId,
  uid,
  dados,
  chaveDeIdempotencia,
}: {
  lote?: Lote;
  familiaId: string;
  uid: string;
  dados: DadosParaCriarLancamento;
  chaveDeIdempotencia: string | undefined;
}): Promise<LancamentoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "lancar" });

  if (dados.pagamentoEm) await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "pagar" });
  const categoriaId = dados.categoriaId ?? ID_DA_CATEGORIA_SEM_CATEGORIA;
  const contaId = dados.contaId ?? null;
  await validarReferencias({ familiaId, tipo: dados.tipo, categoriaId, contaId });

  const lancamentoRef = obterBanco().collection(`familias/${familiaId}/lancamentos`).doc();
  const baixaRef = obterBanco().collection("familias/"+familiaId+"/pagamentos").doc();
  if(lote && !dados.pagamentoEm) throw new ErroDeNegocio({codigo:"lote_invalido",status:400,mensagem:"Informe a data de pagamento."});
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
    lote:lote ? {...lote,ids:[lancamentoRef.id],pagamento:baixaRef.id,conciliado:false,valor:dados.valorCentavos}:undefined,
    pedido: { operacao: "lancamento", dados },
    acao: async (transacao) => {
      if (dados.pagamentoEm) await exigirDataEfetiva(transacao, familiaId, dados.pagamentoEm);
      if (contaId && !dados.pagamentoEm) await exigirContaAtiva({ familiaId, contaId, transacao });
      if (dados.pagamentoEm) {
        const banco = obterBanco();
        const origem = contaId ?? ID_DA_CONTA_PADRAO;
        const referencia = banco.doc("familias/" + familiaId + "/contas/" + origem);
        await exigirContaAtiva({ familiaId, contaId: origem, transacao });
        const somas = await lerParaSomar({ transacao, referencias: [referencia] });
        const efeitoNoSaldoCentavos = dados.tipo === "entrada" ? dados.valorCentavos : -dados.valorCentavos;
        somas.somar({ referencia, deltas: { efeitosAcumuladosCentavos: efeitoNoSaldoCentavos },
          dadosSeNaoExistir: origem === ID_DA_CONTA_PADRAO ? CONTA_PADRAO : undefined });
        somas.gravar();
        gravarDocumento(transacao, baixaRef, {
          lancamentoId: lancamentoRef.id, tipo: "pagamento", data: dados.pagamentoEm,
          valorCentavos: dados.valorCentavos, contaId: origem, contaDestinoId: null, efeitoNoSaldoCentavos,
          estornado: false, criadoPor: uid, criadoEm: FieldValue.serverTimestamp(),
        });

      }
      const criado = dados.pagamentoEm ? { ...documento, pagoCentavos: dados.valorCentavos, quitado: true } : documento;
      gravarDocumento(transacao, lancamentoRef, { ...criado, criadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({ transacao, familiaId, uid, entidade: "lancamento", entidadeId: lancamentoRef.id, acao: "criado", antes: null, depois: documento });
      if (dados.pagamentoEm) registrarHistorico({ transacao, familiaId, uid, entidade: "lancamento",
        entidadeId: lancamentoRef.id, acao: "pago", antes: { pagoCentavos: 0 },
        depois: { contaId: contaId ?? ID_DA_CONTA_PADRAO, pagoCentavos: dados.valorCentavos, data: dados.pagamentoEm } });
      return paraLancamentoDto({ id: lancamentoRef.id, dados: criado });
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
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "editar" });

  const lancamentoRef = obterBanco().doc(`familias/${familiaId}/lancamentos/${lancamentoId}`);
  const atual = await lerLancamento({ referencia: lancamentoRef });
  recusarItemDeCartao({ dados: atual });
  if (atual.noCreditoCentavos) throw new ErroDeNegocio({ codigo: "vinculado_ao_cartao", mensagem: "Desfaça a compra vinculada na fatura antes de editar.", status: 409 });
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
      if (alteracoes.contaId) await exigirContaAtiva({ familiaId, contaId: alteracoes.contaId, transacao });
      if (dados.revisao !== alteracoes.revisao) throw new ErroDeNegocio({ codigo: "alterado", status: 409, mensagem: "O lançamento mudou. Atualize antes de editar." });
      if (dados.noCreditoCentavos) throw new ErroDeNegocio({ codigo: "vinculado_ao_cartao", mensagem: "Desfaça a compra vinculada na fatura antes de editar.", status: 409 });
      if (alteracoes.valorCentavos !== undefined && alteracoes.valorCentavos < dados.pagoCentavos) {
        throw new ErroDeNegocio({
          codigo: "valor_abaixo_do_pago",
          mensagem: "O valor não pode ser menor que o já pago. Estorne o pagamento antes.",
          status: 409,
        });
      }

      const mudancas: DocumentData = {};
      if (alteracoes.titulo !== undefined && !(alteracoes.titulo === null && ehPacoteLegado(atual.titulo))) mudancas.titulo = alteracoes.titulo;
      if (alteracoes.valorCentavos !== undefined) mudancas.valorCentavos = alteracoes.valorCentavos;
      if (alteracoes.categoriaId !== undefined) mudancas.categoriaId = alteracoes.categoriaId;
      if (alteracoes.contaId !== undefined) mudancas.contaId = alteracoes.contaId;
      if (alteracoes.observacao !== undefined && !(alteracoes.observacao === null && ehPacoteLegado(atual.observacao))) mudancas.observacao = alteracoes.observacao;

      const depois = { ...dados, ...mudancas };
      mudancas.quitado = depois.pagoCentavos >= depois.valorCentavos;
      atualizarDocumento(transacao, lancamentoRef, { ...mudancas, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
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
  lote,
  revisao,
  familiaId,
  uid,
  lancamentoId,
  valorCentavos,
  valorReal,
  data,
  contaId,
  chaveDeIdempotencia,
}: {
  lote?: Lote;
  familiaId: string;
  uid: string;
  lancamentoId: string;
  valorCentavos: number | undefined;
  valorReal: number | undefined;
  revisao?: string;
  data: string;
  contaId: string | null | undefined;
  chaveDeIdempotencia: string | undefined;
}): Promise<LancamentoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "pagar" });

  const banco = obterBanco();
  const lancamentoRef = banco.doc(`familias/${familiaId}/lancamentos/${lancamentoId}`);
  const pagamentoRef = banco.collection(`familias/${familiaId}/pagamentos`).doc();

  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia,
    lote:lote ? {...lote,ids:[lancamentoId],pagamento:pagamentoRef.id,conciliado:true,valor:valorCentavos??0}:undefined,
    pedido: { operacao: "pagamento", ...(revisao ? {revisao} : {}), lancamentoId, valorCentavos, valorReal, data, contaId },
    acao: async (transacao) => {
      await exigirDataEfetiva(transacao, familiaId, data);
      const dados = await lerLancamento({ referencia: lancamentoRef, transacao });
      recusarItemDeCartao({ dados });
      if(lote && !revisao) throw new ErroDeNegocio({codigo:"lote_invalido",status:400,mensagem:"Confira a revisão do lançamento."});
      if (revisao && (dados.revisao !== revisao || dados.quitado || dados.valorEstimado ||
          dados.metaId || dados.contaDestinoId || (dados.contaId && dados.contaId !== contaId) ||
          !contaId || valorReal !== undefined || valorCentavos !== dados.valorCentavos - dados.pagoCentavos)) {
        throw new ErroDeNegocio({ codigo:"alterado", status:409, mensagem:"Revise o lançamento antes de conciliar." });
      }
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
      if (dados.aporteLivre) {
        const meta=lerDocumento(await transacao.get(banco.doc("familias/"+familiaId+"/metas/"+dados.metaId)));
        const destino=lerDocumento(await transacao.get(banco.doc("familias/"+familiaId+"/contas/"+dados.contaDestinoId)));
        const saldo=(destino?.saldoInicialCentavos??0)+(destino?.efeitosAcumuladosCentavos??0);
        if(!meta || meta.situacao!=="ativa" || meta.contaId!==dados.contaDestinoId || !valorCentavos ||
           saldo+valorCentavos>meta.valorAlvoCentavos || data.slice(0,7)!==dados.vencimento.slice(0,7))
          throw new ErroDeNegocio({codigo:"aporte_invalido",mensagem:"Confira o valor restante e o mês da reserva.",status:409});
      }
      const valorDoLancamento: number = dados.aporteLivre ? dados.pagoCentavos+valorCentavos! : valorReal ?? dados.valorCentavos;
      const restante = valorDoLancamento - dados.pagoCentavos;
      if (valorReal !== undefined && restante === 0 && valorCentavos === undefined) {
        const confirmado = { valorCentavos: valorReal, valorEstimado: false, quitado: true };
        atualizarDocumento(transacao, lancamentoRef, { ...confirmado, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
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
      gravarDocumento(transacao, pagamentoRef, {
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
        ...(dados.aporteLivre ? {valorCentavos:novoPago} : valorReal === undefined ? {} : { valorCentavos: valorReal }),
        ...(valorReal !== undefined || quitado ? { valorEstimado: false } : {}),
      };
      atualizarDocumento(transacao, lancamentoRef, {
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
        depois: { contaId: contaDoPagamento, contaDestinoId, pagoCentavos: novoPago, valorDoPagamento, valorCentavos: valorDoLancamento },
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
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "estornar" });

  const banco = obterBanco();
  const lancamentoRef = banco.doc(`familias/${familiaId}/lancamentos/${lancamentoId}`);
  const pagamentoRef = banco.doc(`familias/${familiaId}/pagamentos/${pagamentoId}`);
  const estornoRef = banco.collection(`familias/${familiaId}/pagamentos`).doc();

  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      await exigirDataEfetiva(transacao, familiaId, data);
      const dados = await lerLancamento({ referencia: lancamentoRef, transacao });
      const pagamento = await transacao.get(pagamentoRef);
      const dadosDoPagamento = lerDocumento(pagamento);
      if (!pagamento.exists || dadosDoPagamento?.lancamentoId !== lancamentoId || dadosDoPagamento?.tipo !== "pagamento") {
        throw new ErroDeNegocio({ codigo: "pagamento_nao_encontrado", mensagem: "Pagamento não encontrado.", status: 404 });
      }
      if (dados.noCreditoCentavos || dadosDoPagamento.compraId) throw new ErroDeNegocio({ status: 409, codigo: "estorno_no_cartao", mensagem: "Para desfazer, peça ao dono que exclua a compra na fatura." });
      conferirEstorno(data, dadosDoPagamento.data);
      if (dadosDoPagamento.estornado === true) {
        throw new ErroDeNegocio({ codigo: "pagamento_ja_estornado", mensagem: "Este pagamento já foi estornado.", status: 409 });
      }

      const valorEstornado = dadosDoPagamento.valorCentavos as number;
      const novoPago = dados.pagoCentavos - valorEstornado;
      const contaRef = dadosDoPagamento.contaId ? banco.doc(`familias/${familiaId}/contas/${dadosDoPagamento.contaId}`) : null;
      const contaDestinoRef = dadosDoPagamento.contaDestinoId ? banco.doc(`familias/${familiaId}/contas/${dadosDoPagamento.contaDestinoId}`) : null;
      if (contaDestinoRef) {
        const reserva = lerDocumento(await transacao.get(contaDestinoRef));
        if (!reserva || reserva.saldoInicialCentavos + (reserva.efeitosAcumuladosCentavos ?? 0) < valorEstornado)
          throw new ErroDeNegocio({ codigo: "reserva_insuficiente", status: 409, mensagem: "O valor já foi resgatado da reserva." });
      }
      const somas = await lerParaSomar({ transacao, referencias: [contaRef, contaDestinoRef].filter((referencia) => referencia !== null) });
      if (contaRef) somas.somar({ referencia: contaRef, deltas: { efeitosAcumuladosCentavos: -(dadosDoPagamento.efeitoNoSaldoCentavos as number) } });
      if (contaDestinoRef) somas.somar({ referencia: contaDestinoRef, deltas: { efeitosAcumuladosCentavos: -valorEstornado } });
      somas.gravar();

      atualizarDocumento(transacao, pagamentoRef, { estornado: true });
      gravarDocumento(transacao, estornoRef, {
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
      atualizarDocumento(transacao, lancamentoRef, { pagoCentavos: novoPago, quitado: !!dados.aporteLivre, ...(dados.aporteLivre?{valorCentavos:novoPago}:{}), atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: "lancamento",
        entidadeId: lancamentoId,
        acao: "pagamento_estornado",
        antes: { pagoCentavos: dados.pagoCentavos },
        depois: { contaId: dadosDoPagamento.contaId, pagoCentavos: novoPago, pagamentoId },
      });
      return paraLancamentoDto({ id: lancamentoId, dados: { ...dados, pagoCentavos: novoPago, quitado: !!dados.aporteLivre, ...(dados.aporteLivre?{valorCentavos:novoPago}:{}) } });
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
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "editar" });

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

      atualizarDocumento(transacao, lancamentoRef, { vencimento, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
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
  const papel = await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "editarMetas" });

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

      atualizarDocumento(transacao, lancamentoRef, { excluidoEm: FieldValue.serverTimestamp(), restauravel: !dados.metaId && !dados.fixoId, atualizadoPor: uid });
      registrarHistorico({ transacao, familiaId, uid, entidade: ENTIDADES_DO_HISTORICO.lancamento, entidadeId: lancamentoId, acao: ACOES_DO_HISTORICO_DO_LANCAMENTO.excluido, antes: { titulo: dados.titulo ?? null, contaId: dados.contaId ?? null, valorCentavos: dados.valorCentavos }, depois: null });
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
      const dados = lerDocumento(documento);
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
  const dadosDaCategoria = lerDocumento(categoria);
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
  if (!conta.exists || lerDocumento(conta)?.ativa !== true || lerDocumento(conta)?.tipo === "reserva") {
    throw new ErroDeNegocio({ codigo: "conta_invalida", mensagem: "Escolha uma conta ativa fora das reservas.", status: 400 });
  }
}

function paraLancamentoDto({ id, dados }: { id: string; dados: DocumentData }): LancamentoDto {
  return {
    id,
    tipo: dados.tipo,
    titulo: ehPacoteLegado(dados.titulo) ? null : dados.titulo ?? null,
    valorCentavos: dados.valorCentavos,
    vencimento: dados.vencimento,
    competencia: dados.competencia,
    categoriaId: dados.categoriaId,
    contaId: dados.contaId ?? null,
    pagoCentavos: dados.pagoCentavos,
    noCreditoCentavos: dados.noCreditoCentavos ?? 0,
    abertoCentavos: dados.valorCentavos - dados.pagoCentavos,
    quitado: dados.quitado,
    observacao: ehPacoteLegado(dados.observacao) ? null : dados.observacao ?? null,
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
  const dados = lerDocumento(documento);
  if (!documento.exists || !dados || dados.excluidoEm !== null) {
    throw new ErroDeNegocio({ codigo: "lancamento_nao_encontrado", mensagem: "Lançamento não encontrado.", status: 404 });
  }
  return { ...dados, revisao: documento.updateTime!.valueOf() };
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
