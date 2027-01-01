import { comemoracao, humorFinanceiro } from "../dominio/comemoracoes.ts";
import webpush from 'web-push';
import { exigirDentroDoLimitePorConta } from "./limiteDeTentativas.ts";
import { createHash, createPrivateKey, createPublicKey, sign } from "node:crypto";
import { z } from "@hono/zod-openapi";
import { cifrarValor, decifrarValor } from "../cifra/criptografia.ts";
import { obterHojeNoFuso, somarDias } from "../dominio/datas.ts";
import { PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterBanco } from "../firebase.ts";
import { exigirPapel } from "./permissoes.ts";

const hash = (s:string)=>createHash("sha256").update(s).digest("hex");
const chaves=z.object({p256dh:z.string().regex(/^[A-Za-z0-9_-]{87}$/),auth:z.string().regex(/^[A-Za-z0-9_-]{22}$/)});
const canais = z.object({
  comemoracoes:z.boolean().optional(), movimentos:z.boolean().optional(), suporte:z.boolean().optional(),
  silencioInicio:z.number().int().min(0).max(23).optional(), silencioFim:z.number().int().min(0).max(23).optional(),
  contas:z.boolean(), faturas:z.boolean(), antecedencia:z.union([z.literal(0),z.literal(1),z.literal(3)]),
}).strict();
export const pedidoPush = z.object({
  endpoint:z.string().max(2048).url(),
  acao:z.enum(["consultar","ativar","desativar","testar"]), chaves:chaves.optional(),
  preferencias:canais.optional(),
}).strict();
export const estadoPush = z.object({
  disponivel:z.boolean(), chave:z.string(), permitido:z.boolean(), preferencias:canais.nullable(),
}).openapi("EstadoPush");

function configuracao() {
  const e = process.env;
  const chave = Buffer.from(e.PUSH_SEGREDO ?? "", "base64url");
  if (chave.length!==32 || (e.CRON_SECRET?.length??0)<32) return null;
  if (e.FIRESTORE_EMULATOR_HOST || e.FIREBASE_AUTH_EMULATOR_HOST || e.AMBIENTE!=="producao") {
    if (e.PUSH_MODO==="simulado" && e.GCLOUD_PROJECT==="demo-finance-board" &&
        e.FIRESTORE_EMULATOR_HOST==="127.0.0.1:8080" && e.FIREBASE_AUTH_EMULATOR_HOST==="127.0.0.1:9099")
      return {chave,publica:"simulada",real:false as const};
    return null;
  }
  if (e.PUSH_MODO!=="ativo" || !e.PUSH_VAPID_JWK || !e.PUSH_CONTATO?.match(/^mailto:[^\s@]+@[^\s@]+$/)) return null;
  const jwk = JSON.parse(e.PUSH_VAPID_JWK);
  if (jwk.crv!=="P-256" || jwk.kty!=="EC") return null;
  const privada = createPrivateKey({key:jwk,format:"jwk"});
  const {x,y} = createPublicKey(privada).export({format:"jwk"});
  const publica = Buffer.concat([Buffer.from([4]),Buffer.from(x!,"base64url"),Buffer.from(y!,"base64url")]).toString("base64url");
  return {chave,publica,privada,real:true as const,contato:e.PUSH_CONTATO};
}
type Config = NonNullable<ReturnType<typeof configuracao>>;

function validarDestino(endpoint:string, config:Config) {
  const url = new URL(endpoint);
  const valido = config.real ? ["fcm.googleapis.com","updates.push.services.mozilla.com","web.push.apple.com"].includes(url.hostname) ||
    url.hostname.endsWith(".notify.windows.com") : url.hostname==="push.invalid";
  if (!valido || url.protocol!=="https:" || url.port || url.username || url.password || url.hash || url.pathname==="/")
    throw new ErroDeNegocio({status:400,codigo:"push_destino",mensagem:"Serviço push incompatível."});
  return url;
}

