import type { Registro } from "../repositorios/financeiro.ts";
import type { montarPlano } from "./plano.ts";

type Periodo = {
  recebido:number; pago:number; ajustes:number; aportes:number; variacaoPatrimonial:number;
  entradasCentavos: number; despesasCentavos: number; fluxoRealizadoCentavos: number;
  porCategoriaCentavos: Record<string, number>;
};

export function resumirPeriodos(dados: Record<"lancamentos" | "faturas" | "pagamentos" | "ajustes", Registro[]>) {
  const mensal: Record<string, Periodo> = Object.create(null);
  const anual: Record<string, Periodo> = Object.create(null);
  function acumular(data: string, aplicar: (p: Periodo) => void) {
    if (!data) return;
    for (const [mapa, chave] of [[mensal, data.slice(0,7)], [anual, data.slice(0,4)]] as const) {
      aplicar(mapa[chave] ??= { recebido:0, pago:0, ajustes:0, aportes:0, variacaoPatrimonial:0, entradasCentavos: 0, despesasCentavos: 0, fluxoRealizadoCentavos: 0, porCategoriaCentavos: Object.create(null) });
    }
  }
  for (const l of dados.lancamentos) {
    if (l.excluidoEm || l.metaId) continue;
    acumular(l.vencimento, p => {
      if (!l.cartaoId && l.tipo === "entrada") p.entradasCentavos += l.valorCentavos;
      if (!l.cartaoId && l.tipo === "despesa") p.despesasCentavos += l.valorCentavos - (l.noCreditoCentavos ?? 0);
      // A rolagem muda o vencimento da dívida, sem criar uma segunda compra.
      if (l.origem === "restanteDaFatura" || (!l.cartaoId && l.tipo !== "despesa")) return;
      const valor = (l.tipo === "entrada" ? -1 : 1) * (l.valorCentavos - (l.noCreditoCentavos ?? 0));
      const id = l.categoriaId ?? "sem-categoria";
      p.porCategoriaCentavos[id] = (p.porCategoriaCentavos[id] ?? 0) + valor;
    });
  }
  for (const f of dados.faturas)
    acumular(f.vencimento, p => {
      const liquido = f.totalCentavos - (f.roladoCentavos ?? 0);
      p.despesasCentavos += liquido;
      p.variacaoPatrimonial -= liquido;
    });
  for (const d of dados.pagamentos) acumular(d.data, p => {
    const efeito = d.efeitoNoSaldoCentavos ?? 0;
    if (d.contaDestinoId) {
      p.aportes -= efeito;
      return;
    }
    p.fluxoRealizadoCentavos += efeito;
    if (!d.faturaId) p.variacaoPatrimonial += efeito;
    if (efeito>0) p.recebido += efeito;
    else p.pago -= efeito;
  });
  for (const d of dados.ajustes) acumular(d.data, p => {
    const valor = d.contaDestinoId ? 0 : d.efeitoNoSaldoCentavos ?? 0;
    p.ajustes += valor;
    p.fluxoRealizadoCentavos += valor;
    p.variacaoPatrimonial += valor;
  });
  return { mensal, anual };
}

export function indicadores(dados: Record<"contas" | "cartoes" | "faturas" | "pagamentos" |
  "ajustes" | "lancamentos" | "assinaturas", Registro[]>, plano: ReturnType<typeof montarPlano>) {
  const { mensal, anual } = resumirPeriodos(dados);
  const liberacao = dados.faturas.filter(f => f.abertoCentavos > 0).map(f => ({
    cartaoId: f.cartaoId, faturaId: f.id, vencimento: f.vencimento, sePagaIntegralmenteCentavos: f.abertoCentavos,
  })).sort((a,b) => a.vencimento.localeCompare(b.vencimento));
  const saldoContasCentavos = dados.contas.reduce((s,c) => s + (c.ativa ? c.saldoCentavos : 0),0);
  const dividaCartoesCentavos = dados.cartoes.reduce((s,c) => s + c.usadoCentavos,0);
  const custoMensalCentavos = dados.assinaturas.reduce((s,a) => s + (a.ativa && !a.pausada ? a.valorCentavos : 0),0);
  let saldo = saldoContasCentavos;
  const evolucao = Object.keys(mensal).sort().reverse().map(mes => {
    const saldoFinalCentavos = saldo;
    saldo -= mensal[mes]!.fluxoRealizadoCentavos;
    return { mes, saldoFinalCentavos };
  }).reverse();
  return { mensal, anual, evolucao, liberacao, saldoContasCentavos, dividaCartoesCentavos,
    liquidoAposCartoesCentavos: saldoContasCentavos - dividaCartoesCentavos,
    custoMensalCentavos, custoAnualizadoCentavos: 12 * custoMensalCentavos,
    mesesComDeficit: plano.meses.filter(m => m.saldo < 0).map(m => m.mes),
    dicionario: {
      mensal: "Movimentos registrados por vencimento, sem previsões virtuais. Entradas e despesas excluem transferências e reservas.",
      anual: "Mesmos critérios do mensal, somados por ano civil.",
      porCategoriaCentavos: "Despesas por ID da categoria, por parcela original, sem repetir juros, créditos ou saldo transferido para outra fatura.",
      fluxoRealizadoCentavos: "Efeito líquido de pagamentos, estornos e ajustes pela data efetiva. Transferências internas não afetam o total.",
      evolucao: "Estimativa retrospectiva do saldo das contas a partir dos movimentos com data. Saldos iniciais são tratados como base constante.",
      liberacao: "Estimativa por fatura se quitada integralmente, sem distribuir limite inicial sem fatura.",
      custoAnualizadoCentavos: "Doze vezes a mensalidade das assinaturas ativas, inclusive futuras. Não é o gasto histórico.",
      planejamento: "Valores em centavos. Comprometimento em percentual ou nulo sem receita. Estimativas de fixos e metas e previsões de assinatura já entram nos meses. Saldo exclui reservas.",
    } };
}
