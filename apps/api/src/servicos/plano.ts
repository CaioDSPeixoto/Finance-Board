import { calcularMesesQueFaltam } from "./fixos.ts";
import { lerAssinaturas, projetarAssinaturas } from "./previsoes.ts";
import { ehPacoteLegado } from "../cifra/criptografia.ts";
import { calcularSugestaoDoMes, contarMesesEntre } from "../dominio/metas.ts";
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
  const familia = await raiz.get();
  const indexada = familia.get("indiceFaturas") === 1;
  const hoje = obterHojeNoFuso({ fuso: familia.get("fuso") });
  const mes = hoje.slice(0,7);
  const periodo = (meses: number) => somarMeses({ mes, meses });
  const inicio = periodo(-3) + "-01";
  const fim = obterIntervaloDoMes({ mes: periodo(11) }).fim;
  const [contas, itens, faturas, limites, parcelas, recorrencias] = await Promise.all([
    listarContasDaFamilia({ familiaId }),
    listarLancamentosPorVencimento({ familiaId, inicio, fim, incluirAtrasados: true }),
    listarFaturasPorVencimento({ familiaId, hoje, comPendencias: indexada, inicio: indexada ? inicio : "0001-01-01", fim }),
    raiz.collection("tetos").get(),
    raiz.collection("lancamentos").where("origem","==","compraNoCartao").where("vencimento",">=",mes+"-01").get(),
    lerAssinaturas(familiaId),
  ]);
  return montarPlano({ mes, contas, itens, faturas, limites: limites.docs.map(d => lerDocumento(d)),
    compras: parcelas.docs.map(d => lerDocumento(d)), recorrencias,
    ...await carregarRecorrencias(familiaId, mes, itens) });
}

export async function carregarRecorrencias(familiaId: string, mes: string, itens: DocumentData[]) {
  const raiz = obterBanco().collection("familias").doc(familiaId);
  const [fixos, metas] = await Promise.all([
    raiz.collection("fixos").where("excluidoEm","==",null).get(),
    raiz.collection("metas").where("situacao","in",["ativa","concluida"]).get(),
  ]);
  const ausentes = metas.docs.filter(d => !itens.some(i => i.id === "meta_" + d.id + "_" + mes));
  const ignoradas = ausentes.length ? await obterBanco().getAll(...ausentes.map(d =>
    raiz.collection("lancamentos").doc("meta_" + d.id + "_" + mes))) : [];
  return {
    fixos: fixos.docs.map(d => ({ ...lerDocumento(d), id: d.id })),
    objetivos: metas.docs.map(d => ({ ...lerDocumento(d), id: d.id })),
    excluidos: new Set(ignoradas.filter(d => d.exists).map(d => d.id)) };
}

type DadosDoPlano = {
  mes: string;
  contas: DocumentData[];
  itens: DocumentData[];
  faturas: DocumentData[];
  limites: DocumentData[];
  compras: DocumentData[];
  recorrencias: DocumentData[];
  fixos: DocumentData[];
  objetivos: DocumentData[];
  excluidos: Set<string>;
};

