import { consultas } from "../repositorios/index.ts";
import type { Registro } from "../repositorios/financeiro.ts";
import { montarDataNoMes, somarMeses } from "../dominio/datas.ts";
import { calcularCicloDaCompra } from "../dominio/cartoes.ts";

export async function lerAssinaturas(familiaId: string) {
  return consultas.assinaturas(familiaId);
}

export function projetarAssinaturas(mes: string, recorrencias: Registro[], inicio="",horizonte=12) {
  const periodo = (meses: number) => somarMeses({ mes, meses });
  const assinaturas = recorrencias.filter(a => a.ativa).map(a => ({
    anteriorCentavos:a.alteracaoEm?.startsWith(mes)?a.anteriorCentavos as number:undefined,
    pausada: a.pausada === true, id: a.id as string, cartaoId: a.cartaoId as string, titulo: a.titulo as string,
    proxima: a.proxima as string, valorCentavos: Number(a.valorCentavos), categoriaId: a.categoriaId as string,
    dia: Number(a.inicio.slice(8)), diaDeFechamento: Number(a.diaDeFechamento), diaDeVencimento: Number(a.diaDeVencimento),
  }));
  const previsoes = assinaturas.flatMap(a => {
    if (a.pausada) return [];
    const primeiro = a.proxima.slice(0,7);
    const datas = [];
    for (let i = -2; i < horizonte; i++) {
      const competencia = periodo(i);
      if (competencia < primeiro) continue;
      const data = montarDataNoMes({ mes: competencia, dia: a.dia });
      const { vencimento, mes: fechamento } = calcularCicloDaCompra({ ...a, data });
      if (vencimento>=inicio && vencimento.slice(0,7) >= mes && vencimento.slice(0,7) <= periodo(horizonte-1))
        datas.push({ fechamento, assinaturaId: a.id, cartaoId: a.cartaoId, data, vencimento, valorCentavos: a.valorCentavos });
    }
    return datas;
  });
  const previsto = (m: string) => previsoes.reduce((s, a) => s + (a.vencimento.startsWith(m) ? a.valorCentavos : 0), 0);
  return { assinaturas, previsoes, previsto };
}
