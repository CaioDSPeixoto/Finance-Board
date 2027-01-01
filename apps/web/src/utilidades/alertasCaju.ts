import type { components } from "../api/tipos-gerados";
import { formatarCentavos as moeda } from "./dinheiro";
import { formatarDataCurta, formatarNomeDoMes } from "./datas";

type Plano=components["schemas"]["Plano"];
type Resumo=components["schemas"]["Resumo"];
type Alerta={texto:string;mes:string;risco:boolean};

export function ateEntrada(saldo:number,entradas:string[],saidas:{data:string;valorCentavos:number}[]){
  const data=[...entradas].sort()[0];
  if(!data) return;
  const falta=saidas.reduce((s,p)=>s+(p.data<data?p.valorCentavos:0),0)-saldo;
  if(falta>0) return "Podem faltar "+moeda(falta)+" antes da entrada prevista em "+formatarDataCurta({data})+". Confira o que vence antes.";
}

// O resumo já descontou o mês corrente. Só protegemos vencimentos da janela
// de sete dias que atravessaram a virada e antecedem a próxima entrada.
export function protegerVirada(r:Resumo){
  const entrada=r.proximosVencimentos.filter(l=>l.tipo==="entrada" && l.abertoCentavos>0)
    .map(l=>l.vencimento).sort()[0];
  const depois=(data:string)=>data.slice(0,7)>r.mes.mes && (!entrada || data<entrada);
  const contas=r.proximosVencimentos.reduce((s,l)=>s+(l.tipo==="despesa" && depois(l.vencimento)?l.abertoCentavos:0),0);
  return contas+r.faturasAPagar.reduce((s,f)=>s+(depois(f.vencimento)?f.abertoCentavos:0),0);
}

export function avisoInicio(r:Resumo){
  return ateEntrada(r.saldoDisponivelCentavos,
    r.proximosVencimentos.filter(l=>l.tipo==="entrada" && l.abertoCentavos>0).map(l=>l.vencimento),
    [{data:r.hoje,valorCentavos:r.vencidos.totalCentavos},
      ...r.proximosVencimentos.filter(l=>l.tipo==="despesa").map(l=>({data:l.vencimento,valorCentavos:l.abertoCentavos})),
      ...r.faturasAPagar.filter(f=>f.vencimento>=r.hoje).map(f=>({data:f.vencimento,valorCentavos:f.abertoCentavos}))]);
}

export function alertasCaju(p:Plano){
  const avisos:Alerta[]=[];
  const atual=p.meses[0]!;
  const texto=ateEntrada(p.livreCentavos+atual.comprometidoCentavos,p.recebimentos.map(e=>e.data),p.compromissos);
  if(texto) avisos.push({texto,mes:atual.mes,risco:true});
  const base=p.despesasAnterioresCentavos;
  if(base && atual.despesas>=base*1.2 && atual.despesas-base>=5000)
    avisos.push({texto:"As saídas previstas superam o mês anterior em "+moeda(atual.despesas-base)+". Confira quais despesas mudaram.",mes:atual.mes,risco:true});
  for(const a of p.assinaturas){
    const anterior=a.anteriorCentavos;
    if(!a.pausada && anterior && anterior<a.valorCentavos)
      avisos.push({texto:a.titulo+" passou de "+moeda(anterior)+" para "+moeda(a.valorCentavos)+" por mês.",mes:atual.mes,risco:false});
  }
  for(const m of p.meses){
    const fim=p.parcelas.filter(l=>l.aberta===true && l.numero===l.total && l.vencimento.startsWith(m.mes));
    if(!fim.length) continue;
    const soma=fim.reduce((s,l)=>s+l.valorCentavos,0);
    avisos.push({mes:m.mes,risco:false,texto:"Em "+formatarNomeDoMes(m)+(fim.length===1?" termina 1 parcelamento":" terminam "+fim.length+" parcelamentos")+". Redução mensal após a quitação de "+moeda(soma)+"."});
  }
  return avisos;
}