export async function dispositivo(familiaId:string,uid:string,pedido?:z.infer<typeof pedidoPush>) {
  await exigirPapel({familiaId,uid,papeisPermitidos:PAPEIS_QUE_LEEM});
  const db = obterBanco();
  const membro = await db.doc("familias/"+familiaId+"/membros/"+uid).get();
  const permitido = membro.exists && membro.get("recebeNotificacoes")!==false && !membro.get("familiaExcluida");
  const config = configuracao();
  const estado = {disponivel:!!config,chave:config?.publica??"",permitido,preferencias:null};
  if (!pedido || !config) return estado;
  const {endpoint,acao,preferencias} = pedido;
  validarDestino(endpoint,config);
  if (acao==="ativar") await exigirDentroDoLimitePorConta({acao:"push",conta:uid,maximo:10,janelaEmMinutos:60});
  const ref = db.collection("dispositivosPush").doc(hash(endpoint));
  if(acao==="testar") {
    await exigirDentroDoLimitePorConta({acao:"testePush",conta:uid,maximo:3,janelaEmMinutos:15});
    const doc=await ref.get();
    if(!permitido || doc.get("uid")!==uid || doc.get("familiaId")!==familiaId || doc.get("expira")<=Date.now())
      throw new ErroDeNegocio({codigo:"push_inativo",status:409,mensagem:"Ative ou renove os avisos primeiro."});
    const status=await entregar(doc,config,"teste");
    if(status<200 || status>=300) throw new ErroDeNegocio({codigo:"push_falha",status:409,mensagem:"Renove os avisos e tente de novo."});
    return {...estado,preferencias:canais.parse(doc.get("preferencias"))};
  }
  return db.runTransaction(async tx=>{
    const anterior = (await tx.get(ref)).data();
    const proprio = anterior?.uid===uid && anterior?.familiaId===familiaId;
    if (acao==="desativar") {
      if (anterior?.uid===uid) tx.delete(ref);
      return estado;
    }
    if (!permitido) throw new ErroDeNegocio({status:403,codigo:"push_bloqueado",mensagem:"Notificações desativadas na família."});
    if (acao==="consultar") return {...estado,preferencias:proprio && anterior?.expira>Date.now()?canais.parse(anterior.preferencias):null};
    if (anterior?.uid!==uid && (await tx.get(db.collection("dispositivosPush").where("uid","==",uid).limit(5))).size>=5)
      throw new ErroDeNegocio({status:429,codigo:"push_limite",mensagem:"Limite de cinco aparelhos atingido."});
    if (!preferencias || !(preferencias.contas || preferencias.faturas || preferencias.comemoracoes || preferencias.movimentos || preferencias.suporte))
      throw new ErroDeNegocio({status:400,codigo:"push_vazio",mensagem:"Selecione ao menos um aviso."});
    if((preferencias.silencioInicio??20)===(preferencias.silencioFim??8)) throw new ErroDeNegocio({codigo:"horario",status:400,mensagem:"Escolha horários diferentes."});
    tx.set(ref,{...(pedido.chaves?{chaves:cifrarValor({chave:config.chave,valor:pedido.chaves,contexto:ref.path+"/keys"})}:{}),
      ultimoSuporte:proprio?anterior?.ultimoSuporte??0:0,ultimoMovimento:proprio?anterior?.ultimoMovimento??0:0,uid,familiaId,preferencias,expira:Date.now()+90*86400000,
      destino:cifrarValor({chave:config.chave,valor:endpoint,contexto:ref.path}),
      ultimaFesta:proprio?anterior?.ultimaFesta??"":"",
      ultimo:proprio?anterior?.ultimo??"":"",grupo:proprio?anterior?.grupo??"":"",proxima:Date.now()});
    return {...estado,preferencias};
  });
}

// Inscrições antigas recebem apenas um sinal até a renovação.
async function enviar(endpoint:string, config:Config,tipo:string,keys?:z.infer<typeof chaves>,chamado?:string,saudacao?:string,radical=false,festa=false) {
  const url = validarDestino(endpoint,config);
  const corpo=keys?webpush.encrypt(keys.p256dh,keys.auth,JSON.stringify({tipo,chamado,saudacao,radical,festa}),"aes128gcm").cipherText:undefined;
  if (!config.real) return url.pathname==="/expirado"?410:201;
  const codificar = (valor:object)=>Buffer.from(JSON.stringify(valor)).toString("base64url");
  const token = codificar({typ:"JWT",alg:"ES256"})+"."+codificar({
    aud:url.origin,sub:config.contato,exp:Math.floor(Date.now()/1000)+3600,
  });
  const assinatura = sign("sha256",Buffer.from(token),{key:config.privada,dsaEncoding:"ieee-p1363"}).toString("base64url");
  const res = await fetch(url,{method:"POST",redirect:"error",signal:AbortSignal.timeout(6000),
    ...(corpo?{body:new Uint8Array(corpo)}:{}),
    headers:{...(corpo?{"Content-Encoding":"aes128gcm","Content-Type":"application/octet-stream"}:{}),TTL:"14400",Urgency:tipo==="diario"?"normal":"high",Topic:"caju-"+tipo,
      Authorization:"vapid t="+token+"."+assinatura+", k="+config.publica}});
  return res.status;
}

