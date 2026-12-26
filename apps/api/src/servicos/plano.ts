import { ehPacoteLegado } from "../cifra/criptografia.ts";
import { calcularCicloDaCompra } from "../dominio/cartoes.ts";
import type { DocumentData } from "firebase-admin/firestore";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { montarDataNoMes, obterHojeNoFuso, obterIntervaloDoMes, somarMeses } from "../dominio/datas.ts";
import { PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { obterBanco } from "../firebase.ts";
import { listarFaturasPorVencimento } from "./cartoes.ts";
import { listarContasDaFamilia } from "./contas.ts";
import { listarLancamentosPorVencimento } from "./lancamentos.ts";
import { exigirPapel } from "./permissoes.ts";

export async function planejar(familiaId: string, uid: string) {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const raiz = obterBanco().collection("familias").doc(familiaId);
  const hoje = obterHojeNoFuso({ fuso: lerDocumento(await raiz.get())?.fuso });
  const mes = hoje.slice(0,7);
  const periodo = (meses: number) => somarMeses({ mes, meses });
  const inicio = periodo(-1) + "-01";
  const fim = obterIntervaloDoMes({ mes: periodo(11) }).fim;
  const [contas, itens, faturas, limites, parcelas, recorrencias] = await Promise.all([
    listarContasDaFamilia({ familiaId }),
    listarLancamentosPorVencimento({ familiaId, inicio, fim, incluirAtrasados: true }),
    listarFaturasPorVencimento({ familiaId, hoje, inicio: "0001-01-01", fim }),
    raiz.collection("tetos").get(),
    raiz.collection("lancamentos").where("origem","==","compraNoCartao").where("vencimento",">=",mes+"-01").get(),
    raiz.collection("assinaturas").where("ativa", "==", true).get(),
  ]);
  return montarPlano(mes, contas, itens, faturas, limites.docs.map(d => lerDocumento(d)),
    parcelas.docs.map(d => lerDocumento(d)), recorrencias.docs.map(d => ({ ...lerDocumento(d), id: d.id })));
}

// Compartilhado com a exportação para não repetir leituras.
export function montarPlano(mes: string, contas: DocumentData[], itens: DocumentData[], faturas: DocumentData[],
  limites: DocumentData[], compras: DocumentData[], recorrencias: DocumentData[]) {
  const periodo = (meses: number) => somarMeses({ mes, meses });
  const assinaturas = recorrencias.filter(a => a.ativa).map(a => ({
    id: a.id as string, cartaoId: a.cartaoId as string, titulo: a.titulo as string,
    proxima: a.proxima as string, valorCentavos: Number(a.valorCentavos), categoriaId: a.categoriaId as string,
    dia: Number(a.inicio.slice(8)), diaDeFechamento: Number(a.diaDeFechamento), diaDeVencimento: Number(a.diaDeVencimento),
  }));
  const previsoes = assinaturas.flatMap(a => {
    const primeiro = a.proxima.slice(0,7);
    const datas = [];
    for (let i = -2; i < 12; i++) {
      const competencia = periodo(i);
      if (competencia < primeiro) continue;
      const data = montarDataNoMes({ mes: competencia, dia: a.dia });
      const { vencimento } = calcularCicloDaCompra({ ...a, data });
      if (vencimento.slice(0,7) >= mes && vencimento.slice(0,7) <= periodo(11))
        datas.push({ assinaturaId: a.id, cartaoId: a.cartaoId, data, vencimento, valorCentavos: a.valorCentavos });
    }
    return datas;
  });
  const previsto = (m: string) => previsoes.reduce((s, a) => s + (a.vencimento.startsWith(m) ? a.valorCentavos : 0), 0);
  let saldo = contas.reduce((s,c) => s + (c.tipo === "reserva" ? 0 : c.saldoCentavos), 0);
  let livreCentavos = saldo;
  const custos = (m: string) => itens.reduce((s,l) => s + (l.tipo === "despesa" && !l.metaId && l.vencimento.startsWith(m) ? l.valorCentavos - l.noCreditoCentavos : 0),0);
  const totalFaturas = (m: string) => faturas.reduce((s,f) => s + (f.vencimento.startsWith(m) ? f.totalCentavos - f.roladoCentavos : 0),0);
  const meses = Array.from({ length: 12 }, (_,i) => {
    const m = periodo(i);
    const inclui = (data: string) => data.startsWith(m) || (i === 0 && data < m);
    let entradas = 0, receber = 0, pagar = 0, metas = 0;
    for (const l of itens) {
      if (!inclui(l.vencimento)) continue;
      if (l.tipo === "entrada") {
        if (l.vencimento.startsWith(m)) entradas += l.valorCentavos;
        receber += l.abertoCentavos;
      } else if (l.metaId) metas += l.abertoCentavos;
      else pagar += l.abertoCentavos;
    }
    for (const f of faturas) if (inclui(f.vencimento)) pagar += Math.max(0,f.abertoCentavos);
    const estimado = previsto(m);
    pagar += estimado;
    if (!i) livreCentavos -= pagar + metas;
    saldo += receber - pagar - metas;
    const cartoes = totalFaturas(m);
    const despesas = custos(m) + cartoes + estimado;
    return { mes: m, assinaturas: estimado, entradas, despesas, faturas: cartoes, metas, saldo,
      variacao: despesas - custos(periodo(i-1)) - totalFaturas(periodo(i-1)) - previsto(periodo(i-1)),
      comprometimento: entradas ? Math.round(100 * despesas / entradas) : null };
  });
  const aumentos = itens.flatMap(l => {
    if (!l.fixoId || l.tipo !== "despesa" || !l.vencimento.startsWith(mes)) return [];
    const anterior = itens.find(a => a.fixoId === l.fixoId && a.vencimento.startsWith(periodo(-1)));
    if (!anterior || anterior.valorCentavos >= l.valorCentavos) return [];
    return [{ nome: ehPacoteLegado(l.titulo) ? l.categoriaId : l.titulo ?? l.categoriaId, aumento: l.valorCentavos - anterior.valorCentavos }];
  });
  const tetos = limites.map(d => {
    const usado = faturas.reduce((s,f) => s + (f.vencimento.startsWith(mes) && (!d.cartaoId || d.cartaoId === f.cartaoId) ? f.totalCentavos : 0),0);
    return { nome: faturas.find(f => f.cartaoId === d.cartaoId)?.cartaoNome ?? "", cartaoId: d.cartaoId as string | null, valorCentavos: Number(d.valorCentavos), alerta: Number(d.alerta), usado };
  });
  const parcelas = compras.filter(p => !p.excluidoEm && p.parcelaTotal > 1 && p.vencimento.slice(0,7) >= mes)
    .map(p => ({ cartaoId: p.cartaoId as string, compraId: p.compraId as string, titulo: ehPacoteLegado(p.titulo) ? null : p.titulo ?? null,
      vencimento: p.vencimento as string, numero: Number(p.parcelaNumero), total: Number(p.parcelaTotal), valorCentavos: Number(p.valorCentavos) }))
    .sort((a,b) => a.vencimento.localeCompare(b.vencimento));
  const parcelasFuturasCentavos = parcelas.reduce((s,p) => s + (p.vencimento.slice(0,7) > mes ? p.valorCentavos : 0),0);
  return { meses, aumentos, tetos, livreCentavos, parcelasFuturasCentavos, assinaturas, parcelas, previsoes };
}