// As previsões virtuais nunca gravam na conta nem alteram o limite.
export function montarPlano({ mes, contas, itens: existentes, faturas, limites, compras, recorrencias,
  fixos, objetivos, excluidos }: DadosDoPlano) {
  const itens = existentes.filter(l => !l.metaId || l.vencimento >= mes);
  const estimativas: { origem: string; referencia: string; titulo: string; tipo: string; vencimento: string; valorCentavos: number }[] = [];
  for (const fixo of fixos) {
    if (fixo.excluidoEm) continue;
    for (const m of calcularMesesQueFaltam({ fixo, mesAtual: mes })) {
      const id = "fixo_" + fixo.id + "_" + m;
      if (excluidos.has(id) || itens.some(l => l.id === id)) continue;
      const vencimento = montarDataNoMes({ mes: m, dia: fixo.diaDoVencimento });
      const item = { origem: "fixo", referencia: fixo.id, titulo: ehPacoteLegado(fixo.titulo) ? "Conta fixa" : fixo.titulo ?? "Conta fixa",
        tipo: fixo.tipo, vencimento, valorCentavos: fixo.valorCentavos };
      estimativas.push(item);
      itens.push({ ...item, id, fixoId: fixo.id, abertoCentavos: fixo.valorCentavos, noCreditoCentavos: 0 });
    }
  }
  const periodo = (meses: number) => somarMeses({ mes, meses });
  const { assinaturas, previsoes, previsto } = projetarAssinaturas(mes, recorrencias);
  let saldo = contas.reduce((s,c) => s + (c.tipo === "reserva" ? 0 : c.saldoCentavos), 0);
  let livreCentavos = saldo;
  const custos = (m: string) => itens.reduce((s,l) => s + (l.tipo === "despesa" && !l.metaId && l.vencimento.startsWith(m) ? l.valorCentavos - l.noCreditoCentavos : 0),0);
  const totalFaturas = (m: string) => faturas.reduce((s,f) => s + (f.vencimento.startsWith(m) ? f.totalCentavos - f.roladoCentavos : 0),0);
  const folgas = new Map<string, number>();
  for (const l of itens) {
    if (l.metaId) continue;
    const m = l.vencimento.slice(0,7);
    folgas.set(m, (folgas.get(m) ?? 0) + (l.tipo === "entrada" ? l.valorCentavos : l.noCreditoCentavos - l.valorCentavos));
  }
  for (const f of faturas) {
    const m = f.vencimento.slice(0,7);
    folgas.set(m, (folgas.get(m) ?? 0) - f.totalCentavos + f.roladoCentavos);
  }
  const faltas = new Map(objetivos.map(g => [g.id, g.valorAlvoCentavos - (contas.find(c => c.id === g.contaId)?.saldoCentavos ?? 0)]));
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
    const folga = (folgas.get(m) ?? 0) - estimado;
    folgas.set(m, folga);
    for (const g of objetivos) {
      const id = "meta_" + g.id + "_" + m;
      const falta = faltas.get(g.id) ?? 0;
      if (g.situacao === "encerrada" || falta <= 0 || g.primeiroMes > m || g.prazoMes < m || excluidos.has(id)) continue;
      const atual = itens.find(l => l.id === id);
      if (atual) {
        faltas.set(g.id, falta - atual.abertoCentavos);
        continue;
      }
      const anteriores = [3,2,1].flatMap(n => {
        const valor = folgas.get(periodo(i-n));
        return valor === undefined ? [] : [valor];
      });
      const { sugestaoCentavos } = calcularSugestaoDoMes({ faltaCentavos: falta, mesesRestantes: contarMesesEntre({ primeiro: m, ultimo: g.prazoMes }),
        folgaDoMesCentavos: folga, folgasAnterioresCentavos: anteriores });
      if (!sugestaoCentavos) continue;
      metas += sugestaoCentavos;
      faltas.set(g.id, falta - sugestaoCentavos);
      estimativas.push({ origem: "meta", referencia: g.id, titulo: ehPacoteLegado(g.nome) ? "Meta" : g.nome,
        tipo: "despesa", vencimento: obterIntervaloDoMes({ mes: m }).fim, valorCentavos: sugestaoCentavos });
    }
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
  const liberacoes = faturas.filter(f => f.abertoCentavos > 0 && f.vencimento.slice(0,7) <= periodo(11))
    .map(f => ({ cartaoId: String(f.cartaoId), fechamento: String(f.mes), vencimento: String(f.vencimento), valorCentavos: Number(f.abertoCentavos) }))
    .sort((a,b) => a.vencimento.localeCompare(b.vencimento));
  const porId = new Map(faturas.map(f => [f.id, f]));
  function aberta(id: string) {
    const f = porId.get(id);
    if (!f || f.roladoCentavos > 0 || (f.pagoCentavos > 0 && f.abertoCentavos > 0)) return null;
    return f.abertoCentavos > 0;
  }
  const parcelas = compras.filter(p => !p.excluidoEm && p.parcelaTotal > 1 && p.vencimento.slice(0,7) >= mes)
    .map(p => ({ aberta: aberta(p.faturaId), fechamento: String(p.faturaId).slice(-7), cartaoId: p.cartaoId as string, compraId: p.compraId as string, titulo: ehPacoteLegado(p.titulo) ? null : p.titulo ?? null,
      vencimento: p.vencimento as string, numero: Number(p.parcelaNumero), total: Number(p.parcelaTotal), valorCentavos: Number(p.valorCentavos) }))
    .sort((a,b) => a.vencimento.localeCompare(b.vencimento));
  const parcelasFuturasCentavos = parcelas.reduce((s,p) => s + (p.vencimento.slice(0,7) > mes ? p.valorCentavos : 0),0);
  return { liberacoes, estimativas, meses, aumentos, tetos, livreCentavos, parcelasFuturasCentavos, assinaturas, parcelas, previsoes };
}
