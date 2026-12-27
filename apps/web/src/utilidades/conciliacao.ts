import type { Lancamento } from "../api/financeiro";
import type { Movimento } from "./importarExtrato";

const normalizar = (s:string)=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();

export function conciliar(itens:Movimento[], contaId:string, lancamentos:Lancamento[],
  extrato:{data:string;valorCentavos:number}[], hoje:string) {
  const repetidos = new Map<string,number>();
  const identificadores = (m:Movimento)=>[m.data+"/"+m.valor,...(m.referencia?["ofx/"+m.referencia]:[])];
  for (const m of itens) for (const k of identificadores(m)) repetidos.set(k,(repetidos.get(k)??0)+1);
  const registrados = new Set(extrato.map(e=>e.data+"/"+e.valorCentavos));
  const abertos = lancamentos.filter(l=>l.revisao && !l.quitado && !l.valorEstimado && !l.metaId &&
    (!l.contaId || l.contaId===contaId));
  const linhas = itens.map(m=>{
    const especial = /fatura|transfer[eê]ncia|estorno|saldo anterior|saldo inicial/i.test(m.titulo);
    const aviso = m.data>hoje ? "Data futura" : registrados.has(m.data+"/"+m.valor) ? "Possível duplicidade na conta" :
      identificadores(m).some(k=>repetidos.get(k)!>1) ? "Repetido no arquivo" : especial ? "Revisar tipo" : "";
    const opcoes = especial || m.data>hoje ? [] : abertos.filter(l=>
      l.tipo===(m.valor>0?"entrada":"despesa") && l.abertoCentavos===Math.abs(m.valor) &&
      Math.abs(Date.parse(l.vencimento)-Date.parse(m.data))<=3*86400000);
    const unico = opcoes.length===1 ? opcoes[0] : undefined;
    const exato = !aviso && unico && unico.vencimento===m.data && unico.contaId===contaId &&
      normalizar(m.titulo) && normalizar(m.titulo)===normalizar(unico.titulo??"") ? unico : undefined;
    return {aviso,opcoes,exato};
  });
  return linhas;
}
