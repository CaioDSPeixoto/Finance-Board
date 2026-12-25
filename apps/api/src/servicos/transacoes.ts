import { versoesDosMembros } from "../cifra/chavesDaRequisicao.ts";
import { atualizarDocumento, gravarDocumento } from "../cifra/cifraNoFirestore.ts";
import { ErroDeNegocio } from "../erros.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { FieldValue, type Transaction } from "firebase-admin/firestore";
import { obterBanco } from "../firebase.ts";

export async function executarEmTransacao<TResultado>({
  familiaId,
  uid,
  chaveDeIdempotencia,
  acao, pedido,
}: {
  familiaId: string;
  uid: string;
  chaveDeIdempotencia: string | undefined;
  pedido?: Record<string, unknown>;
  acao: (transacao: Transaction) => Promise<TResultado>;
}): Promise<TResultado> {
  if (chaveDeIdempotencia && !pedido) throw new Error("Operação sem identificação.");
  const assinatura = JSON.stringify(pedido, (_, valor) =>
    valor && typeof valor === "object" && !Array.isArray(valor)
      ? Object.fromEntries(Object.entries(valor).sort(([a], [b]) => a.localeCompare(b))) : valor);
  const banco = obterBanco();
  const idempotenciaRef = chaveDeIdempotencia
    ? banco.doc(`familias/${familiaId}/idempotencia/${uid}_${chaveDeIdempotencia}`)
    : null;

  return banco.runTransaction(async (transacao) => {
    const membro = banco.doc("familias/" + familiaId + "/membros/" + uid);
    const versao = versoesDosMembros().get(membro.path);
    if (!versao || (await transacao.get(membro)).updateTime?.valueOf() !== versao) {
      throw new ErroDeNegocio({ codigo: "acesso_alterado", status: 403, mensagem: "O acesso à família mudou. Atualize a página." });
    }
    if (idempotenciaRef) {
      const existente = await transacao.get(idempotenciaRef);
      if (existente.exists) {
        const salvo = lerDocumento(existente);
        if (!salvo || salvo.assinatura !== assinatura) throw new ErroDeNegocio({
          codigo: "idempotencia_conflitante", status: 409,
          mensagem: "Esta operação já foi registrada. Confira os dados antes de tentar novamente.",
        });
        return salvo.resultado as TResultado;
      }
    }

    const resultado = await acao(transacao);

    atualizarDocumento(transacao, banco.doc(`familias/${familiaId}`), { versao: FieldValue.increment(1) });
    if (idempotenciaRef) {
      gravarDocumento(transacao, idempotenciaRef, { assinatura, resultado, criadoEm: FieldValue.serverTimestamp() });
    }
    return resultado;
  });
}
