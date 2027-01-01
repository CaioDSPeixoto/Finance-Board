import { consultas } from "../repositorios/index.ts";
import { obterHojeNoFuso, somarMeses } from "../dominio/datas.ts";
import { PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { exigirPapel } from "./permissoes.ts";
import { resumirPeriodos } from "./indicadores.ts";

export async function analisar(familiaId: string, uid: string, consulta: { mes: string; anual: string }) {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const anual = consulta.anual === "sim";
  const mes = anual ? consulta.mes.slice(0, 4) + "-01" : consulta.mes;
  const inicio = somarMeses({ mes, meses: anual ? 0 : -2 }) + "-01";
  const fim = somarMeses({ mes, meses: anual ? 12 : 1 }) + "-01";
  const { lancamentos, faturas, pagamentos, ajustes, limites, fuso } = await consultas.analisar(familiaId, inicio, fim);
  const { mensal } = resumirPeriodos({ lancamentos, faturas, pagamentos, ajustes });
  const hoje = obterHojeNoFuso({ fuso });
  const parciais = resumirPeriodos({
    lancamentos: lancamentos.filter(l=>l.vencimento <= hoje), faturas: [], pagamentos: [], ajustes: [],
  });
  const ateHoje = parciais.mensal[hoje.slice(0,7)]?.porCategoriaCentavos ?? {};
  const orcamentos = limites.map(l=>({mes: String(l.mes), categoriaId: String(l.categoriaId), valorCentavos: Number(l.valorCentavos)}));
  const vencidas = [
    ...lancamentos.filter(l=>!l.excluidoEm && !l.metaId && !l.cartaoId && l.tipo==="despesa" && l.valorCentavos>(l.noCreditoCentavos??0)),
    ...faturas.filter(f=>f.totalCentavos>(f.roladoCentavos??0)),
  ].filter(l=>l.vencimento<hoje && typeof l.pagoCentavos==="number");
  const regularidade = {
    vencidas: vencidas.length,
    pendentes: vencidas.filter(l=>l.pagoCentavos! < ("totalCentavos" in l ? l.totalCentavos-(l.roladoCentavos??0) : l.valorCentavos)).length,
  };
  return { mensal, ateHoje, orcamentos, regularidade };
}
