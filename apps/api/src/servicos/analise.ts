import { obterHojeNoFuso } from "../dominio/datas.ts";
import { obterBanco } from "../firebase.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { somarMeses } from "../dominio/datas.ts";
import { PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { exigirPapel } from "./permissoes.ts";
import { resumirPeriodos } from "./indicadores.ts";

export async function analisar(familiaId: string, uid: string, consulta: { mes: string; anual: string }) {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const raiz = obterBanco().collection("familias").doc(familiaId);
  const anual = consulta.anual === "sim";
  const mes = anual ? consulta.mes.slice(0, 4) + "-01" : consulta.mes;
  const inicio = somarMeses({ mes, meses: anual ? 0 : -2 }) + "-01";
  const fim = somarMeses({ mes, meses: anual ? 12 : 1 }) + "-01";
  async function intervalo(nome: string, campo: string) {
    const lote = await raiz.collection(nome).where(campo, ">=", inicio).where(campo, "<", fim).get();
    return lote.docs.map(d => lerDocumento(d));
  }
  const [lancamentos, faturas, pagamentos, ajustes, limites, familia] = await Promise.all([
    intervalo("lancamentos", "vencimento"), intervalo("faturas", "vencimento"),
    intervalo("pagamentos", "data"), intervalo("ajustes", "data"),
    intervalo("orcamentos","mesReferencia"), raiz.get(),
  ]);
  const { mensal } = resumirPeriodos({ lancamentos, faturas, pagamentos, ajustes });
  const hoje = obterHojeNoFuso({ fuso: familia.get("fuso") });
  const parciais = resumirPeriodos({
    lancamentos: lancamentos.filter(l=>l.vencimento <= hoje), faturas: [], pagamentos: [], ajustes: [],
  });
  const ateHoje = parciais.mensal[hoje.slice(0,7)]?.porCategoriaCentavos ?? {};
  const orcamentos = limites.map(l=>({mes: String(l.mes), categoriaId: String(l.categoriaId), valorCentavos: Number(l.valorCentavos)}));
  return { mensal, ateHoje, orcamentos };
}