// O agendador não possui as chaves das famílias. Consulta apenas metadados de vencimento.
async function pendencias(familia:FirebaseFirestore.DocumentReference, hoje:string) {
  const [contas,faturas] = await Promise.all([
    familia.collection("lancamentos").where("quitado","==",false)
      .select("tipo","cartaoId","metaId","excluidoEm","vencimento").get(),
    familia.collection("faturas").where("consultarAte","==","9999-12-31")
      .select("fechamento","vencimento","cartaoId").get(),
  ]);
  const abertas = faturas.docs.filter(d=>d.get("fechamento")<hoje);
  const cartoes = [...new Set(abertas.map(d=>String(d.get("cartaoId"))))];
  const ativos = new Set((cartoes.length ? await obterBanco().getAll(...cartoes.map(id=>familia.collection("cartoes").doc(id))) : [])
    .filter(d=>d.get("ativo")===true).map(d=>d.id));
  return [
    ...contas.docs.filter(d=>d.get("tipo")==="despesa" && !d.get("cartaoId") && !d.get("metaId") && !d.get("excluidoEm"))
      .map(d=>({tipo:"contas" as const,id:d.id,data:String(d.get("vencimento"))})),
    ...abertas.filter(d=>ativos.has(d.get("cartaoId")))
      .map(d=>({tipo:"faturas" as const,id:d.id,data:String(d.get("vencimento"))})),
  ];
}

export async function despacharPush() {
  const config = configuracao();
  const resumo = {enviados:0,removidos:0,falhas:0};
  if (!config) return resumo;
  const db = obterBanco();
  const agora = Date.now();
  const cache = new Map<string,ReturnType<typeof pendencias>>();
  const fila = await db.collection("dispositivosPush").where("proxima","<=",agora).orderBy("proxima").limit(100).get();
  const processar = async (doc:FirebaseFirestore.QueryDocumentSnapshot) => {
    const d = doc.data();
    async function reagendar(atualizacao:{proxima:number;grupo?:string}) {
      try {
        await doc.ref.update(atualizacao,{lastUpdateTime:doc.updateTime});
      } catch (erro) {
        // Outra execução ou alteração de preferências já mudou a inscrição.
        if (!(erro instanceof Error && "code" in erro && (erro.code===9 || erro.code===5))) throw erro;
        const atual=await doc.ref.get();
        if (atual.updateTime?.isEqual(doc.updateTime)) throw erro;
      }
    }
    const familia = db.collection("familias").doc(d.familiaId);
    const membro = familia.collection("membros").doc(d.uid);
    const [f,m] = await Promise.all([familia.get(),membro.get()]);
    if (!f.exists || f.get("excluidoEm") || !m.exists || m.get("familiaExcluida") ||
        m.get("recebeNotificacoes")===false || d.expira<=agora) {
      await db.runTransaction(async tx=>{
        if ((await tx.get(doc.ref)).updateTime?.isEqual(doc.updateTime)) tx.delete(doc.ref);
      });
      resumo.removidos++;
      return;
    }
    const fuso = f.get("fuso");
    const hoje = obterHojeNoFuso({fuso});
    const prefs = canais.parse(d.preferencias);
    const festa=prefs.comemoracoes!==false && d.ultimaFesta!==hoje && d.chaves ? comemoracao(hoje) : undefined;
    if ((!prefs.contas && !prefs.faturas && !festa) || silencioso(fuso,prefs,agora)) {
      await reagendar({proxima:agora+3600000});
      return;
    }
    if ((prefs.contas || prefs.faturas) && !cache.has(familia.id)) cache.set(familia.id,pendencias(familia,hoje));
    const fim = somarDias({data:hoje,dias:prefs.antecedencia});
    const alertas = (await cache.get(familia.id) ?? []).filter(a=>prefs[a.tipo] && a.data<=fim && (!f.get("inicioAcompanhamento") || f.get("inicioAcompanhamento")>hoje || a.data>=f.get("inicioAcompanhamento") || f.get("pendenciasMantidas")?.includes((a.tipo==="contas"?"l:":"f:")+a.id)))
      .map(a=>[a.tipo,a.id,a.data,a.data<hoje?"atrasado":a.data===hoje?"hoje":"proximo"].join(":")).sort();
    const grupo = hash(alertas.join("|"));
    const proxima = agora+12*3600000;
    const diario=alertas.length>0 && d.ultimo!==hoje && !(grupo===d.grupo && d.ultimo>somarDias({data:hoje,dias:-3}));
    if (!diario && !festa) {
      await reagendar({proxima,...(!alertas.length?{grupo:""}:{})});
      return;
    }
    // Reserva antes da entrega. Duas execuções simultâneas não enviam o mesmo lote.
    const reserva = await db.runTransaction(async tx=>{
      const [atual,acesso,raiz] = await tx.getAll(doc.ref,membro,familia);
      if (!atual?.updateTime?.isEqual(doc.updateTime) || !acesso?.updateTime?.isEqual(m.updateTime!) ||
          !raiz?.updateTime?.isEqual(f.updateTime!)) return false;
      tx.update(doc.ref,{...(diario?{ultimo:hoje,grupo}:{}),...(festa?{ultimaFesta:hoje}:{}),proxima});
      return true;
    });
    if (!reserva) return;
    const status = await entregar(doc,config,"diario",undefined,festa ? festa+(diario?" Confira também os lembretes de hoje.":"") : alertas.some(a=>a.endsWith(":atrasado")) ? undefined : humorFinanceiro(hoje)+" Confira os lembretes de hoje.",Boolean(festa));
    if (status===404 || status===410) {
      await db.runTransaction(async tx=>{
        if ((await tx.get(doc.ref)).get("destino")===d.destino) tx.delete(doc.ref);
      });
      resumo.removidos++;
    } else if (status>=200 && status<300) resumo.enviados++;
    else resumo.falhas++;
  }
  for (let i=0;i<fila.size;i+=10) {
    await Promise.all(fila.docs.slice(i,i+10).map(doc=>processar(doc).catch(()=>{resumo.falhas++})));
  }
  return resumo;
}

