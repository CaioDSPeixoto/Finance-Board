import { montarDataNoMes, obterMesDaData, somarMeses } from "./datas.ts";
import { SITUACOES_DA_FATURA, type SituacaoDaFatura } from "./tipos.ts";

export type CicloDaFatura = { mes: string; fechamento: string; vencimento: string };

export function calcularCicloDoMes({ mes, diaDeFechamento, diaDeVencimento }: { mes: string; diaDeFechamento: number; diaDeVencimento: number }): CicloDaFatura {
  const mesDoVencimento = diaDeVencimento > diaDeFechamento ? mes : somarMeses({ mes, meses: 1 });
  return {
    mes,
    fechamento: montarDataNoMes({ mes, dia: diaDeFechamento }),
    vencimento: montarDataNoMes({ mes: mesDoVencimento, dia: diaDeVencimento }),
  };
}

export function calcularCicloDaCompra({ data, diaDeFechamento, diaDeVencimento }: { data: string; diaDeFechamento: number; diaDeVencimento: number }): CicloDaFatura {
  const mesDaCompra = obterMesDaData({ data });
  const fechamentoDoMes = montarDataNoMes({ mes: mesDaCompra, dia: diaDeFechamento });
  const mes = data <= fechamentoDoMes ? mesDaCompra : somarMeses({ mes: mesDaCompra, meses: 1 });
  return calcularCicloDoMes({ mes, diaDeFechamento, diaDeVencimento });
}

export function dividirEmParcelas({ totalCentavos, parcelas }: { totalCentavos: number; parcelas: number }): number[] {
  const base = Math.floor(totalCentavos / parcelas);
  const resto = totalCentavos - base * parcelas;
  return Array.from({ length: parcelas }, (_, indice) => base + (indice < resto ? 1 : 0));
}

export function calcularAbertoDaFatura({
  totalCentavos,
  pagoCentavos,
  roladoCentavos,
}: {
  totalCentavos: number;
  pagoCentavos: number;
  roladoCentavos: number;
}): number {
  return totalCentavos - pagoCentavos - roladoCentavos;
}

export function calcularSituacaoDaFatura({
  totalCentavos,
  abertoCentavos,
  roladoCentavos,
  fechamento,
  vencimento,
  hoje,
}: {
  totalCentavos: number;
  abertoCentavos: number;
  roladoCentavos: number;
  fechamento: string;
  vencimento: string;
  hoje: string;
}): SituacaoDaFatura {
  if (hoje <= fechamento && (abertoCentavos > 0 || totalCentavos <= 0)) return SITUACOES_DA_FATURA.aberta;
  if (abertoCentavos <= 0) return roladoCentavos > 0 ? SITUACOES_DA_FATURA.parcial : SITUACOES_DA_FATURA.paga;
  if (hoje <= vencimento) return SITUACOES_DA_FATURA.fechada;
  return SITUACOES_DA_FATURA.vencida;
}

export function ehFaturaAPagar({ abertoCentavos, fechamento, hoje }: { abertoCentavos: number; fechamento: string; hoje: string }): boolean {
  return abertoCentavos > 0 && fechamento < hoje;
}

export function montarIdDaFatura({ cartaoId, mes }: { cartaoId: string; mes: string }): string {
  return `${cartaoId}_${mes}`;
}
