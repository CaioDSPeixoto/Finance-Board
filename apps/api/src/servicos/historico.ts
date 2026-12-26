import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { exigirPapel } from "./permissoes.ts";
import { PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { gravarDocumento } from "../cifra/cifraNoFirestore.ts";
import { FieldValue, type Transaction } from "firebase-admin/firestore";
import { obterBanco } from "../firebase.ts";

export function registrarHistorico({
  transacao,
  familiaId,
  uid,
  entidade,
  entidadeId,
  acao,
  antes,
  depois,
}: {
  transacao: Transaction;
  familiaId: string;
  uid: string;
  entidade: string;
  entidadeId: string;
  acao: string;
  antes: Record<string, unknown> | null;
  depois: Record<string, unknown> | null;
}): void {
  const referencia = obterBanco().collection(`familias/${familiaId}/historico`).doc();
  gravarDocumento(transacao, referencia, { entidade, entidadeId, acao, antes, depois, por: uid, em: FieldValue.serverTimestamp() });
}

export async function historicoRecente(familiaId: string, uid: string, cursor?: string) {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const colecao = obterBanco().collection("familias/" + familiaId + "/historico");
  const consulta = colecao.orderBy("em","desc").limit(25);
  const ultimo = cursor ? await colecao.doc(cursor).get() : null;
  if (ultimo && !ultimo.exists) return [];
  const registros = await (ultimo ? consulta.startAfter(ultimo) : consulta).get();
  function resumo(info: Record<string, unknown> | null) {
    if (!info) return null;
    const campos = ["proxima","pausada","data","compraId","titulo","nome","valorCentavos","pagoCentavos","vencimento","papel","contaId","categoriaId","permissoes","recebeNotificacoes","observacao","saldoCentavos","limiteCentavos","jurosCentavos","creditoCentavos","origemId","destinoId","motivo","totalCentavos","diferencaCentavos","mes","cartaoId","alerta","quitado"];
    const dados = Object.entries(info).filter(([campo]) => campos.includes(campo));
    return dados.length ? JSON.stringify(Object.fromEntries(dados)) : null;
  }
  return registros.docs.map(doc => {
    const d = lerDocumento(doc);
    const info = d.depois ?? d.antes ?? {};
    return { id: doc.id, autor: d.por as string, entidadeId: d.entidadeId as string,
      contas: [...new Set([d.antes, d.depois].flatMap(x => [x?.contaId,x?.origemId,x?.destinoId,x?.contaDestinoId,d.entidade === "conta" ? d.entidadeId : null]).filter(Boolean))] as string[],
      antes: resumo(d.antes), depois: resumo(d.depois), em: d.em.toDate().toISOString() as string, porMim: d.por === uid,
      entidade: String(d.entidade), acao: String(d.acao),
      descricao: (info.titulo ?? info.nome ?? info.vencimento ?? null) as string | null,
      valorCentavos: (info.valorDoPagamento ?? info.valorCentavos ?? info.saldoInicialCentavos ?? null) as number | null };
  });
}
