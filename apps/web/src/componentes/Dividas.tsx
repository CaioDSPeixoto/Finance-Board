import { useState } from "react";
import { useValoresOcultos } from "../api/usuario";
import { classes } from "../tema/classes";
import { CampoDeValor } from "./CampoDeValor";
import { moeda } from "./PainelFinanceiro";

type Divida = { saldo:number; minimo:number; taxa:string };
const nova = ():Divida => ({saldo:0,minimo:0,taxa:""});

function quitar(lista:Divida[], extra:number, jurosPrimeiro:boolean) {
  const contas = lista.map((d,i)=>({...d,i,taxa:Number(d.taxa.replace(",","."))}));
  const verba = contas.reduce((s,d)=>s+d.minimo,extra);
  let juros = 0;
  const ordem:number[] = [];
  for (let mes=1; mes<=600; mes++) {
    let disponivel = verba;
    const abertas = contas.filter(d=>d.saldo>0);
    for (const d of abertas) {
      const custo = Math.round(d.saldo*d.taxa/100);
      juros += custo;
      d.saldo += custo;
      if (!Number.isSafeInteger(d.saldo) || !Number.isSafeInteger(juros)) return null;
      const pago = Math.min(d.minimo,d.saldo);
      disponivel -= pago;
      d.saldo -= pago;
    }
    abertas.sort((a,b)=>jurosPrimeiro ? b.taxa-a.taxa || a.saldo-b.saldo : a.saldo-b.saldo || b.taxa-a.taxa);
    for (const d of abertas) {
      const pago = Math.min(disponivel,d.saldo);
      d.saldo -= pago;
      disponivel -= pago;
      if (!d.saldo) ordem.push(d.i+1);
    }
    if (ordem.length===lista.length) return {mes,juros,ordem};
  }
  return null;
}

export function Dividas() {
  const [lista,definir] = useState([nova(),nova()]);
  const [extra,mudar] = useState(0);
  const oculto = useValoresOcultos();
  if (oculto) return <p>Mostre os valores para simular dívidas.</p>;
  const valido = lista.every(d=>d.saldo>0 && d.minimo<=d.saldo && /^\d{1,3}([.,]\d{1,4})?$/.test(d.taxa) && Number(d.taxa.replace(",","."))<=100)
    && (extra>0 || lista.some(d=>d.minimo>0));
  const estrategias = valido ? [quitar(lista,extra,true),quitar(lista,extra,false)] : [];
  const diferenca = estrategias[0] && estrategias[1] ? estrategias[0].juros-estrategias[1].juros : null;
  return <>
    <h2 className={classes.tituloDaSecao}>Simular quitação</h2>
    <p className={classes.ajudaDoCampo}>Use os saldos atuais e mínimos mensais. A simulação é temporária e não efetua pagamentos.</p>
    {lista.map((d,i)=>{
      const alterar = (mudanca:Partial<Divida>)=>definir(lista.map((item,j)=>j===i?{...item,...mudanca}:item));
      return <fieldset key={i} className={classes.cartao}>
        <legend className="font-semibold">Dívida {i+1}</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <label>Saldo devedor<CampoDeValor rotulo={"Saldo da dívida "+(i+1)} tamanho="normal" centavos={d.saldo} aoMudar={saldo=>alterar({saldo})}/></label>
          <label>Mínimo mensal<CampoDeValor rotulo={"Mínimo da dívida "+(i+1)} tamanho="normal" centavos={d.minimo} aoMudar={minimo=>alterar({minimo})}/></label>
          <label>Juros ao mês (%)<input className={classes.campo} aria-label={"Juros da dívida "+(i+1)} inputMode="decimal" value={d.taxa} onChange={e=>alterar({taxa:e.target.value})}/></label>
        </div>
        {lista.length>1 && <button className={classes.linkDeAcao} onClick={()=>definir(lista.filter((_,j)=>j!==i))}>Remover dívida {i+1}</button>}
      </fieldset>;
    })}
    {lista.length<10 && <button className={classes.botaoSecundario} onClick={()=>definir([...lista,nova()])}>Adicionar dívida</button>}
    <label>Extra mensal além dos mínimos<CampoDeValor rotulo="Extra mensal" tamanho="normal" centavos={extra} aoMudar={mudar}/></label>
    <p>Pagamento mensal disponível · {moeda(lista.reduce((s,d)=>s+d.minimo,extra))}</p>
    {!valido && <p>Informe saldos positivos, mínimos até o saldo, juros de 0 a 100% e algum pagamento mensal.</p>}
    {estrategias.map((r,i)=><section key={i} className={classes.cartao}>
      <h3 className="font-semibold">{i?"Menor saldo primeiro":"Maior taxa primeiro"}</h3>
      {r ? <><p>Prazo em meses · {r.mes}</p><p>Juros totais · {moeda(r.juros)}</p><p>Ordem de quitação · {r.ordem.join(" → ")}</p></> :
        <p>Sem quitação calculável em 600 meses. Revise os juros e o pagamento.</p>}
    </section>)}
    {diferenca!==null && <p role="status">{diferenca===0?"As duas opções têm o mesmo custo em juros.":<>Priorizar {diferenca<0?"a maior taxa":"o menor saldo"} poupa {moeda(Math.abs(diferenca))} em juros.</>}</p>}
    <p className={classes.ajudaDoCampo}>Juros mensais antes do pagamento, mínimos fixos e verba liberada reaproveitada nas demais dívidas. Sem novas compras, tarifas ou multas.</p>
  </>;
}
