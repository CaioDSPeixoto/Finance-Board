import { saldosDesde } from "../repositorios/firestore/acompanhamento.ts";
import { z } from "@hono/zod-openapi";
import { obterBanco } from "../firebase.ts";
import { atualizarDocumento,lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { ehDataValida,obterHojeNoFuso,somarMeses } from "../dominio/datas.ts";
import { ErroDeNegocio } from "../erros.ts";
import { exigirPapel } from "./permissoes.ts";
import { executarEmTransacao } from "./transacoes.ts";
import { listarContasDaFamilia } from "./contas.ts";
import { listarLancamentosPorVencimento } from "./lancamentos.ts";
import { listarFaturasPorVencimento } from "./cartoes.ts";
import { registrarHistorico } from "./historico.ts";
import type { Corte } from "../repositorios/firestore/acompanhamento.ts";

export function considerar(corte:Corte|undefined, item:{id:string;vencimento:string}, tipo="l"){
  return !corte || item.vencimento>=corte.inicio || corte.manter.includes(tipo+":"+item.id);
}
export const dataInicio=z.string().refine(data=>ehDataValida({data}) && data>="2000-01-01" && data<"2100-01-01");
const saldo=z.object({id:z.string().min(1).max(160),valor:z.number().int().min(-99999999999).max(99999999999)});
const configuracao=z.object({inicio:dataInicio,manter:z.array(z.string().max(240)).max(1000),saldosCentavos:z.array(saldo).max(300)});
export const pedidoInicio=z.object({versao:z.number().int(),config:configuracao.nullable()});
export const previaInicio=z.object({
  versao:z.number(),config:configuracao.nullable(),
  contas:z.array(z.object({id:z.string(),nome:z.string(),saldoCentavos:z.number()})),
  itens:z.array(z.object({id:z.string(),nome:z.string(),data:z.string(),valor:z.number()}))
}).openapi("PreviaInicio");

export async function revisar(familiaId:string,uid:string,inicio:string){
  await exigirPapel({familiaId,uid,papeisPermitidos:["dono"]});
  const f=lerDocumento(await obterBanco().doc("familias/"+familiaId).get())!;
  const hoje=obterHojeNoFuso({fuso:f.fuso});
  const fim=somarMeses({mes:inicio.slice(0,7),meses:12})+"-01";
  const [contas,itens,faturas]=await Promise.all([
    listarContasDaFamilia({familiaId}),
    listarLancamentosPorVencimento({familiaId,inicio,fim:inicio,incluirAtrasados:true,somenteAbertos:true}),
    listarFaturasPorVencimento({familiaId,inicio:f.indiceFaturas===1?inicio:"0001-01-01",fim,hoje,comPendencias:f.indiceFaturas===1}),
  ]);
  const livres=contas.filter(c=>c.tipo!=="reserva");
  // Retira da sugestão o que já foi lançado a partir da data escolhida.
  if(inicio<=hoje && inicio!==f.inicioAcompanhamento){
    const movimentos=await saldosDesde(obterBanco().doc("familias/"+familiaId),{
      inicio,manter:[],saldosCentavos:livres.map(c=>({id:c.id,valor:0}))
    });
    for(const c of livres) c.saldoCentavos-=movimentos.get(c.id)??0;
  }
  return previaInicio.parse({versao:f.versao??0,config:f.inicioAcompanhamento?{inicio:f.inicioAcompanhamento,manter:f.pendenciasMantidas,saldosCentavos:f.saldosDeAbertura}:null,
    contas:livres,
    itens:[
      ...itens.filter(l=>l.vencimento<inicio && !l.quitado && !l.metaId).map(l=>({id:"l:"+l.id,nome:l.titulo||l.categoriaId,data:l.vencimento,valor:l.abertoCentavos*(l.tipo==="entrada"?1:-1)})),
      ...faturas.filter(f=>f.abertoCentavos>0 && f.vencimento<fim).map(f=>({id:"f:"+f.id,nome:"Fatura · "+f.cartaoNome,data:f.vencimento,valor:-f.abertoCentavos}))
    ].sort((a,b)=>a.data.localeCompare(b.data))
  });
}

export async function configurar(familiaId:string,uid:string,chave:string,pedido:z.infer<typeof pedidoInicio>){
  await exigirPapel({familiaId,uid,papeisPermitidos:["dono"]});
  const {config}=pedido;
  const ref=obterBanco().doc("familias/"+familiaId);
  const previa=config?await revisar(familiaId,uid,config.inicio):null;
  return executarEmTransacao({familiaId,uid,chaveDeIdempotencia:chave,pedido:{operacao:"inicio",...pedido},acao:async tx=>{
    const f=lerDocumento(await tx.get(ref))!;
    if((f.versao??0)!==pedido.versao || (config && previa && (
      previa.versao!==pedido.versao || config.saldosCentavos.length!==previa.contas.length ||
      previa.contas.some(c=>!config.saldosCentavos.some(s=>s.id===c.id)) ||
      config.manter.some(id=>!previa.itens.some(i=>i.id===id && i.data<config.inicio)))))
      throw new ErroDeNegocio({codigo:"revisao_invalida",status:409,mensagem:"Os dados mudaram. Atualize e revise a configuração."});
    atualizarDocumento(tx,ref,{inicioAcompanhamento:config?.inicio??null,pendenciasMantidas:config?.manter??[],saldosDeAbertura:config?.saldosCentavos??null});
    registrarHistorico({transacao:tx,familiaId,uid,entidade:"familia",entidadeId:familiaId,acao:"acompanhamento",
      antes:{inicio:f.inicioAcompanhamento??null},depois:{inicio:config?.inicio??null}});
    return {ok:true};
  }});
}
