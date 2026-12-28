import { estabelecimento } from "./sugestoesImportacao";
import { ehPagamento, lerParcela } from "./conciliarFatura";
import type { Movimento } from "./importarExtrato";

type Props = { familiaId:string; mes:string; hoje:string; id:string; cartao:boolean; linhas:Movimento[] };
export type Item = {titulo:string|null;valorCentavos:number;tipo:string;parcelaTotal?:number|null;contaId?:string|null};

export function detectarRecorrencias(props:Props,ultimos:Item[],antigos:Item[]) {
  const {cartao,id}=props;
  const nomes = new Map<string,Movimento[]>();
  for(const m of props.linhas) {
    if(ehPagamento(m)||lerParcela(m.titulo)||/\bparcela\s+\d+/i.test(m.titulo)||m.data>props.hoje) continue;
    const k=estabelecimento(m.titulo);
    if(k) nomes.set(k,[...(nomes.get(k)??[]),m]);
  }
  return [...nomes].flatMap<{k:string;m:Movimento;valores?:{base:number;anterior:number;variacao:number}}>(([k,movs])=>{
    const buscar=(lista:Item[])=>lista.filter(i=>i.tipo==="despesa" && (i.parcelaTotal??1)<=1 &&
      (cartao || i.contaId===id) && estabelecimento(i.titulo??"")===k);
    const mesAnterior=buscar(ultimos), base=buscar(antigos);
    const m=movs[0]!;
    if(movs.length>1) return new Set(movs.map(i=>Math.abs(i.valor))).size<movs.length
      ? [{k,m}] : [];
    if(mesAnterior.length!==1 || base.length!==1) return [];
    const anterior=mesAnterior[0]!.valorCentavos;
    const variacao=Math.abs(m.valor)-anterior;
    return [{k,m,valores:{base:base[0]!.valorCentavos,anterior,variacao}}];
  });
}
