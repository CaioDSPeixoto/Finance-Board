import { obterTextos } from "../textos";
export function obterHojeNoFuso({ fuso }: { fuso: string }): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function somarDias({ data, dias }: { data: string; dias: number }): string {
  const [ano, mes, dia] = separarData({ data });
  return formatarData(new Date(ano, mes - 1, dia + dias));
}

export function obterMesDaData({ data }: { data: string }): string {
  return data.slice(0, 7);
}

export function deslocarMes({ mes, deslocamento }: { mes: string; deslocamento: number }): string {
  const [ano, numeroDoMes] = mes.split("-").map(Number) as [number, number];
  const resultado = new Date(ano, numeroDoMes - 1 + deslocamento, 1);
  return `${resultado.getFullYear()}-${String(resultado.getMonth() + 1).padStart(2, "0")}`;
}

export function formatarDataCurta({ data }: { data: string }): string {
  const [, mes, dia] = data.split("-");
  return `${dia}/${mes}`;
}

export function formatarNomeDoMes({ mes }: { mes: string }): string {
  const [ano, numeroDoMes] = mes.split("-").map(Number) as [number, number];
  return new Date(ano, numeroDoMes - 1, 1).toLocaleDateString(obterTextos().formato.localidade, { month: "long", year: "numeric" });
}
export function formatarDataEHora({ instante }: { instante: string }): string {
  return new Date(instante).toLocaleString(obterTextos().formato.localidade, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function formatarData(data: Date): string {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}

function separarData({ data }: { data: string }): [number, number, number] {
  const [ano, mes, dia] = data.split("-").map(Number) as [number, number, number];
  return [ano, mes, dia];
}
