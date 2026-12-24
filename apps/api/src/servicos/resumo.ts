import { obterHojeNoFuso, somarDias } from "../dominio/datas.ts";
import { PAPEIS_QUE_ESCREVEM, PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { obterBanco } from "../firebase.ts";
import { ehFaturaAPagar } from "../dominio/cartoes.ts";
import { listarFaturasPorVencimento, type FaturaDto } from "./cartoes.ts";
import { listarContasDaFamilia, type ContaDto } from "./contas.ts";
import { completarMesesDosFixos } from "./fixos.ts";
import { listarLancamentosPorVencimento, type LancamentoDto } from "./lancamentos.ts";
import { exigirPapel } from "./permissoes.ts";

export type ResumoDto = {
  hoje: string;
  saldoTotalCentavos: number;
  contas: ContaDto[];
  vencidos: { quantidade: number; totalCentavos: number };
  aPagarNosProximosDiasCentavos: number;
  aReceberNosProximosDiasCentavos: number;
  proximosVencimentos: LancamentoDto[];
  faturasAPagar: FaturaDto[];
};

const DIAS_DA_JANELA_DE_VENCIMENTOS = 7;
const DIAS_PARA_TRAS_DOS_VENCIDOS = 365;
const QUANTIDADE_DE_PROXIMOS_VENCIMENTOS = 8;

export async function obterResumo({ familiaId, uid }: { familiaId: string; uid: string }): Promise<ResumoDto> {
  const papel = await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });

  const familia = await obterBanco().doc(`familias/${familiaId}`).get();
  const hoje = obterHojeNoFuso({ fuso: familia.data()?.fuso });
  const fimDaJanela = somarDias({ data: hoje, dias: DIAS_DA_JANELA_DE_VENCIMENTOS });
  if (PAPEIS_QUE_ESCREVEM.includes(papel)) await completarMesesDosFixos({ familiaId, uid, hoje });

  const inicioDosVencidos = somarDias({ data: hoje, dias: -DIAS_PARA_TRAS_DOS_VENCIDOS });
  const [contas, lancamentos, faturas] = await Promise.all([
    listarContasDaFamilia({ familiaId }),
    listarLancamentosPorVencimento({ familiaId, inicio: inicioDosVencidos, fim: fimDaJanela }),
    listarFaturasPorVencimento({ familiaId, inicio: inicioDosVencidos, fim: fimDaJanela, hoje }),
  ]);
  const faturasAPagar = faturas.filter((fatura) => ehFaturaAPagar({ abertoCentavos: fatura.abertoCentavos, fechamento: fatura.fechamento, hoje }));
  const faturasVencidas = faturasAPagar.filter((fatura) => fatura.vencimento < hoje);
  const faturasNaJanela = faturasAPagar.filter((fatura) => fatura.vencimento >= hoje);

  const emAberto = lancamentos.filter((lancamento) => !lancamento.quitado);
  const vencidos = emAberto.filter((lancamento) => lancamento.vencimento < hoje);
  const naJanela = emAberto.filter((lancamento) => lancamento.vencimento >= hoje);

  return {
    hoje,
    saldoTotalCentavos: contas.reduce((total, conta) => total + conta.saldoCentavos, 0),
    contas,
    vencidos: {
      quantidade: vencidos.filter((lancamento) => lancamento.tipo === "despesa").length + faturasVencidas.length,
      totalCentavos: somarEmAberto({ lancamentos: vencidos, tipo: "despesa" }) + somarFaturas({ faturas: faturasVencidas }),
    },
    aPagarNosProximosDiasCentavos: somarEmAberto({ lancamentos: naJanela, tipo: "despesa" }) + somarFaturas({ faturas: faturasNaJanela }),
    aReceberNosProximosDiasCentavos: somarEmAberto({ lancamentos: naJanela, tipo: "entrada" }),
    proximosVencimentos: naJanela.slice(0, QUANTIDADE_DE_PROXIMOS_VENCIMENTOS),
    faturasAPagar,
  };
}

function somarEmAberto({ lancamentos, tipo }: { lancamentos: LancamentoDto[]; tipo: LancamentoDto["tipo"] }): number {
  return lancamentos.filter((lancamento) => lancamento.tipo === tipo).reduce((total, lancamento) => total + lancamento.abertoCentavos, 0);
}

function somarFaturas({ faturas }: { faturas: FaturaDto[] }): number {
  return faturas.reduce((total, fatura) => total + fatura.abertoCentavos, 0);
}
