import { avisarEvento } from "./push.ts";
import { identificarPedido, recuperarResultado } from "../repositorios/idempotencia.ts";
import { versoesDosMembros } from "../cifra/chavesDaRequisicao.ts";
import { atualizarDocumento, gravarDocumento } from "../cifra/cifraNoFirestore.ts";
import { ErroDeNegocio } from "../erros.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { FieldValue, type Transaction } from "firebase-admin/firestore";
import { obterBanco } from "../firebase.ts";

export type Lote = {id:string;nome:string};
type LinhaDoLote = Lote & {ids:string[];pagamento?:string;conciliado:boolean;valor:number};

export async function executarEmTransacao<TResultado>({
  familiaId,
  uid,
  chaveDeIdempotencia,
  acao, pedido, lote,
}: {
  familiaId: string;
  uid: string;
  chaveDeIdempotencia: string | undefined;
  lote?: LinhaDoLote;
  pedido?: Record<string, unknown>;
  acao: (transacao: Transaction) => Promise<TResultado>;
}): Promise<TResultado> {
  const assinatura = identificarPedido(chaveDeIdempotencia, lote ? {...pedido,lote:lote.id} : pedido);
  const banco = obterBanco();
  const idempotenciaRef = chaveDeIdempotencia
    ? banco.doc(`familias/${familiaId}/idempotencia/${uid}_${chaveDeIdempotencia}`)
    : null;

  const gravado = await banco.runTransaction(async (transacao) => {
    const membro = banco.doc("familias/" + familiaId + "/membros/" + uid);
    const versao = versoesDosMembros().get(membro.path);
    if (!versao || (await transacao.get(membro)).updateTime?.valueOf() !== versao) {
      throw new ErroDeNegocio({ codigo: "acesso_alterado", status: 403, mensagem: "O acesso à família mudou. Atualize a página." });
    }
    if (idempotenciaRef) {
      const existente = await transacao.get(idempotenciaRef);
      if (existente.exists) {
        const salvo = lerDocumento(existente);
        return {resultado:recuperarResultado<TResultado>(salvo, assinatura), novo:false};
      }
    }

    const ref = lote ? banco.doc("familias/"+familiaId+"/importacoes/"+lote.id) : null;
    const anterior = ref ? lerDocumento(await transacao.get(ref)) : undefined;
    const tipo = lote?.pagamento ? "conta" : "cartao";
    const linhas = anterior?.resultado ?? [];
    if (lote && (!idempotenciaRef || (anterior && (anterior.desfeitaEm || anterior.por!==uid ||
      anterior.nome!==lote.nome || anterior.tipo!==tipo)) || linhas.length>=100 ||
      linhas.reduce((s:number,l:{ids:string[]})=>s+l.ids.length,lote.ids.length)>180))
      throw new ErroDeNegocio({codigo:"lote_invalido",status:409,mensagem:"Confira o lote. Limite de 100 movimentos ou 180 parcelas por confirmação."});
    const resultado = await acao(transacao);
    if(lote && ref) {
      const entrada={ids:lote.ids,chave:chaveDeIdempotencia,conciliado:lote.conciliado,
        ...(lote.pagamento?{pagamento:lote.pagamento}:{})};
      gravarDocumento(transacao,ref,{nome:lote.nome,por:uid,tipo,criadoEm:anterior?.criadoEm??FieldValue.serverTimestamp(),
        totalCentavos:(anterior?.totalCentavos??0)+lote.valor,resultado:[...linhas,entrada]});
    }

    atualizarDocumento(transacao, banco.doc(`familias/${familiaId}`), { versao: FieldValue.increment(1) });
    if (idempotenciaRef) {
      gravarDocumento(transacao, idempotenciaRef, { assinatura, resultado, criadoEm: FieldValue.serverTimestamp() });
    }
    return {resultado,novo:true};
  });
  if (gravado.novo && !lote && ["compra","lancamento","pagamento","fatura"].includes(String(pedido?.operacao))) {
    await avisarEvento({tipo:"movimentos",familiaId,autor:uid}).catch(()=>console.warn("Falha no aviso de movimento"));
  }
  return gravado.resultado;
}
