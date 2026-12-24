import { MOTIVOS_DO_PLANO_DA_META, type MotivoDoPlanoDaMeta } from "./tipos.ts";

export type SugestaoDoMes = {
  sugestaoCentavos: number;
  baseCentavos: number;
  motivo: MotivoDoPlanoDaMeta;
};

const MESES_MINIMOS_DE_HISTORICO = 3;
const FATOR_MINIMO = 0.5;
const FATOR_MAXIMO = 1.5;
const TOLERANCIA_DO_MES_NORMAL = 0.1;

/** A base é o que falta dividido pelos meses que faltam; a folga do mês contra a média dos anteriores ajusta entre 50% e 150%. */
export function calcularSugestaoDoMes({
  faltaCentavos,
  mesesRestantes,
  folgaDoMesCentavos,
  folgasAnterioresCentavos,
}: {
  faltaCentavos: number;
  mesesRestantes: number;
  folgaDoMesCentavos: number;
  folgasAnterioresCentavos: number[];
}): SugestaoDoMes {
  if (faltaCentavos <= 0) return { sugestaoCentavos: 0, baseCentavos: 0, motivo: MOTIVOS_DO_PLANO_DA_META.concluida };
  if (mesesRestantes <= 1) return { sugestaoCentavos: faltaCentavos, baseCentavos: faltaCentavos, motivo: MOTIVOS_DO_PLANO_DA_META.ultimoMes };
  const baseCentavos = Math.ceil(faltaCentavos / mesesRestantes);
  if (folgasAnterioresCentavos.length < MESES_MINIMOS_DE_HISTORICO) {
    return { sugestaoCentavos: baseCentavos, baseCentavos, motivo: MOTIVOS_DO_PLANO_DA_META.semHistorico };
  }
  const mediaCentavos = folgasAnterioresCentavos.reduce((total, folga) => total + folga, 0) / folgasAnterioresCentavos.length;
  if (mediaCentavos <= 0) return { sugestaoCentavos: baseCentavos, baseCentavos, motivo: MOTIVOS_DO_PLANO_DA_META.semFolgaNaMedia };
  const fator = Math.min(FATOR_MAXIMO, Math.max(FATOR_MINIMO, folgaDoMesCentavos / mediaCentavos));
  const sugestaoCentavos = Math.min(faltaCentavos, Math.max(1, Math.round(baseCentavos * fator)));
  const motivo =
    fator < 1 - TOLERANCIA_DO_MES_NORMAL
      ? MOTIVOS_DO_PLANO_DA_META.mesApertado
      : fator > 1 + TOLERANCIA_DO_MES_NORMAL
        ? MOTIVOS_DO_PLANO_DA_META.mesFolgado
        : MOTIVOS_DO_PLANO_DA_META.mesNormal;
  return { sugestaoCentavos, baseCentavos, motivo };
}

export function contarMesesEntre({ primeiro, ultimo }: { primeiro: string; ultimo: string }): number {
  const [anoInicial, mesInicial] = primeiro.split("-").map(Number) as [number, number];
  const [anoFinal, mesFinal] = ultimo.split("-").map(Number) as [number, number];
  return (anoFinal - anoInicial) * 12 + (mesFinal - mesInicial) + 1;
}
