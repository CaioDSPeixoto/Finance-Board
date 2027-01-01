import { considerar } from "./acompanhamento.ts";
import { carregarRecorrencias, montarPlano } from "./plano.ts";
import { lerAssinaturas, projetarAssinaturas } from "./previsoes.ts";
import { obterHojeNoFuso, obterIntervaloDoMes, obterMesDaData, somarMeses, somarDias } from "../dominio/datas.ts";
import { PAPEIS_QUE_ESCREVEM, PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { consultas } from "../repositorios/index.ts";
import { listarFaturasPorVencimento, type FaturaDto } from "./cartoes.ts";
import { listarContasDaFamilia, type ContaDto } from "./contas.ts";
import { completarMesesDosFixos } from "./fixos.ts";
import { completarMesesDasMetas } from "./metas.ts";
import { listarLancamentosPorVencimento, type LancamentoDto } from "./lancamentos.ts";
import { exigirPapel } from "./permissoes.ts";

export type ResumoDoMesDto = {
  mes: string;
  paraGuardarCentavos: number;
  guardadoCentavos: number;
  entradasCentavos: number;
  recebidoCentavos: number;
  assinaturasCentavos: number;
  saidasCentavos: number;
  pagoCentavos: number;
  resultadoCentavos: number;
  livreCentavos: number;
  saldoPrevistoNoFimDoMesCentavos: number;
};

export type ResumoDto = {
  sinais: { antesDaEntrada:number; faturasMes:number; reajuste:number; maiorAssinatura:number };
  proximaEntradaMes:string|null;
  avulsosHojeCentavos:number;
  hoje: string;
  saldoReservadoCentavos: number;
  saldoDisponivelCentavos: number;
  saldoTotalCentavos: number;
  contas: ContaDto[];
  vencidos: { quantidade: number; totalCentavos: number };
  aPagarNosProximosDiasCentavos: number;
  aReceberNosProximosDiasCentavos: number;
  despesasVencidas: LancamentoDto[];
  proximosVencimentos: LancamentoDto[];
  faturasAPagar: FaturaDto[];
  mes: ResumoDoMesDto;
};

const DIAS_DA_JANELA_DE_VENCIMENTOS = 7;

export async function obterResumo({ familiaId, uid }: { familiaId: string; uid: string }): Promise<ResumoDto> {
  const papel = await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });

  const { indexada, fuso, corte } = await consultas.familia(familiaId);
  const hoje = obterHojeNoFuso({ fuso });
  const fimDaJanela = somarDias({ data: hoje, dias: DIAS_DA_JANELA_DE_VENCIMENTOS });
  const mesAtual = obterMesDaData({ data: hoje });
  const intervaloDoMes = obterIntervaloDoMes({ mes: mesAtual });
  if(corte && corte.inicio>intervaloDoMes.inicio) intervaloDoMes.inicio=corte.inicio;
  const fimDaConsulta = fimDaJanela > intervaloDoMes.fim ? fimDaJanela : intervaloDoMes.fim;
  const leitor = !PAPEIS_QUE_ESCREVEM.includes(papel);
  const inicio = leitor ? somarMeses({mes:mesAtual,meses:-3}) + "-01" : intervaloDoMes.inicio;
  if (!leitor) {
    await completarMesesDosFixos({ familiaId, uid, hoje });
    await completarMesesDasMetas({ familiaId, uid, hoje });
  }

  const [contas, originais, cobrancas, recorrencias] = await Promise.all([
    listarContasDaFamilia({ familiaId }),
    listarLancamentosPorVencimento({ familiaId, inicio, incluirAtrasados: true, fim: fimDaConsulta }),
    listarFaturasPorVencimento({ familiaId, comPendencias: indexada, inicio: indexada ? inicio : "0001-01-01", fim: fimDaConsulta, hoje }),
    lerAssinaturas(familiaId),
  ]);
  const todosOsLancamentos=originais.filter(l=>considerar(corte,l));
  const faturas=cobrancas.filter(f=>considerar(corte,f,"f"));
  const lancamentos = todosOsLancamentos.filter((lancamento) => lancamento.metaId === null);
  const lancamentosDeMetas = todosOsLancamentos.filter((lancamento) => lancamento.metaId !== null);
  const saldoTotalCentavos = contas.reduce((total, conta) => total + conta.saldoCentavos, 0);

  const saldoReservadoCentavos = contas.filter(c => c.tipo === "reserva").reduce((total, c) => total + c.saldoCentavos, 0);
  const saldoDisponivelCentavos = saldoTotalCentavos - saldoReservadoCentavos;
  const faturasAPagar = faturas.filter(
    (fatura) => fatura.vencimento <= fimDaJanela && fatura.abertoCentavos > 0,
  );
  const faturasVencidas = faturasAPagar.filter((fatura) => fatura.vencimento < hoje);
  const faturasNaJanela = faturasAPagar.filter((fatura) => fatura.vencimento >= hoje);

  const emAberto = lancamentos.filter((lancamento) => !lancamento.quitado);
  const vencidos = emAberto.filter((lancamento) => lancamento.vencimento < hoje);
  const naJanela = emAberto.filter((lancamento) => lancamento.vencimento >= hoje && lancamento.vencimento <= fimDaJanela);

  const previsao = projetarAssinaturas(mesAtual, recorrencias,corte?.inicio);
  const mes = calcularResumoDoMes({ hoje, assinaturasCentavos: previsao.previsto(mesAtual),
    mes: mesAtual, intervaloDoMes, lancamentos, lancamentosDeMetas, faturas, saldoTotalCentavos: saldoDisponivelCentavos });
  if (leitor) {
    // Um leitor pode ser a primeira pessoa a abrir a família no mês.
    const plano = montarPlano({ corte:corte?.inicio, hoje, contas, itens: todosOsLancamentos, faturas, recorrencias,
      limites: [], compras: [], ...await carregarRecorrencias(familiaId, mesAtual, todosOsLancamentos) });
    const atual = plano.meses[0]!;
    mes.entradasCentavos = atual.entradas;
    mes.saidasCentavos = atual.despesas;
    mes.resultadoCentavos = atual.entradas - atual.despesas;
    mes.paraGuardarCentavos = atual.metas + mes.guardadoCentavos;
    mes.livreCentavos = plano.livreCentavos;
    mes.saldoPrevistoNoFimDoMesCentavos = atual.saldo;
  }
  const proximaEntradaMes = emAberto.filter(l=>l.tipo==="entrada" && l.abertoCentavos>0 && l.vencimento>=hoje && l.vencimento.startsWith(mesAtual))
    .map(l=>l.vencimento).sort()[0]??null;
  const assinaturas = previsao.assinaturas.filter(a=>!a.pausada);
  const antesDaEntrada = proximaEntradaMes ? [...todosOsLancamentos.filter(l=>l.tipo==="despesa"),...faturas]
    .reduce((s,l)=>s+(l.vencimento<proximaEntradaMes?Math.max(0,l.abertoCentavos):0),0) +
    previsao.previsoes.reduce((s,a)=>s+(a.vencimento<proximaEntradaMes?a.valorCentavos:0),0) : 0;
  return {
    hoje, proximaEntradaMes,
    sinais: {
      antesDaEntrada,
      faturasMes:faturas.reduce((s,f)=>s+(f.vencimento.startsWith(mesAtual)?Math.max(0,f.totalCentavos-f.roladoCentavos):0),0),
      reajuste:assinaturas.reduce((s,a)=>s+Math.max(0,a.valorCentavos-(a.anteriorCentavos??a.valorCentavos)),0),
      maiorAssinatura:assinaturas.reduce((v,a)=>Math.max(v,a.valorCentavos),0),
    },
    avulsosHojeCentavos:lancamentos.reduce((s,l)=>s+(l.tipo==="despesa" && !l.fixoId && l.vencimento===hoje?
      Math.max(0,l.pagoCentavos-l.noCreditoCentavos):0),0),
    saldoTotalCentavos, saldoReservadoCentavos, saldoDisponivelCentavos,
    contas,
    vencidos: {
      quantidade: vencidos.filter((lancamento) => lancamento.tipo === "despesa").length + faturasVencidas.length,
      totalCentavos: somarEmAberto({ lancamentos: vencidos, tipo: "despesa" }) + somarFaturas({ faturas: faturasVencidas }),
    },
    aPagarNosProximosDiasCentavos: somarEmAberto({ lancamentos: naJanela, tipo: "despesa" }) + somarFaturas({ faturas: faturasNaJanela }),
    aReceberNosProximosDiasCentavos: somarEmAberto({ lancamentos: naJanela, tipo: "entrada" }),
    despesasVencidas: vencidos.filter(l => l.tipo === "despesa"),
    proximosVencimentos: naJanela,
    faturasAPagar,
    mes,
  };
}

