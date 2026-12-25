import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { obterHojeNoFuso, obterIntervaloDoMes, obterMesDaData, somarDias } from "../dominio/datas.ts";
import { PAPEIS_QUE_ESCREVEM, PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { obterBanco } from "../firebase.ts";
import { ehFaturaAPagar } from "../dominio/cartoes.ts";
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
  saidasCentavos: number;
  pagoCentavos: number;
  resultadoCentavos: number;
  saldoPrevistoNoFimDoMesCentavos: number;
};

export type ResumoDto = {
  hoje: string;
  saldoReservadoCentavos: number;
  saldoDisponivelCentavos: number;
  saldoTotalCentavos: number;
  contas: ContaDto[];
  vencidos: { quantidade: number; totalCentavos: number };
  aPagarNosProximosDiasCentavos: number;
  aReceberNosProximosDiasCentavos: number;
  proximosVencimentos: LancamentoDto[];
  faturasAPagar: FaturaDto[];
  mes: ResumoDoMesDto;
};

const DIAS_DA_JANELA_DE_VENCIMENTOS = 7;
const QUANTIDADE_DE_PROXIMOS_VENCIMENTOS = 8;

export async function obterResumo({ familiaId, uid }: { familiaId: string; uid: string }): Promise<ResumoDto> {
  const papel = await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });

  const familia = await obterBanco().doc(`familias/${familiaId}`).get();
  const hoje = obterHojeNoFuso({ fuso: lerDocumento(familia)?.fuso });
  const fimDaJanela = somarDias({ data: hoje, dias: DIAS_DA_JANELA_DE_VENCIMENTOS });
  const mesAtual = obterMesDaData({ data: hoje });
  const intervaloDoMes = obterIntervaloDoMes({ mes: mesAtual });
  const fimDaConsulta = fimDaJanela > intervaloDoMes.fim ? fimDaJanela : intervaloDoMes.fim;
  if (PAPEIS_QUE_ESCREVEM.includes(papel)) {
    await completarMesesDosFixos({ familiaId, uid, hoje });
    await completarMesesDasMetas({ familiaId, uid, hoje });
  }

  const [contas, todosOsLancamentos, faturas] = await Promise.all([
    listarContasDaFamilia({ familiaId }),
    listarLancamentosPorVencimento({ familiaId, inicio: intervaloDoMes.inicio, incluirAtrasados: true, fim: fimDaConsulta }),
    listarFaturasPorVencimento({ familiaId, inicio: "0001-01-01", fim: fimDaConsulta, hoje }),
  ]);
  const lancamentos = todosOsLancamentos.filter((lancamento) => lancamento.metaId === null);
  const lancamentosDeMetas = todosOsLancamentos.filter((lancamento) => lancamento.metaId !== null);
  const saldoTotalCentavos = contas.reduce((total, conta) => total + conta.saldoCentavos, 0);

  const saldoReservadoCentavos = contas.filter(c => c.tipo === "reserva").reduce((total, c) => total + c.saldoCentavos, 0);
  const saldoDisponivelCentavos = saldoTotalCentavos - saldoReservadoCentavos;
  const faturasAPagar = faturas.filter(
    (fatura) => fatura.vencimento <= fimDaJanela && ehFaturaAPagar({ abertoCentavos: fatura.abertoCentavos, fechamento: fatura.fechamento, hoje }),
  );
  const faturasVencidas = faturasAPagar.filter((fatura) => fatura.vencimento < hoje);
  const faturasNaJanela = faturasAPagar.filter((fatura) => fatura.vencimento >= hoje);

  const emAberto = lancamentos.filter((lancamento) => !lancamento.quitado);
  const vencidos = emAberto.filter((lancamento) => lancamento.vencimento < hoje);
  const naJanela = emAberto.filter((lancamento) => lancamento.vencimento >= hoje && lancamento.vencimento <= fimDaJanela);

  return {
    hoje,
    saldoTotalCentavos, saldoReservadoCentavos, saldoDisponivelCentavos,
    contas,
    vencidos: {
      quantidade: vencidos.filter((lancamento) => lancamento.tipo === "despesa").length + faturasVencidas.length,
      totalCentavos: somarEmAberto({ lancamentos: vencidos, tipo: "despesa" }) + somarFaturas({ faturas: faturasVencidas }),
    },
    aPagarNosProximosDiasCentavos: somarEmAberto({ lancamentos: naJanela, tipo: "despesa" }) + somarFaturas({ faturas: faturasNaJanela }),
    aReceberNosProximosDiasCentavos: somarEmAberto({ lancamentos: naJanela, tipo: "entrada" }),
    proximosVencimentos: naJanela.slice(0, QUANTIDADE_DE_PROXIMOS_VENCIMENTOS),
    faturasAPagar,
    mes: calcularResumoDoMes({ mes: mesAtual, intervaloDoMes, lancamentos, lancamentosDeMetas, faturas, saldoTotalCentavos: saldoDisponivelCentavos }),
  };
}

