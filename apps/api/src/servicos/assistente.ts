import { z } from "@hono/zod-openapi";
import { obterBanco } from "../firebase.ts";
import { obterHojeNoFuso } from "../dominio/datas.ts";
import { PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { gravarDocumento, lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { exigirPapel, permissoesDe } from "./permissoes.ts";
import { analisar } from "./analise.ts";
import { ErroDeNegocio } from "../erros.ts";

export const perguntaIA = z.object({
  pergunta: z.string().trim().min(3).max(400),
  consentimento: z.literal(true),
  versao: z.literal("resumo-v1"),
  provedor: z.string().min(1).max(60),
}).strict();

const inteiro = z.number().int().nonnegative().safe();
const resposta = z.object({
  texto: z.string().trim().min(1).max(1600),
  destino: z.enum(["orcamento","plano","radar"]).optional(),
  tokens: inteiro,
  custoMicrosUSD: inteiro,
}).strict();
const conversa = resposta.extend({
  pergunta: z.string(), data: z.string(), provedor: z.string(), versao: z.string(),
});
export const estadoIA = z.object({
  ativo: z.boolean(), provedor: z.string(), mes: z.string(),
  limite: inteiro, tetoMicrosUSD: inteiro, usadas: inteiro, tokens: inteiro,
  custoMicrosUSD: inteiro, reservadoMicrosUSD: inteiro,
  historico: z.array(conversa),
}).openapi("EstadoIA");

type Contexto = { moeda: "BRL"; meses: {
  mes:string; entradasCentavos:number; despesasCentavos:number; fluxoRealizadoCentavos:number;
}[] };

// Só valores agregados e a pergunta atual atravessam esta fronteira.
export interface ProvedorIA {
  nome: string;
  limite: number;
  tetoMicrosUSD: number;
  maximoPorPedidoMicrosUSD: number;
  responder(pedido: { pergunta:string; contexto:Contexto; sinal:AbortSignal }): Promise<z.infer<typeof resposta>>;
}

function selecionar(): ProvedorIA | null {
  const e = process.env;
  if (e.CAJU_IA !== "demonstracao" || e.AMBIENTE !== "desenvolvimento" ||
      e.GCLOUD_PROJECT !== "demo-finance-board" || e.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8080" ||
      e.FIREBASE_AUTH_EMULATOR_HOST !== "127.0.0.1:9099") return null;
  return {
    nome:"Demonstração local", limite:5, tetoMicrosUSD:0, maximoPorPedidoMicrosUSD:0,
    async responder({contexto,pergunta}) {
      const ultimo = contexto.meses.at(-1);
      const saldo = ultimo ? ultimo.entradasCentavos - ultimo.despesasCentavos : 0;
      const valor = (saldo/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
      const destino = /limite|orçamento/i.test(pergunta) ? "orcamento" : "plano";
      return { texto: ultimo ? "Simulação local · Resultado por vencimento em "+ultimo.mes+": "+valor+"." :
        "Simulação local · Sem registros nos últimos três meses.", destino, tokens:0, custoMicrosUSD:0 };
    },
  };
}

function falha(status:403|409|429|503, mensagem:string) {
  return new ErroDeNegocio({status,codigo:"ia_"+status,mensagem});
}
const indisponivel = () => falha(503,"Assistente indisponível. O Radar da Caju continua disponível.");
const uso = z.object({
  pedidos:z.array(z.string()), tokens:inteiro, custoMicrosUSD:inteiro, reservadoMicrosUSD:inteiro,
}).default({pedidos:[],tokens:0,custoMicrosUSD:0,reservadoMicrosUSD:0});
const lerHistorico = (dados?:FirebaseFirestore.DocumentData) =>
  z.array(conversa).parse(dados?.resultado ?? []);

export async function assistente(familiaId:string, uid:string,
  pedido?: { corpo:z.infer<typeof perguntaIA>; chave:string } | "limpar") {
  await exigirPapel({familiaId,uid,papeisPermitidos:PAPEIS_QUE_LEEM,permissao:"ia"});
  const db = obterBanco();
  const raiz = db.collection("familias").doc(familiaId);
  const historico = raiz.collection("conversasIA").doc(uid);
  const membro = raiz.collection("membros").doc(uid);
  const provedor = selecionar();
  const mes = new Date().toISOString().slice(0,7);
  const contador = db.collection("usuarios").doc(uid).collection("usoIA").doc(mes);
  const base = {mes,ativo:!!provedor,provedor:provedor?.nome ?? "",limite:provedor?.limite ?? 0,
    tetoMicrosUSD:provedor?.tetoMicrosUSD ?? 0};
  const estado = (u:z.infer<typeof uso>, historico:z.infer<typeof conversa>[]) => ({
    ...base,usadas:u.pedidos.length,tokens:u.tokens,custoMicrosUSD:u.custoMicrosUSD,
    reservadoMicrosUSD:u.reservadoMicrosUSD,historico,
  });
  async function verificar(tx:FirebaseFirestore.Transaction) {
    const m = (await tx.get(membro)).data();
    if (!m || m.familiaExcluida || !permissoesDe(m).includes("ia")) throw falha(403,"Acesso à IA revogado.");
  }
  if (!provedor) {
    if (pedido) throw indisponivel();
    return estado(uso.parse(undefined),[]);
  }
  if (!pedido || pedido==="limpar") {
    return db.runTransaction(async tx=>{
      await verificar(tx);
      const u = uso.parse((await tx.get(contador)).data());
      if (pedido==="limpar") {
        const anterior = await tx.get(historico);
        tx.set(historico,{geracao:(anterior.get("geracao") ?? 0)+1});
        return estado(u,[]);
      }
      return estado(u,lerHistorico(lerDocumento(await tx.get(historico))));
    });
  }
  if (pedido.corpo.provedor!==provedor.nome) throw indisponivel();
  const reserva = inteiro.parse(provedor.maximoPorPedidoMicrosUSD);
  // A reserva atômica cobre chamadas concorrentes em famílias diferentes.
  const versao = await db.runTransaction(async tx=>{
    await verificar(tx);
    const u = uso.parse((await tx.get(contador)).data());
    if (u.pedidos.includes(pedido.chave)) throw falha(409,"Pedido já recebido.");
    if (u.pedidos.length>=provedor.limite || u.custoMicrosUSD+u.reservadoMicrosUSD+reserva>provedor.tetoMicrosUSD)
      throw falha(429,"Limite mensal atingido.");
    const anterior = await tx.get(historico);
    const geracao = anterior.get("geracao") ?? 0;
    tx.set(contador,{...u,pedidos:[...u.pedidos,pedido.chave],reservadoMicrosUSD:u.reservadoMicrosUSD+reserva});
    return geracao;
  });
  const atual = obterHojeNoFuso({fuso:(await raiz.get()).get("fuso")}).slice(0,7);
  const {mensal} = await analisar(familiaId,uid,{mes:atual,anual:"nao"});
  const contexto:Contexto = {moeda:"BRL",meses:Object.keys(mensal).sort().map(mes=>{
    const {entradasCentavos,despesasCentavos,fluxoRealizadoCentavos} = mensal[mes]!;
    return {mes,entradasCentavos,despesasCentavos,fluxoRealizadoCentavos};
  })};
  await exigirPapel({familiaId,uid,papeisPermitidos:PAPEIS_QUE_LEEM,permissao:"ia"});
  const sinal = AbortSignal.timeout(10000);
  const resultado = await Promise.race([
    provedor.responder({pergunta:pedido.corpo.pergunta,contexto,sinal}),
    new Promise<never>((_,rejeitar)=>sinal.addEventListener("abort",()=>rejeitar(indisponivel()),{once:true})),
  ]).then(r=>resposta.parse(r)).catch(()=>{throw indisponivel()});
  if (resultado.custoMicrosUSD>reserva) throw indisponivel();
  return db.runTransaction(async tx=>{
    await verificar(tx);
    const u = uso.parse((await tx.get(contador)).data());
    const anterior = await tx.get(historico);
    const atualizado = {...u,tokens:u.tokens+resultado.tokens,custoMicrosUSD:u.custoMicrosUSD+resultado.custoMicrosUSD,
      reservadoMicrosUSD:u.reservadoMicrosUSD-reserva};
    tx.set(contador,atualizado);
    if ((anterior.get("geracao") ?? 0)!==versao) return estado(atualizado,[]);
    const itens = [...lerHistorico(lerDocumento(anterior)),{...resultado,data:new Date().toISOString(),
      provedor:provedor.nome,pergunta:pedido.corpo.pergunta,versao:pedido.corpo.versao}].slice(-10);
    gravarDocumento(tx,historico,{geracao:versao,resultado:itens});
    return estado(atualizado,itens);
  });
}
