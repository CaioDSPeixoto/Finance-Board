import { avisarEvento } from "../servicos/push.ts";
import { randomUUID } from "node:crypto";
import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { FieldPath, type DocumentData } from "firebase-admin/firestore";
import type { AmbienteDaRequisicao } from "../middlewares.ts";
import { obterBanco } from "../firebase.ts";
import { ErroDeNegocio } from "../erros.ts";
import { ehAdministrador } from "../servicos/usuarios.ts";
import { exigirDentroDoLimitePorConta } from "../servicos/limiteDeTentativas.ts";
import { respostasPadrao } from "./comum.ts";

const id=z.string().regex(/^\d{13}-[\da-f-]{36}$/);
const categoria=z.enum(["sugestao","erro"]);
const estado=z.enum(["aberto","respondido","finalizado","encerrado"]);
const resumo=z.object({id,versaoApp:z.string().optional(),titulo:z.string(),categoria,estado,criadoEm:z.string(),atualizadoEm:z.string(),versao:z.number()}).openapi("Chamado");
const mensagem=z.object({numero:z.number(),texto:z.string(),data:z.string(),admin:z.boolean(),imagem:z.boolean(),estado}).openapi("MensagemChamado");
const anexo=z.string().max(460000).regex(/^[A-Za-z0-9+/]+={0,2}$/).refine(s=>{
  const b=Buffer.from(s,"base64");
  return b.length>=16 && b.length<=340000 && b.readUInt16BE(0)===0xffd8 && b.readUInt16BE(b.length-2)===0xffd9;
},"Envie uma imagem JPEG válida.");
const texto=z.string().trim().min(1).max(3500);
const pedido=z.discriminatedUnion("acao",[
  z.object({acao:z.literal("criar"),versaoApp:z.string().max(30).regex(/^\d+\.\d+\.\d+$/).optional(),titulo:z.string().trim().min(3).max(110),categoria,texto,imagem:anexo.optional()}),
  z.object({acao:z.literal("reabrir"),id,admin:z.boolean(),versao:z.number().int().positive()}).strict(),
  z.object({acao:z.literal("responder"),admin:z.boolean(),versao:z.number().int().positive(),texto,imagem:anexo.optional(),
    estado:z.enum(["respondido","finalizado","encerrado"]).optional()})
]);
const seguranca=[{cookieDeSessao:[]}];
const json=<T,>(schema:T)=>({"application/json":{schema}});
const respostas=<T,>(schema:T)=>({200:{description:"Sucesso",content:json(schema)},...respostasPadrao});
const colecao=()=>obterBanco().collection("chamados");
function negar():never {
  throw new ErroDeNegocio({codigo:"sem_permissao",status:403,mensagem:"Chamado indisponível."});
}
function conferir(d:DocumentData|undefined,uid:string,admin:boolean):asserts d is DocumentData {
  if(!d || (!admin && d.autor!==uid)) negar();
}
const consulta=z.object({admin:z.enum(["sim","nao"])});
const path="/api/chamados";
const avisoChamado=z.object({id,versao:z.number(),data:z.string(),tipo:z.enum(["criar","responder","reabrir"])});
const tags=["Chamados"];

