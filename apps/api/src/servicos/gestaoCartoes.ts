import { createHash } from "node:crypto";
import { z } from "@hono/zod-openapi";
import { FieldValue, type DocumentSnapshot, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { autenticarComSenha, type UsuarioDaSessao } from "../autenticacao.ts";
import { obterAutenticacao, obterBanco } from "../firebase.ts";
import { obterConfiguracao } from "../configuracao.ts";
import { atualizarDocumento, lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { PAPEIS_QUE_EXCLUEM, PAPEIS_QUE_ESCREVEM } from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { exigirPapel } from "./permissoes.ts";
import { exigirDentroDoLimitePorConta } from "./limiteDeTentativas.ts";
import { executarEmTransacao } from "./transacoes.ts";
import { registrarHistorico } from "./historico.ts";

export const pedidoCartao=z.discriminatedUnion("acao",[
  z.object({acao:z.literal("arquivar")}),
  z.object({acao:z.literal("reativar")}),
  z.object({acao:z.literal("prever")}),
  z.object({acao:z.literal("excluir"),versao:z.string().length(64)}),
  z.object({acao:z.literal("apagarTudo"),versao:z.string().length(64),senha:z.string().min(1).max(1024)}),
]);
export const impactoCartao=z.object({
  versao:z.string(), simples:z.boolean(), faturas:z.number(), aberto:z.number(), itens:z.number(),
  anterior:z.number(), pagamentos:z.number(), assinaturas:z.number(), conferencias:z.number(),
  contas:z.array(z.object({nome:z.string(),saldo:z.number(),devolver:z.number()})),
  reabrir:z.array(z.object({nome:z.string(),valor:z.number()})),
}).openapi("ImpactoCartao");

function conflito(mensagem="Vínculos financeiros inconsistentes. Preserve o histórico e arquive o cartão."):never {
  throw new ErroDeNegocio({codigo:"cartao_alterado",status:409,mensagem});
}

export async function gerirCartao(familiaId:string,cartaoId:string,usuario:UsuarioDaSessao,pedido:z.infer<typeof pedidoCartao>) {
  const {uid,email}=usuario;
  const arquivo=pedido.acao==="arquivar" || pedido.acao==="reativar";
  if(arquivo) await exigirPapel({familiaId,uid,papeisPermitidos:PAPEIS_QUE_ESCREVEM,permissao:"editarCartoes"});
  else await exigirPapel({familiaId,uid,papeisPermitidos:PAPEIS_QUE_EXCLUEM});
  if(pedido.acao==="apagarTudo") {
    await exigirDentroDoLimitePorConta({acao:"excluir_cartao",conta:uid,maximo:5,janelaEmMinutos:15});
    const token=await autenticarComSenha({email,senha:pedido.senha,chaveWeb:obterConfiguracao().chaveWebFirebase});
    if((await obterAutenticacao().verifyIdToken(token)).uid!==uid) conflito("Credenciais inválidas.");
  }
  const raiz=obterBanco().collection("familias").doc(familiaId);
  const ref=raiz.collection("cartoes").doc(cartaoId);
  return executarEmTransacao({familiaId,uid,chaveDeIdempotencia:undefined,acao:async tx=>{
    const doc=await tx.get(ref);
    const cartao=lerDocumento(doc);
    if(!cartao?.ativo) conflito("Cartão indisponível. Atualize a página.");
    const vinculados=async (colecao:string)=>(await tx.get(raiz.collection(colecao).where("cartaoId","==",cartaoId).limit(451))).docs;
    const assinaturas=await vinculados("assinaturas");
    const historico=(acao:string,antes:Record<string,unknown>)=>registrarHistorico({transacao:tx,familiaId,uid,
      entidade:"cartao",entidadeId:cartaoId,acao,antes:{nome:cartao.nome,...antes},depois:null});
    if(pedido.acao==="arquivar" || pedido.acao==="reativar"){
      const arquivado=pedido.acao==="arquivar";
      if(!!cartao.arquivado===arquivado) conflito("O cartão já mudou de situação.");
      if(arquivado && assinaturas.length>450) conflito("Há muitas assinaturas para pausar em uma operação.");
      if(arquivado && assinaturas.some(a=>a.get("ativa") && !a.get("pausada"))) {
        await exigirPapel({familiaId,uid,papeisPermitidos:PAPEIS_QUE_ESCREVEM,permissao:"editarFixos"});
      }
      if(arquivado) for(const a of assinaturas) {
        if(a.get("ativa") && !a.get("pausada")) atualizarDocumento(tx,a.ref,{pausada:true,atualizadoPor:uid});
      }
      atualizarDocumento(tx,ref,{arquivado,atualizadoPor:uid,atualizadoEm:FieldValue.serverTimestamp()});
      historico(arquivado?"arquivado":"reativado",{arquivado:!arquivado});
      return null;
    }
    const [faturas,itens,vinculos,conferencias,tetos]=await Promise.all(
      ["faturas","lancamentos","pagamentos","conferencias","tetos"].map(vinculados)
    ) as [QueryDocumentSnapshot[],QueryDocumentSnapshot[],QueryDocumentSnapshot[],QueryDocumentSnapshot[],QueryDocumentSnapshot[]];
    const remover=[...faturas,...itens,...vinculos,...assinaturas,...conferencias,...tetos];
    const limite=()=>conflito("Histórico grande demais para apagar em uma transação segura. Arquive o cartão.");
    if(remover.length>450) limite();
    const ids=new Set(faturas.map(f=>f.id));
    if(itens.some(i=>!ids.has(i.get("faturaId")) || i.get("metaId") || i.get("fixoId"))) conflito();
    // Pagamentos e estornos bancários são indexados pela fatura, sem cartaoId.
    const pagamentos:QueryDocumentSnapshot[]=[];
    for(let i=0;i<faturas.length;i+=30) {
      const pagina=await tx.get(raiz.collection("pagamentos").where("faturaId","in",faturas.slice(i,i+30).map(f=>f.id)).limit(451));
      pagamentos.push(...pagina.docs);
      if(remover.length+pagamentos.length>450) limite();
    }
    remover.push(...pagamentos);
    const devolucoes=new Map<string,number>();
    const pagos=new Map<string,number>();
    const esperados=new Map<string,number>();
    const cancelados=new Set<string>();
    for(const p of pagamentos){
      const d=lerDocumento(p);
      if(!d.contaId || !["pagamento","estorno"].includes(d.tipo) ||
        d.efeitoNoSaldoCentavos!==(d.tipo==="pagamento"?-1:1)*d.valorCentavos) conflito();
      devolucoes.set(d.contaId,(devolucoes.get(d.contaId)??0)-d.efeitoNoSaldoCentavos);
      if(d.tipo==="estorno"){
        const original=pagamentos.find(o=>o.id===d.referenciaId);
        const pg=lerDocumento(original);
        if(!pg?.estornado || pg.tipo!=="pagamento" || pg.contaId!==d.contaId ||
          pg.faturaId!==d.faturaId || pg.valorCentavos!==d.valorCentavos || cancelados.has(d.referenciaId)) conflito();
        cancelados.add(d.referenciaId);
      }else if(!d.estornado){
        pagos.set(d.faturaId,(pagos.get(d.faturaId)??0)+d.valorCentavos-(d.liberadoCentavos??0));
        esperados.set(d.contaId,(esperados.get(d.contaId)??0)+d.valorCentavos);
      }
    }
    let aberto=0;
    for(const f of faturas){
      const d=lerDocumento(f);
      if((pagos.get(f.id)??0)!==(d.pagoCentavos??0)) conflito();
      aberto+=Math.max(0,d.totalCentavos-(d.pagoCentavos??0)-(d.roladoCentavos??0));
    }
    const contas=await Promise.all([...devolucoes].map(async ([id,devolver])=>{
      const doc=await tx.get(raiz.collection("contas").doc(id));
      const d=lerDocumento(doc);
      if(!d?.ativa || d.tipo==="reserva" || devolver<0 || devolver!==(esperados.get(id)??0)) conflito();
      const efeitos=d.efeitosAcumuladosCentavos??0;
      if(!Number.isSafeInteger(efeitos+devolver)) conflito();
      return {doc,efeitos,previa:{nome:String(d.nome),saldo:(d.saldoInicialCentavos??0)+efeitos,devolver}};
    }));
    const reabrir=[];
    if(itens.some(i=>!i.get("excluidoEm") && i.get("pagamentoVinculado") &&
      !vinculos.some(v=>v.id===i.get("pagamentoVinculado") && !v.get("estornado")))) conflito();
    for(const p of vinculos){
      const d=lerDocumento(p);
      if(d.tipo!=="pagamento" || d.contaId || d.efeitoNoSaldoCentavos!==0 || !d.lancamentoId) conflito();
      if(d.estornado){
        const estornos=await tx.get(raiz.collection("pagamentos").where("referenciaId","==",p.id).limit(2));
        const estorno=lerDocumento(estornos.docs[0]);
        if(estornos.size!==1 || !estorno || estorno.tipo!=="estorno" || estorno.contaId ||
          estorno.lancamentoId!==d.lancamentoId || estorno.efeitoNoSaldoCentavos!==0) conflito();
        remover.push(...estornos.docs);
        continue;
      }
      const doc=await tx.get(raiz.collection("lancamentos").doc(d.lancamentoId));
      const l=lerDocumento(doc);
      if(!l || l.excluidoEm || l.cartaoId || l.metaId || l.noCreditoCentavos!==d.valorCentavos ||
        l.pagoCentavos<d.valorCentavos || !itens.some(i=>i.get("pagamentoVinculado")===p.id && !i.get("excluidoEm"))) conflito();
      reabrir.push({doc,pago:l.pagoCentavos-d.valorCentavos,previa:{nome:String(l.titulo??"Lançamento"),valor:d.valorCentavos}});
    }
    const envolvidos:DocumentSnapshot[]=[doc,...remover,...contas.map(c=>c.doc),...reabrir.map(r=>r.doc)];
    if(envolvidos.length>450) limite();
    if(new Set(envolvidos.map(d=>d.ref.path)).size!==envolvidos.length) conflito();
    const versao=createHash("sha256").update(JSON.stringify(envolvidos.map(d=>[d.ref.path,d.updateTime!.valueOf()]).sort())).digest("hex");
    const anterior=cartao.limiteJaUsadoCentavos??0;
    const impacto=impactoCartao.parse({versao,simples:!remover.length && !anterior,anterior,aberto,
      faturas:faturas.length,itens:itens.filter(i=>!i.get("excluidoEm")).length,assinaturas:assinaturas.length,
      pagamentos:pagamentos.length,conferencias:conferencias.length,contas:contas.map(c=>c.previa),reabrir:reabrir.map(r=>r.previa)});
    if(pedido.acao==="prever") return impacto;
    if(pedido.versao!==versao || (pedido.acao==="excluir")!==impacto.simples)
      conflito("Os dados mudaram. Confira o impacto novamente.");
    for(const c of contas) if(c.previa.devolver) atualizarDocumento(tx,c.doc.ref,{efeitosAcumuladosCentavos:c.efeitos+c.previa.devolver});
    for(const r of reabrir) atualizarDocumento(tx,r.doc.ref,{noCreditoCentavos:0,pagoCentavos:r.pago,quitado:false,
      atualizadoPor:uid,atualizadoEm:FieldValue.serverTimestamp()});
    for(const d of remover) tx.delete(d.ref);
    tx.delete(ref);
    historico("excluido",{itens:impacto.itens,faturas:impacto.faturas,abertoCentavos:aberto,reabertos:reabrir.length});
    return null;
  }});
}
