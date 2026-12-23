import { FieldValue, type Transaction } from "firebase-admin/firestore";
import { obterBanco } from "../firebase.ts";

export async function executarEmTransacao<TResultado>({
  familiaId,
  uid,
  chaveDeIdempotencia,
  acao,
}: {
  familiaId: string;
  uid: string;
  chaveDeIdempotencia: string | undefined;
  acao: (transacao: Transaction) => Promise<TResultado>;
}): Promise<TResultado> {
  const banco = obterBanco();
  const idempotenciaRef = chaveDeIdempotencia
    ? banco.doc(`familias/${familiaId}/idempotencia/${uid}_${chaveDeIdempotencia}`)
    : null;

  return banco.runTransaction(async (transacao) => {
    if (idempotenciaRef) {
      const existente = await transacao.get(idempotenciaRef);
      if (existente.exists) return existente.data()?.resultado as TResultado;
    }

    const resultado = await acao(transacao);

    transacao.update(banco.doc(`familias/${familiaId}`), { versao: FieldValue.increment(1) });
    if (idempotenciaRef) {
      transacao.set(idempotenciaRef, { resultado, criadoEm: FieldValue.serverTimestamp() });
    }
    return resultado;
  });
}
