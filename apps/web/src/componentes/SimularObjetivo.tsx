import { useState } from "react";
import { useFamiliaAtual } from "../contexto/familia";
import { usePainel,type Meta } from "../api/financeiro";
import { classes } from "../tema/classes";
import { formatarCentavos as moeda } from "../utilidades/dinheiro";
import { formatarNomeDoMes } from "../utilidades/datas";
import { CampoDeValor } from "./CampoDeValor";

export function SimularObjetivo({metas}:{metas:Meta[]}) {
  const {familia}=useFamiliaAtual();
  const {data}=usePainel(familia.id,"plano",true);
  const [id,selecionar]=useState("Viagem");
  const [preco,definir]=useState(0);
  const [aporte,guardar]=useState(0);
  const [prazo,alterar]=useState(6);
  const [total,financiar]=useState(0);
  const [extra,gastar]=useState(0);
  const livres=metas.filter(m=>m.situacao==="ativa" && !m.prazoMes);
  const meta=livres.find(m=>m.id===id);
  const alvo=meta?.faltaCentavos??preco;
  if(!data) return null;
  const meses=data.meses;
  const nome=(i:number)=>meses[i]?formatarNomeDoMes(meses[i]!):"além dos 12 meses";
  const saldos=meses.map(m=>m.saldo);
  // A sobra deve continuar disponível nos meses seguintes, inclusive após as metas.
  const folgas=saldos.map((_,i)=>Math.min(...saldos.slice(i)));
  const hoje=Math.min(data.livreCentavos,folgas[0]!);
  const quando=folgas.findIndex(v=>v>=alvo);
  const mensal=Math.ceil(alvo/prazo);
  let acumulado=0;
  const evolucao=meses.map((_,i)=>{
    acumulado+=Math.max(0,Math.min(aporte||mensal,alvo-acumulado,folgas[i]!-acumulado));
    return acumulado;
  });
  const fim=evolucao.findIndex(v=>v>=alvo);
  const inicio=meses.findIndex((_,i)=>saldos.slice(i).every((s,j)=>s>=extra*(j+1)));
  const parcelas=total||alvo;
  const risco=saldos.findIndex((s,i)=>s<Math.floor(parcelas/prazo)*Math.min(i+1,prazo)+Math.min(i+1,parcelas%prazo));
  const impacto=saldos.findIndex(s=>s<alvo);
  const afetadas=metas.filter(m=>m.situacao==="ativa" && m.prazoMes && m.prazoMes>=meses[0]!.mes && m.prazoMes<=meses.at(-1)!.mes);
  const reservadas=meses.reduce((s,m)=>s+m.metas,0);
  const campo=(label:string,v:number,f:(n:number)=>void)=><label>{label}
    <CampoDeValor rotulo={label} tamanho="normal" centavos={v} aoMudar={f}/>
  </label>;
  return <details className={classes.cartao}>
    <summary className="cursor-pointer py-2 font-bold">Simular um objetivo</summary>
    <div className="grid min-w-0 gap-3 text-sm">
      <label>O que quer planejar?
        <select className={classes.selecao+" w-full"} value={id} onChange={e=>{selecionar(e.target.value);guardar(0);definir(0);financiar(0);gastar(0)}}>
          {["Viagem","Carro","Imóvel","Outro objetivo"].map(n=><option key={n}>{n}</option>)}
          {livres.map(m=><option key={m.id} value={m.id}>{m.nome} · saldo restante</option>)}
        </select>
      </label>
      {meta?<p>Guardado {moeda(meta.guardadoCentavos)} · faltam {moeda(alvo)}</p>:campo("Valor do objetivo",preco,definir)}
      <label>Prazo a partir deste mês<select className={classes.selecao+" w-full"} value={prazo} onChange={e=>alterar(Number(e.target.value))}>
        {meses.map((m,i)=><option key={m.mes} value={i+1}>{nome(i)} · {i+1} {i?"meses":"mês"}</option>)}
      </select></label>
      {alvo>0 && <>
        <strong>Para atingir o alvo · {moeda(mensal)} por mês</strong>
        {campo("Quanto pretende guardar por mês (opcional)",aporte,guardar)}
        <p role="status">Com aportes de até {moeda(aporte||mensal)}, você pode chegar a {moeda((meta?.guardadoCentavos??0)+evolucao[prazo-1]!)} em {nome(prazo-1)}. {fim<0?"O alvo fica além da projeção.":"Alvo atingido em "+nome(fim)+"."}</p>
        <details><summary className="cursor-pointer py-2">Evolução mês a mês</summary>
          {evolucao.map((v,i)=><div key={i} className="flex justify-between gap-2 py-1"><span>{nome(i)}</span><b>{moeda(v+(meta?.guardadoCentavos??0))}</b></div>)}
        </details>
        {!meta?.reservaEmergencia && <>
          <p><b>À vista agora</b> · {hoje>=alvo?"Cabe no saldo livre e nas projeções.":"Faltam "+moeda(alvo-hoje)+" para manter os compromissos."}</p>
          <p><b>Esperar</b> · {quando<0?"Sem folga suficiente nos próximos 12 meses.":"Há folga no fim de "+nome(quando)+"."}</p>
          {campo("Total financiado com juros (opcional)",total,financiar)}
          <p><b>{prazo}x de aproximadamente {moeda(Math.round(parcelas/prazo))}</b> · {total?"Diferença de "+moeda(total-alvo)+" no total.":"Hipótese sem juros."} {risco<0?"Cabe nos saldos de fim de mês.":"Saldo negativo em "+nome(risco)+"."}</p>
          {campo("Nova despesa mensal independente (opcional)",extra,gastar)}
          {extra>0 && <p>Primeiro mês com folga até o fim da projeção · {inicio<0?"nenhum":nome(inicio)}.</p>}
        </>}
        <p>Aportes de outras metas já previstos · {moeda(reservadas)}.</p>
        {!meta?.reservaEmergencia && impacto>=0 && reservadas>0 && <p className={classes.situacaoAtencao}>
          Se antecipar a compra e mantiver os aportes, faltariam {moeda(alvo-saldos[impacto]!)} em {nome(impacto)}.
          {afetadas.length>0 && " Metas no período · "+afetadas.map(m=>m.nome).join(", ")}
        </p>}
      </>}
      <p className={classes.ajudaDoCampo}>Prévia de 12 meses, sem gravar. Cada opção usa os saldos previstos separadamente, sem resgatar reservas. Parcelas começam neste mês. Confira os vencimentos antes de contratar.</p>
    </div>
  </details>;
}
