import { useState } from "react";
import type { Plano } from "./PainelFinanceiro";
import { CampoDeValor } from "./CampoDeValor";
import { classes } from "../tema/classes";
import { formatarCentavos } from "../utilidades/dinheiro";
import { formatarNomeDoMes } from "../utilidades/datas";

export function CenariosDoPlano({meses}:{meses:Plano["meses"]}){
  const [inicio,definir]=useState(0);
  const [tipo,trocar]=useState("ferias");
  const [valor,alterar]=useState(0);
  const [extra,receber]=useState(0);
  const recorrente=["aumento","reducao","mensal"].includes(tipo);
  const delta=tipo==="ferias"?extra-valor:tipo==="aumento"?valor:-valor;
  return <details className={classes.cartao}>
    <summary className="cursor-pointer font-semibold">Simular férias, salário ou despesas</summary>
    <div className="mt-3 grid gap-3">
      <p className={classes.ajudaDoCampo}>Prévia temporária. Não altera os lançamentos nem o calendário.</p>
      <label>O que vai mudar?
        <select className={classes.selecao+" w-full"} value={tipo} onChange={e=>{trocar(e.target.value);alterar(0);receber(0)}}>
          <option value="ferias">Férias</option><option value="aumento">Aumento de salário</option>
          <option value="reducao">Redução de salário</option><option value="mensal">Nova despesa mensal</option>
          <option value="unica">Despesa única</option>
        </select>
      </label>
      <label>{recorrente?"A partir de":"Mês"}
        <select className={classes.selecao+" w-full"} value={inicio} onChange={e=>definir(Number(e.target.value))}>
          {meses.map((m,i)=><option key={m.mes} value={i}>{formatarNomeDoMes(m)}</option>)}
        </select>
      </label>
      {tipo==="ferias" && <label>Adicional líquido fora do salário previsto<CampoDeValor rotulo="Adicional de férias" centavos={extra} aoMudar={receber} tamanho="normal"/></label>}
      <label>{tipo==="ferias"?"Gasto nas férias":tipo==="mensal"?"Valor por mês":recorrente?"Diferença mensal líquida":"Valor da despesa"}
        <CampoDeValor rotulo="Valor da simulação" centavos={valor} aoMudar={alterar} tamanho="normal"/>
      </label>
      {(valor>0 || extra>0) && <div aria-live="polite">
        <p className="mb-2 text-sm">Saldo final com a mudança · impacto {formatarCentavos(delta)}{recorrente?" por mês":""}</p>
        {meses.slice(inicio).map((m,i)=>{
          const saldo=m.saldo+delta*(recorrente?i+1:1);
          return <div key={m.mes} className="flex flex-wrap justify-between gap-1 border-t border-borda py-2 text-sm">
            {formatarNomeDoMes(m)}<strong className={saldo<0?classes.valorDeFalta:""}>{formatarCentavos(saldo)}</strong>
          </div>;
        })}
        <button className={classes.linkDeAcao} onClick={()=>{alterar(0);receber(0)}}>Limpar simulação</button>
      </div>}
    </div>
  </details>;
}
