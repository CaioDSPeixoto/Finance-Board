import type { DocumentData } from "firebase-admin/firestore";
import { montarDataNoMes, somarMeses } from "../dominio/datas.ts";
import { calcularCicloDaCompra } from "../dominio/cartoes.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { obterBanco } from "../firebase.ts";

export async function lerAssinaturas(familiaId: string) {
  const docs = await obterBanco().collection("familias/" + familiaId + "/assinaturas").where("ativa","==",true).get();
  return docs.docs.map(d => ({ ...lerDocumento(d), id: d.id }));
}

export function projetarAssinaturas(mes: string, recorrencias: DocumentData[]) {
  const periodo = (meses: number) => somarMeses({ mes, meses });
  const assinaturas = recorrencias.filter(a => a.ativa).map(a => ({
    pausada: a.pausada === true, id: a.id as string, cartaoId: a.cartaoId as string, titulo: a.titulo as string,
    proxima: a.proxima as string, valorCentavos: Number(a.valorCentavos), categoriaId: a.categoriaId as string,
    dia: Number(a.inicio.slice(8)), diaDeFechamento: Number(a.diaDeFechamento), diaDeVencimento: Number(a.diaDeVencimento),
  }));
  const previsoes = assinaturas.flatMap(a => {
    if (a.pausada) return [];
    const primeiro = a.proxima.slice(0,7);
    const datas = [];
    for (let i = -2; i < 12; i++) {
      const competencia = periodo(i);
      if (competencia < primeiro) continue;
      const data = montarDataNoMes({ mes: competencia, dia: a.dia });
      const { vencimento, mes: fechamento } = calcularCicloDaCompra({ ...a, data });
      if (vencimento.slice(0,7) >= mes && vencimento.slice(0,7) <= periodo(11))
        datas.push({ fechamento, assinaturaId: a.id, cartaoId: a.cartaoId, data, vencimento, valorCentavos: a.valorCentavos });
    }
    return datas;
  });
  const previsto = (m: string) => previsoes.reduce((s, a) => s + (a.vencimento.startsWith(m) ? a.valorCentavos : 0), 0);
  return { assinaturas, previsoes, previsto };
}
