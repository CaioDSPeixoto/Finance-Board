const PADRAO_DE_DATA = /^\d{4}-\d{2}-\d{2}$/;
const PADRAO_DE_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

export function ehDataValida({ data }: { data: string }): boolean {
  if (!PADRAO_DE_DATA.test(data)) return false;
  const [ano, mes, dia] = separarData({ data });
  const construida = new Date(Date.UTC(ano, mes - 1, dia));
  return construida.getUTCFullYear() === ano && construida.getUTCMonth() === mes - 1 && construida.getUTCDate() === dia;
}

export function ehMesValido({ mes }: { mes: string }): boolean {
  return PADRAO_DE_MES.test(mes);
}

export function ehFusoValido({ fuso }: { fuso: string }): boolean {
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: fuso });
    return true;
  } catch {
    return false;
  }
}

export function obterHojeNoFuso({ fuso }: { fuso: string }): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function obterIntervaloDoMes({ mes }: { mes: string }): { inicio: string; fim: string } {
  const [ano, numeroDoMes] = mes.split("-").map(Number) as [number, number];
  const ultimoDia = new Date(Date.UTC(ano, numeroDoMes, 0)).getUTCDate();
  return { inicio: `${mes}-01`, fim: `${mes}-${String(ultimoDia).padStart(2, "0")}` };
}

export function somarDias({ data, dias }: { data: string; dias: number }): string {
  const [ano, mes, dia] = separarData({ data });
  const resultado = new Date(Date.UTC(ano, mes - 1, dia + dias));
  const mesFormatado = String(resultado.getUTCMonth() + 1).padStart(2, "0");
  const diaFormatado = String(resultado.getUTCDate()).padStart(2, "0");
  return `${resultado.getUTCFullYear()}-${mesFormatado}-${diaFormatado}`;
}

function separarData({ data }: { data: string }): [number, number, number] {
  const [ano, mes, dia] = data.split("-").map(Number) as [number, number, number];
  return [ano, mes, dia];
}
