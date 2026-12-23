const LIMITE_DE_DIGITOS = 11;
const VALOR_MAXIMO_EM_CENTAVOS = 10_000_000_000;

export function formatarCentavos(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatarCentavosSemSimbolo(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function converterDigitosEmCentavos(texto: string): number {
  const digitos = texto.replace(/\D/g, "").slice(0, LIMITE_DE_DIGITOS);
  return digitos === "" ? 0 : Math.min(Number(digitos), VALOR_MAXIMO_EM_CENTAVOS);
}
