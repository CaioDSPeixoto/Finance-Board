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
  transacao.set(referencia, { entidade, entidadeId, acao, antes, depois, por: uid, em: FieldValue.serverTimestamp() });
}