function calcularResumoDoMes({
  hoje,
  assinaturasCentavos,
  mes,
  intervaloDoMes,
  lancamentos,
  lancamentosDeMetas,
  faturas,
  saldoTotalCentavos,
}: {
  hoje: string;
  mes: string;
  intervaloDoMes: { inicio: string; fim: string };
  lancamentos: LancamentoDto[];
  lancamentosDeMetas: LancamentoDto[];
  faturas: FaturaDto[];
  assinaturasCentavos: number;
  saldoTotalCentavos: number;
}): ResumoDoMesDto {
  const { inicio, fim } = intervaloDoMes;
  const lancamentosDoMes = lancamentos.filter((lancamento) => lancamento.vencimento >= inicio && lancamento.vencimento <= fim);
  const faturasDoMes = faturas.filter((fatura) => fatura.vencimento >= inicio && fatura.vencimento <= fim);
  const entradasDoMes = lancamentosDoMes.filter((lancamento) => lancamento.tipo === "entrada");
  const despesasDoMes = lancamentosDoMes.filter((lancamento) => lancamento.tipo === "despesa");
  const entradasCentavos = somarValores({ lancamentos: entradasDoMes });
  const saidasCentavos = assinaturasCentavos +
    despesasDoMes.reduce((s,l) => s + l.valorCentavos - l.noCreditoCentavos, 0) + faturasDoMes.reduce((total, fatura) => total + fatura.totalCentavos - fatura.roladoCentavos, 0);

  const ateOFimDoMes = lancamentos.filter((lancamento) => !lancamento.quitado && lancamento.vencimento <= fim);
  const faturasAteOFimDoMes = faturas.filter((fatura) => fatura.abertoCentavos > 0 && fatura.vencimento <= fim);
  const livreCentavos =
    saldoTotalCentavos - assinaturasCentavos -
    somarEmAberto({ lancamentos: ateOFimDoMes, tipo: "despesa" }) -
    somarFaturas({ faturas: faturasAteOFimDoMes }) -
    lancamentosDeMetas.reduce((s, l) => s + (l.vencimento >= inicio && l.vencimento <= fim ? l.abertoCentavos : 0), 0);

  const metasDoMes = lancamentosDeMetas.filter((lancamento) => lancamento.vencimento >= inicio && lancamento.vencimento <= fim);
  return {
    mes,
    paraGuardarCentavos: somarValores({ lancamentos: metasDoMes }),
    guardadoCentavos: metasDoMes.reduce((total, lancamento) => total + lancamento.pagoCentavos, 0),
    entradasCentavos,
    recebidoCentavos: entradasDoMes.reduce((total, lancamento) => total + lancamento.pagoCentavos, 0),
    assinaturasCentavos, saidasCentavos,
    pagoCentavos:
      despesasDoMes.reduce((total, lancamento) => total + lancamento.pagoCentavos - lancamento.noCreditoCentavos, 0) + faturasDoMes.reduce((total, fatura) => total + fatura.pagoCentavos, 0),
    resultadoCentavos: entradasCentavos - saidasCentavos,
    livreCentavos,
    saldoPrevistoNoFimDoMesCentavos: livreCentavos + somarEmAberto({ lancamentos: ateOFimDoMes.filter(l=>l.vencimento>=hoje), tipo: "entrada" }),
  };
}

function somarValores({ lancamentos }: { lancamentos: LancamentoDto[] }): number {
  return lancamentos.reduce((total, lancamento) => total + lancamento.valorCentavos, 0);
}

function somarEmAberto({ lancamentos, tipo }: { lancamentos: LancamentoDto[]; tipo: LancamentoDto["tipo"] }): number {
  return lancamentos.filter((lancamento) => lancamento.tipo === tipo).reduce((total, lancamento) => total + lancamento.abertoCentavos, 0);
}

function somarFaturas({ faturas }: { faturas: FaturaDto[] }): number {
  return faturas.reduce((total, fatura) => total + fatura.abertoCentavos, 0);
}
