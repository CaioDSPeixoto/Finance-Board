import { z } from "@hono/zod-openapi";
import { FieldValue } from "firebase-admin/firestore";
import { obterBanco } from "../firebase.ts";
import { atualizarDocumento, gravarDocumento, lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { PAPEIS_QUE_EXCLUEM, PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { exigirPapel } from "./permissoes.ts";
import { executarEmTransacao } from "./transacoes.ts";
import { registrarHistorico } from "./historico.ts";
import { lerParaSomar } from "./somasNaTransacao.ts";

export const resumoImportacao = z.object({
  id:z.string(), nome:z.string(), por:z.string(), tipo:z.enum(["cartao","conta"]),
  data:z.string(), quantidade:z.number(), totalCentavos:z.number(), desfeita:z.boolean(),
}).openapi("Importacao");

export function conflitoImportacao():never {
  throw new ErroDeNegocio({codigo:"importacao_alterada",status:409,
    mensagem:"Lote alterado, com pagamentos posteriores ou já desfeito. Atualize o histórico e confira os lançamentos."});
}

export async function listarImportacoes(familiaId:string, uid:string, cursor?:string) {
  await exigirPapel({familiaId,uid,papeisPermitidos:PAPEIS_QUE_LEEM});
  const lotes = obterBanco().collection("familias/"+familiaId+"/importacoes");
  const consulta = lotes.orderBy("criadoEm","desc").limit(20);
  const ultimo = cursor ? await lotes.doc(cursor).get() : undefined;
  if (ultimo && !ultimo.exists) conflitoImportacao();
  const pagina = await (ultimo ? consulta.startAfter(ultimo) : consulta).get();
  return pagina.docs.map(doc=>{
    const d=lerDocumento(doc);
    return resumoImportacao.parse({id:doc.id,nome:d.nome,por:d.por,tipo:d.tipo,data:d.criadoEm.toDate().toISOString(),
      quantidade:d.resultado.length,totalCentavos:d.totalCentavos,desfeita:!!d.desfeitaEm});
  });
}

export async function desfazerImportacao(familiaId:string,uid:string,id:string,quantidade:number) {
  await exigirPapel({familiaId,uid,papeisPermitidos:PAPEIS_QUE_EXCLUEM});
  const raiz=obterBanco().doc("familias/"+familiaId);
  const ref=raiz.collection("importacoes").doc(id);
  return executarEmTransacao({familiaId,uid,chaveDeIdempotencia:undefined,acao:async tx=>{
    const lote=lerDocumento(await tx.get(ref));
    if (!lote || lote.desfeitaEm || lote.resultado.length!==quantidade) conflitoImportacao();
    const linhas = lote.resultado as {ids:string[];pagamento?:string;chave:string;conciliado:boolean}[];
    const ids=linhas.flatMap(l=>l.ids);
    if(new Set(ids).size!==ids.length) conflitoImportacao();
    const pendentes = await Promise.all(linhas.map(async linha=>{
      const recibo = await tx.get(raiz.collection("idempotencia").doc(lote.por+"_"+linha.chave));
      const versao = recibo.updateTime?.valueOf();
      if(!versao) conflitoImportacao();
      const itens = await Promise.all(linha.ids.map(async key=>{
        const doc=await tx.get(raiz.collection("lancamentos").doc(key));
        const d=lerDocumento(doc);
        if(!d || d.excluidoEm || doc.updateTime?.valueOf()!==versao) conflitoImportacao();
        return {ref:doc.ref,d};
      }));
      if (!linha.pagamento) {
        if (itens.some(({d})=>!d.faturaId || d.tipo!=="despesa" || d.pagamentoVinculado || (d.saldoAnterior && (!d.cartaoId || linha.conciliado)) || d.assinaturaId)) conflitoImportacao();
        return {itens,linha};
      }
      const doc=await tx.get(raiz.collection("pagamentos").doc(linha.pagamento));
      const pg=lerDocumento(doc);
      if(!pg || pg.estornado || pg.contaDestinoId || !pg.contaId || pg.lancamentoId!==linha.ids[0] ||
        doc.updateTime?.valueOf()!==versao || itens.length!==1 || itens[0]!.d.pagoCentavos<pg.valorCentavos) conflitoImportacao();
      return {itens,linha,pg,pgRef:doc.ref};
    }));
    const referencias=pendentes.flatMap(p=>p.pg?[raiz.collection("contas").doc(p.pg.contaId)]:
      p.itens.map(i=>raiz.collection("faturas").doc(i.d.faturaId)));
    const somas=await lerParaSomar({transacao:tx,referencias});
    for(const r of referencias) {
      const d=somas.consultar(r);
      if(!d || (r.parent.id==="faturas" ? d.pagoCentavos || d.roladoCentavos : !d.ativa || d.tipo==="reserva")) conflitoImportacao();
    }
    const recompor=new Map<string,number>();
    for(const p of pendentes) for(const {d} of p.itens) if(!p.pg && d.saldoAnterior)
      recompor.set(d.cartaoId,(recompor.get(d.cartaoId)??0)+d.valorCentavos);
    const cartoes=await Promise.all([...recompor].map(async ([id,valor])=>{
      const ref=raiz.collection("cartoes").doc(id);
      const cartao=lerDocumento(await tx.get(ref));
      if(!cartao || cartao.arquivado || cartao.limiteJaUsadoCentavos+valor>cartao.limiteCentavos) conflitoImportacao();
      return {ref,limiteJaUsadoCentavos:cartao.limiteJaUsadoCentavos+valor};
    }));
    for(const {ref,limiteJaUsadoCentavos} of cartoes) atualizarDocumento(tx,ref,{limiteJaUsadoCentavos});
    const agora=FieldValue.serverTimestamp();
    for(const {itens,linha,pg,pgRef} of pendentes) {
      if(pg && pgRef) {
        somas.somar({referencia:raiz.collection("contas").doc(pg.contaId),deltas:{efeitosAcumuladosCentavos:-pg.efeitoNoSaldoCentavos}});
        atualizarDocumento(tx,pgRef,{estornado:true});
        gravarDocumento(tx,raiz.collection("pagamentos").doc(),{tipo:"estorno",referenciaId:pgRef.id,lancamentoId:pg.lancamentoId,
          data:pg.data,contaId:pg.contaId,contaDestinoId:null,valorCentavos:pg.valorCentavos,efeitoNoSaldoCentavos:-pg.efeitoNoSaldoCentavos,
          estornado:false,criadoPor:uid,criadoEm:agora});
      }
      for(const i of itens) {
        if(!pg) somas.somar({referencia:raiz.collection("faturas").doc(i.d.faturaId),deltas:{totalCentavos:-i.d.valorCentavos}});
        atualizarDocumento(tx,i.ref,{atualizadoEm:agora,atualizadoPor:uid,
          ...(pg?{pagoCentavos:i.d.pagoCentavos-pg.valorCentavos,quitado:false}:{}),
          ...(!linha.conciliado?{excluidoEm:agora,excluidoPor:uid,restauravel:false}:{})});
      }
    }
    somas.gravar();
    atualizarDocumento(tx,ref,{desfeitaEm:agora,desfeitaPor:uid});
    registrarHistorico({transacao:tx,familiaId,uid,entidade:"importacao",entidadeId:id,acao:"desfeita",
      antes:{quantidade,totalCentavos:lote.totalCentavos},depois:null});
    return {id};
  }});
}