function calcularResumoDoMes({
  mes,
  intervaloDoMes,
  lancamentos,
  lancamentosDeMetas,
  faturas,
  saldoTotalCentavos,
}: {
  mes: string;
  intervaloDoMes: { inicio: string; fim: string };
  lancamentos: LancamentoDto[];
  lancamentosDeMetas: LancamentoDto[];
  faturas: FaturaDto[];
  saldoTotalCentavos: number;
}): ResumoDoMesDto {
  const { inicio, fim } = intervaloDoMes;
  const lancamentosDoMes = lancamentos.filter((lancamento) => lancamento.vencimento >= inicio && lancamento.vencimento <= fim);
  const faturasDoMes = faturas.filter((fatura) => fatura.vencimento >= inicio && fatura.vencimento <= fim);
  const entradasDoMes = lancamentosDoMes.filter((lancamento) => lancamento.tipo === "entrada");
  const despesasDoMes = lancamentosDoMes.filter((lancamento) => lancamento.tipo === "despesa");
  const entradasCentavos = somarValores({ lancamentos: entradasDoMes });
  const saidasCentavos =
    despesasDoMes.reduce((s,l) => s + l.valorCentavos - l.noCreditoCentavos, 0) + faturasDoMes.reduce((total, fatura) => total + fatura.totalCentavos - fatura.roladoCentavos, 0);

  const ateOFimDoMes = lancamentos.filter((lancamento) => !lancamento.quitado && lancamento.vencimento <= fim);
  const faturasAteOFimDoMes = faturas.filter((fatura) => fatura.abertoCentavos > 0 && fatura.vencimento <= fim);
  const saldoPrevistoNoFimDoMesCentavos =
    saldoTotalCentavos +
    somarEmAberto({ lancamentos: ateOFimDoMes, tipo: "entrada" }) -
    somarEmAberto({ lancamentos: ateOFimDoMes, tipo: "despesa" }) -
    somarFaturas({ faturas: faturasAteOFimDoMes }) -
    lancamentosDeMetas.reduce((s, l) => s + (l.vencimento <= fim ? l.abertoCentavos : 0), 0);

  const metasDoMes = lancamentosDeMetas.filter((lancamento) => lancamento.vencimento >= inicio && lancamento.vencimento <= fim);
  return {
    mes,
    paraGuardarCentavos: somarValores({ lancamentos: metasDoMes }),
    guardadoCentavos: metasDoMes.reduce((total, lancamento) => total + lancamento.pagoCentavos, 0),
    entradasCentavos,
    recebidoCentavos: entradasDoMes.reduce((total, lancamento) => total + lancamento.pagoCentavos, 0),
    saidasCentavos,
    pagoCentavos:
      despesasDoMes.reduce((total, lancamento) => total + lancamento.pagoCentavos - lancamento.noCreditoCentavos, 0) + faturasDoMes.reduce((total, fatura) => total + fatura.pagoCentavos, 0),
    resultadoCentavos: entradasCentavos - saidasCentavos,
    saldoPrevistoNoFimDoMesCentavos,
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