export async function removerDispositivos(uid:string) {
  if (!process.env.PUSH_MODO) return;
  const banco = obterBanco();
  const lote = banco.batch();
  const dispositivos = await banco.collection("dispositivosPush").where("uid","==",uid).get();
  for (const doc of dispositivos.docs) lote.delete(doc.ref);
  if (dispositivos.size) await lote.commit();
}

type Evento = {tipo:"movimentos";familiaId:string;autor:string} | {tipo:"suporte";uid:string;chamado:string};
function silencioso(fuso:string, prefs:z.infer<typeof canais>, agora:number) {
  const hora=Number(new Intl.DateTimeFormat("pt-BR",{timeZone:fuso,hour:"2-digit",hourCycle:"h23"}).format(agora));
  const inicio=prefs.silencioInicio??20, fim=prefs.silencioFim??8;
  return inicio<fim ? hora>=inicio && hora<fim : hora>=inicio || hora<fim;
}

// Só após o commit. Falhas de entrega não desfazem operações financeiras.
export async function avisarEvento(evento:Evento) {
  const config=configuracao();
  if(!config) return;
  const db=obterBanco();
  const lista=await db.collection("dispositivosPush")
    .where(evento.tipo==="movimentos"?"familiaId":"uid","==",evento.tipo==="movimentos"?evento.familiaId:evento.uid)
    .limit(100).get();
  const agora=Date.now();
  const campo=evento.tipo==="suporte"?"ultimoSuporte":"ultimoMovimento";
  const intervalo=evento.tipo==="suporte"?60000:900000;
  const resultados=await Promise.allSettled(lista.docs.map(async doc=>{
    const d=doc.data(), prefs=canais.parse(d.preferencias);
    if(!prefs[evento.tipo] || d.expira<=agora || (evento.tipo==="movimentos" && d.uid===evento.autor)
       || agora-(d[campo]??0)<intervalo) return;
    const familia=db.collection("familias").doc(d.familiaId);
    const enviarAgora=await db.runTransaction(async tx=>{
      const [atual,f,m]=await tx.getAll(doc.ref,familia,familia.collection("membros").doc(d.uid));
      if(!atual?.updateTime?.isEqual(doc.updateTime) || !f?.exists || f.get("excluidoEm") ||
         !m?.exists || m.get("familiaExcluida") || m.get("recebeNotificacoes")===false ||
         silencioso(f.get("fuso"),prefs,agora)) return false;
      tx.update(doc.ref,{[campo]:agora});
      return true;
    });
    if(enviarAgora) {
      const status=await entregar(doc,config,evento.tipo,evento.tipo==="suporte"?evento.chamado:undefined);
      if(status!==404 && status!==410 && (status<200 || status>=300)) throw new Error("Entrega recusada");
      if(status===404 || status===410) await db.runTransaction(async tx=>{
        if((await tx.get(doc.ref)).get("destino")===d.destino) tx.delete(doc.ref);
      });
    }
  }));
  const falhas=resultados.filter(r=>r.status==="rejected").length;
  if(falhas) console.warn("Falhas de entrega push",falhas);
}

async function entregar(doc:FirebaseFirestore.DocumentSnapshot,config:Config,tipo:string,chamado?:string,saudacao?:string,festa=false){
  const contexto=doc.ref.path,chave=config.chave;
  const endpoint=String(decifrarValor({chave,valor:doc.get("destino"),contexto}));
  const valor=doc.get("chaves");
  const keys=valor ? chaves.parse(decifrarValor({chave,valor,contexto:contexto+"/keys"})) : undefined;
  // A escolha é do destinatário, inclusive em eventos gerados por outra pessoa.
  const radical = !!keys && (await obterBanco().collection("usuarios").doc(doc.get("uid")).get()).get("recursos.radical") === true;
  return enviar(endpoint,config,tipo,keys,chamado,saudacao,radical,festa);
}