export const rotasDeChamados=new OpenAPIHono<AmbienteDaRequisicao>()
.openapi(createRoute({method:"get",path:"/api/chamados/avisos",tags,security:seguranca,
  responses:respostas(z.array(avisoChamado))}),async c=>{
  if(!ehAdministrador(c.get("usuario"))) negar();
  const avisos=await obterBanco().collection("avisosChamados").orderBy("data","desc").limit(10).get();
  return c.json(avisos.docs.map(doc=>avisoChamado.parse(doc.data())),200);
})
.openapi(createRoute({method:"get",path,tags,security:seguranca,
  request:{query:consulta.extend({cursor:id.optional()})},responses:respostas(z.array(resumo))}),async c=>{
  const u=c.get("usuario"), {admin,cursor}=c.req.valid("query");
  if(admin==="sim" && !ehAdministrador(u)) negar();
  const q=(admin==="sim"?colecao().orderBy("atualizadoEm","desc"):
    colecao().where("autor","==",u.uid).orderBy(FieldPath.documentId())).limit(20);
  const ultimo=cursor?await colecao().doc(cursor).get():undefined;
  if(ultimo) conferir(ultimo.data(),u.uid,admin==="sim");
  const docs=await (ultimo?q.startAfter(ultimo):q).get();
  return c.json(docs.docs.map(doc=>resumo.parse(doc.data())),200);
})
.openapi(createRoute({method:"get",path:"/api/chamados/{id}",tags,security:seguranca,
  request:{params:z.object({id}),query:consulta},responses:respostas(z.object({chamado:resumo,mensagens:z.array(mensagem)}))}),async c=>{
  const u=c.get("usuario"), ref=colecao().doc(c.req.valid("param").id);
  const admin=c.req.valid("query").admin==="sim";
  if(admin && !ehAdministrador(u)) negar();
  const detalhe=await obterBanco().runTransaction(async tx=>{
    const d=(await tx.get(ref)).data();
    conferir(d,u.uid,admin);
    const historico=await tx.get(ref.collection("mensagens").orderBy("numero"));
    return {chamado:resumo.parse(d),mensagens:historico.docs.map(m=>mensagem.parse(m.data()))};
  },{readOnly:true});
  return c.json(detalhe,200);
})
.openapi(createRoute({method:"get",path:"/api/chamados/{id}/imagens/{numero}",tags,security:seguranca,
  request:{params:z.object({id,numero:z.string().regex(/^\d{1,3}$/)}),query:consulta},responses:respostas(z.object({imagem:z.string()}))}),async c=>{
  const u=c.get("usuario"), {id,numero}=c.req.valid("param"),ref=colecao().doc(id);
  const admin=c.req.valid("query").admin==="sim";
  if(admin && !ehAdministrador(u)) negar();
  conferir((await ref.get()).data(),u.uid,admin);
  const imagem=(await ref.collection("imagens").doc(numero).get()).get("imagem");
  if(typeof imagem!=="string") negar();
  return c.json({imagem},200);
})
.openapi(createRoute({method:"post",path,tags,security:seguranca,
  request:{body:{required:true,content:json(z.intersection(pedido,z.object({id:id.optional()})))}},
  responses:respostas(resumo)}),async c=>{
  const u=c.get("usuario"), entrada=c.req.valid("json");
  const admin=entrada.acao!=="criar" && entrada.admin;
  if(admin && !ehAdministrador(u)) negar();
  if(entrada.acao==="responder" && (!entrada.id || (!admin && entrada.estado))) negar();
  await exigirDentroDoLimitePorConta({acao:"chamados",conta:u.uid,maximo:admin?80:12,janelaEmMinutos:15});
  const ref=colecao().doc(entrada.acao==="criar"?String(9999999999999-Date.now()).padStart(13,"0")+"-"+randomUUID():entrada.id!);
  const result=await obterBanco().runTransaction(async tx=>{
    const data=new Date().toISOString();
    let d:DocumentData;
    if(entrada.acao==="criar"){
      d={id:ref.id,...(entrada.versaoApp?{versaoApp:entrada.versaoApp}:{}),titulo:entrada.titulo,categoria:entrada.categoria,autor:u.uid,estado:"aberto",versao:1,criadoEm:data,atualizadoEm:data};
      tx.create(ref,d);
    }else{
      const anterior=(await tx.get(ref)).data();
      conferir(anterior,u.uid,admin);
      const reabrindo=entrada.acao==="reabrir";
      if(anterior.versao!==entrada.versao || anterior.estado==="encerrado" ||
        (anterior.estado==="finalizado")!==reabrindo)
        throw new ErroDeNegocio({codigo:"chamado_alterado",status:409,mensagem:"Atualize o chamado antes de continuar."});
      if(anterior.versao>=(reabrindo?99:100)) throw new ErroDeNegocio({codigo:"limite_chamado",status:409,mensagem:"Limite de mensagens atingido. Abra um novo chamado."});
      d={...anterior,versao:anterior.versao+1,atualizadoEm:data,estado:admin && entrada.acao==="responder"?(entrada.estado??"respondido"):"aberto"};
      tx.update(ref,{versao:d.versao,atualizadoEm:data,estado:d.estado});
    }
    const aviso=obterBanco().collection("avisosChamados").doc(ref.id);
    if(admin && entrada.acao==="responder") tx.delete(aviso);
    else tx.set(aviso,{id:ref.id,versao:d.versao,data,tipo:entrada.acao});
    const reabertura=entrada.acao==="reabrir";
    const numero=String(d.versao);
    tx.create(ref.collection("mensagens").doc(numero),{numero:d.versao,texto:reabertura?"Chamado reaberto.":entrada.texto,estado:d.estado,admin,data,imagem:!reabertura && !!entrada.imagem});
    if(!reabertura && entrada.imagem) tx.create(ref.collection("imagens").doc(numero),{imagem:entrada.imagem});
    return {dados:resumo.parse(d),autor:d.autor as string};
  });
  if(admin && entrada.acao==="responder" && result.autor!==u.uid) {
    await avisarEvento({tipo:"suporte",uid:result.autor,chamado:result.dados.id}).catch(()=>console.warn("Falha no aviso de suporte"));
  }
  return c.json(result.dados,200);
});
