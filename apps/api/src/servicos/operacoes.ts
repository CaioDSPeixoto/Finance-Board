import { consultas, escrita } from "../repositorios/index.ts";
import { movimentar } from "./movimentacoes.ts";
import { consultarFaturaAte } from "./somasNaTransacao.ts";
import type { z } from "@hono/zod-openapi";
import { FieldPath, FieldValue, type DocumentData } from "firebase-admin/firestore";
import { atualizarDocumento, gravarDocumento, lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { montarIdDaFatura } from "../dominio/cartoes.ts";
import { montarDataNoMes, somarMeses, obterHojeNoFuso, obterIntervaloDoMes } from "../dominio/datas.ts";
import { PAPEIS_QUE_ESCREVEM, PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import type { esquemaOperacao } from "../esquemas-financeiro.ts";
import { obterBanco } from "../firebase.ts";
import { registrarHistorico } from "./historico.ts";
import { exigirContaAtiva, validarReferencias } from "./lancamentos.ts";
import { exigirPapel } from "./permissoes.ts";
import { executarEmTransacao } from "./transacoes.ts";

function conflito(mensagem: string): never {
  throw new ErroDeNegocio({ codigo: "operacao_indisponivel", status: 409, mensagem });
}

export async function operar(familiaId: string, uid: string, chaveDeIdempotencia: string, op: z.infer<typeof esquemaOperacao>) {
  if (op.acao === "indexarFaturas") {
    await exigirPapel({ familiaId, uid, papeisPermitidos: ["dono"] });
  } else await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao:
    op.acao === "orcamento" ? "tetos" : op.acao === "assinatura" ? "fixos" : (op.acao === "encerrarAssinatura" || op.acao === "gerirAssinatura") ? "editarFixos" : op.acao });
  if (op.acao === "assinatura") {
    await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "comprar" });
    await validarReferencias({ familiaId, tipo: "despesa", categoriaId: op.categoriaId, contaId: null });
  }
  if (op.acao === "ajustar" || op.acao === "orcamento" || op.acao === "resgatar" || op.acao === "estornarTransferencia") {
    return escrita.executar({ acaoHistorico: op.acao, familiaId, uid, chaveDeIdempotencia, pedido: { operacao: "operar", op } },
      tx => movimentar(tx, op));
  }
  const raiz = obterBanco().collection("familias").doc(familiaId);
  return executarEmTransacao({ familiaId, uid, chaveDeIdempotencia, pedido: { operacao: "operar", op },
    acao: async transacao => {
      const familia = lerDocumento(await transacao.get(raiz))!;
      if (op.acao === "indexarFaturas") {
        if (familia.indiceFaturas === 1) return { id: "concluido" };
        const consulta = raiz.collection("faturas").orderBy(FieldPath.documentId());
        const pagina = await transacao.get((familia.cursorFaturas ? consulta.startAfter(familia.cursorFaturas) : consulta).limit(101));
        for (const doc of pagina.docs.slice(0,100)) {
          const f = lerDocumento(doc);
          const consultarAte = consultarFaturaAte(f);
          if (f.consultarAte !== consultarAte) transacao.update(doc.ref, { consultarAte });
        }
        if (pagina.size > 100) {
          transacao.update(raiz, { cursorFaturas: pagina.docs[99]!.id });
          return { id: "continuar" };
        }
        transacao.update(raiz, { indiceFaturas: 1, cursorFaturas: FieldValue.delete() });
        return { id: "concluido" };
      }
      const data = obterHojeNoFuso({ fuso: familia.fuso });
      const autor = { criadoPor: uid, criadoEm: FieldValue.serverTimestamp(), data };
      function registrar(entidade: string, id: string, depois: DocumentData, antes: DocumentData | null = null) {
        registrarHistorico({ transacao, familiaId, uid, entidade, entidadeId: id, acao: op.acao, antes, depois });
        return { id };
      }
      if (op.acao === "assinatura") {
        const cartao = lerDocumento(await transacao.get(raiz.collection("cartoes").doc(op.cartaoId)));
        if (!cartao?.ativo || cartao.arquivado) conflito("Cartão indisponível.");
        const ref = raiz.collection("assinaturas").doc();
        gravarDocumento(transacao, ref, { ...op, ...autor, ativa: true, proxima: op.inicio,
          diaDeFechamento: cartao.diaDeFechamento, diaDeVencimento: cartao.diaDeVencimento });
        return registrar("assinatura", ref.id, op);
      }
      if (op.acao === "gerirAssinatura") {
        const ref = raiz.collection("assinaturas").doc(op.id);
        const a = lerDocumento(await transacao.get(ref));
        if (!a?.ativa || a.proxima !== op.proxima || a.valorCentavos !== op.esperado)
          conflito("A assinatura mudou. Atualize a página.");
        const dia = Number(a.inicio.slice(8));
        const seguinte = (mes: string) => montarDataNoMes({ mes: somarMeses({ mes, meses: 1 }), dia });
        const mudancas: DocumentData = {};
        switch (op.tarefa) {
          case "alterar":
            if (!op.valorCentavos) conflito("Informe o novo valor mensal.");
            if(a.valorCentavos!==op.valorCentavos){
              mudancas.anteriorCentavos=a.valorCentavos;
              mudancas.alteracaoEm=data;
            }
            mudancas.valorCentavos = op.valorCentavos;
            break;
          case "pausar":
            if (a.pausada) conflito("A assinatura já está pausada.");
            mudancas.pausada = true;
            break;
          case "retomar": {
            const cartao=lerDocumento(await transacao.get(raiz.collection("cartoes").doc(a.cartaoId)));
            if(!cartao?.ativo || cartao.arquivado) conflito("Reative o cartão antes de retomar a assinatura.");
            if (!a.pausada) conflito("A assinatura não está pausada.");
            const mes = data.slice(0,7);
            const candidata = montarDataNoMes({ mes, dia });
            mudancas.pausada = false;
            mudancas.proxima = a.proxima >= data ? a.proxima : candidata >= data ? candidata : seguinte(mes);
            break;
          }
          case "pular":
            if (a.pausada) conflito("Retome a assinatura antes de pular.");
            mudancas.proxima = seguinte(a.proxima.slice(0,7));
            break;
        }
        atualizarDocumento(transacao, ref, mudancas);
        registrarHistorico({ transacao, familiaId, uid, entidade: "assinatura", entidadeId: ref.id,
          acao: op.tarefa, antes: { proxima: a.proxima, valorCentavos: a.valorCentavos, pausada: !!a.pausada },
          depois: { titulo: a.titulo, ...mudancas } });
        return { id: ref.id };
      }
      if (op.acao === "encerrarAssinatura") {
        const ref = raiz.collection("assinaturas").doc(op.id);
        const atual = lerDocumento(await transacao.get(ref));
        if (!atual?.ativa) conflito("Assinatura já encerrada.");
        atualizarDocumento(transacao, ref, { ativa: false, encerradaEm: data });
        return registrar("assinatura", ref.id, { ativa: false }, { ativa: true });
      }
      if (op.acao === "restaurar") {
        const ref = raiz.collection("lancamentos").doc(op.id);
        const item = lerDocumento(await transacao.get(ref));
        if (!item?.excluidoEm || !item.restauravel || item.pagoCentavos || item.cartaoId || item.metaId || item.fixoId) conflito("Este lançamento não pode ser restaurado.");
        if (item.contaId) await exigirContaAtiva({ transacao, familiaId, contaId: item.contaId });
        atualizarDocumento(transacao, ref, { excluidoEm: null, restauravel: false, atualizadoPor: uid });
        return registrar("lancamento", ref.id, { titulo: item.titulo ?? null, contaId: item.contaId ?? null, valorCentavos: item.valorCentavos });
      }
      if (op.acao === "conferir" || op.acao === "tetos") {
        if (op.cartaoId && !lerDocumento(await transacao.get(raiz.collection("cartoes").doc(op.cartaoId)))?.ativo) conflito("Cartão indisponível.");
        if (op.acao === "tetos") {
          const ref = raiz.collection("tetos").doc(op.cartaoId ? "cartao_" + op.cartaoId : "geral");
          const anterior = lerDocumento(await transacao.get(ref));
          gravarDocumento(transacao, ref, { ...op, ...autor });
          return registrar("cartao", ref.id, op, anterior ?? null);
        }
        const fatura = raiz.collection("faturas").doc(montarIdDaFatura(op));
        const total = lerDocumento(await transacao.get(fatura))?.totalCentavos ?? 0;
        if (op.esperado !== total) conflito("O total da fatura mudou. Confira novamente.");
        const ref = raiz.collection("conferencias").doc();
        const dados = { cartaoId: op.cartaoId, mes: op.mes, valorCentavos: op.valorCentavos, totalCentavos: total, diferencaCentavos: op.valorCentavos - total };
        gravarDocumento(transacao, ref, { ...dados, ...autor });
        return registrar("fatura", ref.id, dados, { valorCentavos: total });
      }
      const desconhecida: never = op;
      throw new Error("Operação desconhecida " + desconhecida);
    }
  });
}

export async function lixeira(familiaId: string, uid: string) {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "restaurar" });
  return consultas.lixeira(familiaId);
}

export async function extrato(familiaId: string, uid: string, id: string, mes: string) {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const { inicio, fim } = obterIntervaloDoMes({ mes });
  const linhas = [];
  for (const d of await consultas.extrato(familiaId, id, inicio, fim)) {
    const nome = d.fonte;
    if (d.origemId && d.origemId === d.destinoId) continue;
    const transferencia = nome === "transferencias";
    const valor = transferencia ? (d.origemId === id ? -1 : 1) * Number(d.valorCentavos) :
      d.contaDestinoId === id ? (d.tipo === "estorno" ? -1 : 1) * Number(d.valorCentavos) : d.efeitoNoSaldoCentavos;
    linhas.push({ id: d.id, data: String(d.data), tipo: String(d.resgate ? "resgatar" : d.referenciaId ? "estorno" : d.faturaId ? "fatura" : d.tipo ?? nome),
      valorCentavos: Number(valor), descricao: String(d.motivo ?? ""), reversivel: transferencia && !d.estornada && !d.resgate && !d.referenciaId });
  }
  return linhas.sort((a,b) => b.data.localeCompare(a.data));
}
