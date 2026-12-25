import { obterTextos } from "../textos";
const LIMITE_DE_DIGITOS = 11;
const VALOR_MAXIMO_EM_CENTAVOS = 10_000_000_000;

export function formatarCentavos(centavos: number): string {
  if (!Number.isSafeInteger(centavos)) return "—";
  const { localidade, moeda } = obterTextos().formato;
  return (centavos / 100).toLocaleString(localidade, { style: "currency", currency: moeda });
}

export function obterSimboloDaMoeda(): string {
  const { localidade, moeda } = obterTextos().formato;
  const partes = new Intl.NumberFormat(localidade, { style: "currency", currency: moeda }).formatToParts(0);
  return partes.find((parte) => parte.type === "currency")?.value ?? moeda;
}

export function formatarCentavosSemSimbolo(centavos: number): string {
  return (centavos / 100).toLocaleString(obterTextos().formato.localidade, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function converterDigitosEmCentavos(texto: string): number {
  const digitos = texto.replace(/\D/g, "").slice(0, LIMITE_DE_DIGITOS);
  return digitos === "" ? 0 : Math.min(Number(digitos), VALOR_MAXIMO_EM_CENTAVOS);
}
