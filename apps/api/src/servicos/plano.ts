import { detectarPadroes } from "./padroes.ts";
import { ehReserva } from "./metas.ts";
import { considerar } from "./acompanhamento.ts";
import { consultas } from "../repositorios/index.ts";
import { calcularMesesQueFaltam } from "./fixos.ts";
import { lerAssinaturas, projetarAssinaturas } from "./previsoes.ts";
import { ehPacoteLegado } from "../cifra/criptografia.ts";
import { calcularSugestaoDoMes, contarMesesEntre } from "../dominio/metas.ts";
import type { Registro } from "../repositorios/financeiro.ts";
import { montarDataNoMes, obterHojeNoFuso, obterIntervaloDoMes, somarMeses } from "../dominio/datas.ts";
import { PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { listarFaturasPorVencimento } from "./cartoes.ts";
import { listarContasDaFamilia } from "./contas.ts";
import { listarLancamentosPorVencimento } from "./lancamentos.ts";
import { exigirPapel } from "./permissoes.ts";

export async function planejar(familiaId: string, uid: string, horizonte=12, apenasRitmo=false) {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const { indexada, fuso, corte } = await consultas.familia(familiaId);
  const hoje = obterHojeNoFuso({ fuso });
  const mes = hoje.slice(0,7);
  const periodo = (meses: number) => somarMeses({ mes, meses });
  const inicio = periodo(-3) + "-01";
  const fim = obterIntervaloDoMes({ mes: periodo(horizonte-1) }).fim;
  const [contas, originais, cobrancas, limites, parcelas, recorrencias] = await Promise.all([
    listarContasDaFamilia({ familiaId }),
    listarLancamentosPorVencimento({ familiaId, inicio, fim, incluirAtrasados: true }),
    listarFaturasPorVencimento({ familiaId, hoje, comPendencias: indexada, inicio: indexada ? inicio : "0001-01-01", fim }),
    apenasRitmo?[]:consultas.limites(familiaId),
    apenasRitmo?[]:consultas.parcelas(familiaId, periodo(-3)),
    lerAssinaturas(familiaId),
  ]);
  const itens=originais.filter(l=>considerar(corte,l));
  const faturas=cobrancas.filter(f=>considerar(corte,f,"f"));
  return montarPlano({ horizonte, corte:corte?.inicio, hoje, contas, itens, faturas, limites,
    compras: parcelas, recorrencias,
    ...await carregarRecorrencias(familiaId, mes, itens) });
}

export async function carregarRecorrencias(familiaId: string, mes: string, itens: Registro[]) {
  return consultas.carregarRecorrencias(familiaId, mes, itens.map(i => ({ id: i.id })));
}

type DadosDoPlano = {
  horizonte?:number;
  corte?:string;
  hoje: string;
  contas: Registro[];
  itens: Registro[];
  faturas: Registro[];
  limites: Registro[];
  compras: Registro[];
  recorrencias: Registro[];
  fixos: Registro[];
  objetivos: Registro[];
  excluidos: Set<string>;
};

// As previsões virtuais nunca gravam na conta nem alteram o limite.
export function montarPlano({ horizonte=12,corte="",hoje, contas, itens: existentes, faturas, limites, compras, recorrencias,
  fixos, objetivos, excluidos }: DadosDoPlano) {
  const mes=hoje.slice(0,7);
  const itens = existentes.filter(l => !l.metaId || l.vencimento >= mes);
  const estimativas: { origem: string; referencia: string; titulo: string; tipo: string; vencimento: string; valorCentavos: number }[] = [];
  for (const fixo of fixos) {
    if (fixo.excluidoEm) continue;
    for (const m of calcularMesesQueFaltam({ fixo, mesAtual: mes,horizonte })) {
      const id = "fixo_" + fixo.id + "_" + m;
      if (excluidos.has(id) || itens.some(l => l.id === id)) continue;
      const vencimento = montarDataNoMes({ mes: m, dia: fixo.diaDoVencimento });
      if(vencimento<corte) continue;
      const item = { origem: "fixo", referencia: fixo.id, titulo: ehPacoteLegado(fixo.titulo) ? "Conta fixa" : fixo.titulo ?? "Conta fixa",
        tipo: fixo.tipo, vencimento, valorCentavos: fixo.valorCentavos };
      estimativas.push(item);
      itens.push({ ...item, id, fixoId: fixo.id, abertoCentavos: fixo.valorCentavos, noCreditoCentavos: 0 });
    }
  }
  const periodo = (meses: number) => somarMeses({ mes, meses });
  const { assinaturas, previsoes, previsto } = projetarAssinaturas(mes, recorrencias,corte,horizonte);
  let saldo = contas.reduce((s,c) => s + (c.tipo === "reserva" ? 0 : c.saldoCentavos), 0);
  let livreCentavos = saldo;
  const custos = (m: string) => itens.reduce((s,l) => s + (l.tipo === "despesa" && !l.metaId && l.vencimento>=corte && l.vencimento.startsWith(m) ? l.valorCentavos - l.noCreditoCentavos : 0),0);
  const totalFaturas = (m: string) => faturas.reduce((s,f) => s + (f.vencimento>=corte && f.vencimento.startsWith(m) ? f.totalCentavos - f.roladoCentavos : 0),0);
  const folgas = new Map<string, number>();
  for (const l of itens) {
    if (l.metaId || l.vencimento<corte) continue;
    const m = l.vencimento.slice(0,7);
    folgas.set(m, (folgas.get(m) ?? 0) + (l.tipo === "entrada" ? l.valorCentavos : l.noCreditoCentavos - l.valorCentavos));
  }
  for (const f of faturas) {
    if(f.vencimento<corte) continue;
    const m = f.vencimento.slice(0,7);
    folgas.set(m, (folgas.get(m) ?? 0) - f.totalCentavos + f.roladoCentavos);
  }
  const faltas = new Map(objetivos.map(g => [g.id, g.valorAlvoCentavos - (contas.find(c => c.id === g.contaId)?.saldoCentavos ?? 0)]));
  // A mesma base do saldo projetado, sem deduzir duas vezes as parcelas da fatura.
  const porDia = new Map<string, number>();
  function comprometer(data: string, valor: number) {
    if (valor > 0) porDia.set(data, (porDia.get(data) ?? 0) + valor);
  }
  for (const l of itens) if (l.tipo !== "entrada") comprometer(l.vencimento,l.abertoCentavos);
  for (const f of faturas) comprometer(f.vencimento,f.abertoCentavos);
  for (const a of previsoes) comprometer(a.vencimento,a.valorCentavos);
  const recebimentos=itens.filter(l=>l.tipo==="entrada" && l.abertoCentavos>0 && l.vencimento>=hoje && l.vencimento.slice(0,7)<=periodo(horizonte-1))
    .map(l=>({data:String(l.vencimento),valorCentavos:Number(l.abertoCentavos)}));
  const meses = Array.from({ length: horizonte }, (_,i) => {
    const m = periodo(i);
    const inclui = (data: string) => data.startsWith(m) || (i === 0 && data < m);
    let entradas = 0, receber = 0, pagar = 0, metas = 0;
    for (const l of itens) {
      if (!inclui(l.vencimento)) continue;
      if (l.tipo === "entrada") {
        if (l.vencimento>=corte && l.vencimento.startsWith(m)) entradas += l.valorCentavos;
        if (l.vencimento >= hoje) receber += l.abertoCentavos;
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
      if (!g.prazoMes || ehReserva(g) || g.situacao === "encerrada" || falta <= 0 || g.primeiroMes > m || g.prazoMes < m || excluidos.has(id)) continue;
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
      comprometer(obterIntervaloDoMes({ mes: m }).fim,sugestaoCentavos);
      faltas.set(g.id, falta - sugestaoCentavos);
      estimativas.push({ origem: "meta", referencia: g.id, titulo: ehPacoteLegado(g.nome) ? "Meta" : g.nome,
        tipo: "despesa", vencimento: obterIntervaloDoMes({ mes: m }).fim, valorCentavos: sugestaoCentavos });
    }
    if (!i) livreCentavos -= pagar + metas;
    saldo += receber - pagar - metas;
    const cartoes = totalFaturas(m);
    const despesas = custos(m) + cartoes + estimado;
    const doMes=itens.filter(l=>!l.metaId && l.vencimento>=corte && l.vencimento.startsWith(m));
    const recebido=doMes.reduce((s,l)=>s+(l.tipo==="entrada"?(l.pagoCentavos??0):0),0);
    const pago=doMes.reduce((s,l)=>s+(l.tipo==="despesa"?(l.pagoCentavos??0)-(l.noCreditoCentavos??0):0),0)
      +faturas.reduce((s,f)=>s+(f.vencimento>=corte && f.vencimento.startsWith(m)?f.pagoCentavos:0),0);
    return { mes: m, recebido, pago, assinaturas: estimado, entradas, despesas, faturas: cartoes, metas, saldo, comprometidoCentavos: pagar + metas,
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
    const usado = faturas.reduce((s,f) => s + (f.vencimento.startsWith(mes) && (!d.cartaoId || d.cartaoId === f.cartaoId) ? f.totalCentavos - (f.roladoCentavos ?? 0) : 0),0);
    const usoPorMes = meses.map(({mes:m}) =>
      faturas.reduce((s,f)=>s+(f.vencimento.startsWith(m) && (!d.cartaoId || d.cartaoId===f.cartaoId)?f.totalCentavos-(f.roladoCentavos??0):0),0)
      + previsoes.reduce((s,p)=>s+(p.vencimento.startsWith(m) && (!d.cartaoId || d.cartaoId===p.cartaoId)?p.valorCentavos:0),0));
    return { usoPorMes, nome: faturas.find(f => f.cartaoId === d.cartaoId)?.cartaoNome ?? "", cartaoId: d.cartaoId as string | null, valorCentavos: Number(d.valorCentavos), alerta: Number(d.alerta), usado };
  });
  const liberacoes = faturas.filter(f => f.abertoCentavos > 0 && f.vencimento.slice(0,7) <= periodo(horizonte-1))
    .map(f => ({ cartaoId: String(f.cartaoId), fechamento: String(f.mes), vencimento: String(f.vencimento), valorCentavos: Number(f.abertoCentavos) }))
    .sort((a,b) => a.vencimento.localeCompare(b.vencimento));
  const porId = new Map(faturas.map(f => [f.id, f]));
  function aberta(id: string) {
    const f = porId.get(id);
    if (!f || f.roladoCentavos > 0 || (f.pagoCentavos > 0 && f.abertoCentavos > 0)) return null;
    return f.abertoCentavos > 0;
  }
  const parcelas = compras.filter(p => !p.excluidoEm && p.vencimento>=corte && p.parcelaTotal > 1 && p.vencimento.slice(0,7) >= mes)
    .map(p => ({ aberta: aberta(p.faturaId), fechamento: String(p.faturaId).slice(-7), cartaoId: p.cartaoId as string, compraId: p.compraId as string, titulo: ehPacoteLegado(p.titulo) ? null : p.titulo ?? null,
      vencimento: p.vencimento as string, numero: Number(p.parcelaNumero), total: Number(p.parcelaTotal), valorCentavos: Number(p.valorCentavos) }))
    .sort((a,b) => a.vencimento.localeCompare(b.vencimento));
  // Sem vínculo entre pagamento e item, o aberto da fatura é o máximo atribuível às parcelas.
  const parcelado=new Map<string,number>();
  for(const p of compras){
    if(p.excluidoEm || !(p.parcelaTotal>1) || p.vencimento<corte || p.vencimento.slice(0,7)<=mes) continue;
    parcelado.set(p.faturaId,(parcelado.get(p.faturaId)??0)+Number(p.valorCentavos));
  }
  let parcelasFuturasCentavos=0;
  for(const [id,total] of parcelado){
    const fatura=porId.get(id);
    parcelasFuturasCentavos+=fatura?Math.min(total,Math.max(0,fatura.abertoCentavos)):total;
  }
  const compromissos = Array.from(porDia, ([data, valorCentavos])=>({data, valorCentavos}))
    .sort((a,b)=>a.data.localeCompare(b.data));
  const anterior = periodo(-1);
  const despesasAnterioresCentavos = itens.some(l=>!l.metaId && l.vencimento.startsWith(anterior)) ||
    faturas.some(f=>f.vencimento.startsWith(anterior)) ? custos(anterior) + totalFaturas(anterior) : null;
  const sinais=detectarPadroes([...existentes,...compras].filter(p=>p.vencimento>=corte && p.vencimento>=periodo(-3)),mes,anterior);
  return { sinais, recebimentos, compromissos, despesasAnterioresCentavos, liberacoes, estimativas, meses, aumentos, tetos, livreCentavos, parcelasFuturasCentavos, assinaturas, parcelas, previsoes };
}
