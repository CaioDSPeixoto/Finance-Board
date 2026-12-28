import { atualizarDocumento, gravarDocumento } from "../cifra/cifraNoFirestore.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import type { DocumentData, DocumentReference, DocumentSnapshot, Transaction } from "firebase-admin/firestore";

export function consultarFaturaAte(f: DocumentData): string {
  if (!f.vencimento || !Number.isSafeInteger(f.totalCentavos)) throw new Error("Fatura incompleta.");
  const aberto = f.totalCentavos - (f.pagoCentavos ?? 0) - (f.roladoCentavos ?? 0);
  return aberto > 0 ? "9999-12-31" : f.vencimento;
}

type SomaPendente = { documento: DocumentSnapshot; deltas: Record<string, number>; dadosSeNaoExistir: DocumentData | null };

export type SomasNaTransacao = {
  consultar: (ref: DocumentReference) => DocumentData | undefined;
  somar: (soma: { referencia: DocumentReference; deltas: Record<string, number>; dadosSeNaoExistir?: DocumentData }) => void;
  gravar: () => void;
};

/**
 * Substitui o incremento do Firestore, que não funciona em campo cifrado: lê os documentos agora e grava os totais no fim.
 * Precisa ser chamado depois das outras leituras e antes de qualquer escrita da transação.
 */
export async function lerParaSomar({ transacao, referencias }: { transacao: Transaction; referencias: DocumentReference[] }): Promise<SomasNaTransacao> {
  const unicas = [...new Map(referencias.map((referencia) => [referencia.path, referencia])).values()];
  const documentos = new Map((await Promise.all(unicas.map((referencia) => transacao.get(referencia)))).map((documento) => [documento.ref.path, documento]));
  const pendentes = new Map<string, SomaPendente>();
  return {
    consultar: ref => {
      const doc = documentos.get(ref.path);
      return doc?.exists ? lerDocumento(doc) : undefined;
    },
    somar: ({ referencia, deltas, dadosSeNaoExistir }) => {
      const documento = documentos.get(referencia.path);
      if (!documento) throw new Error(`Documento não lido antes de somar: ${referencia.path}`);
      const pendente = pendentes.get(referencia.path) ?? { documento, deltas: {}, dadosSeNaoExistir: null };
      for (const [campo, delta] of Object.entries(deltas)) pendente.deltas[campo] = (pendente.deltas[campo] ?? 0) + delta;
      pendente.dadosSeNaoExistir ??= dadosSeNaoExistir ?? null;
      pendentes.set(referencia.path, pendente);
    },
    gravar: () => {
      for (const { documento, deltas, dadosSeNaoExistir } of pendentes.values()) {
        const atuais = lerDocumento(documento) ?? {};
        const totais = Object.fromEntries(Object.entries(deltas).map(([campo, delta]) => [campo, ((atuais[campo] as number | undefined) ?? 0) + delta]));
        if (Object.values(totais).some(total => !Number.isSafeInteger(total))) throw new Error("Soma monetária inválida.");
        // Uma fatura em aberto permanece consultável mesmo após a virada do mês.
        const campos: DocumentData = { ...totais };
        if (documento.ref.parent.id === "faturas") {
          const final = { ...dadosSeNaoExistir, ...atuais, ...totais };
          campos.consultarAte = consultarFaturaAte(final);
        }
        if (documento.exists) atualizarDocumento(transacao, documento.ref, campos);
        else if (dadosSeNaoExistir) gravarDocumento(transacao, documento.ref, { ...dadosSeNaoExistir, ...campos });
        else throw new Error(`Documento não encontrado para somar: ${documento.ref.path}`);
      }
      pendentes.clear();
    },
  };
}
