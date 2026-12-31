import { useState } from "react";
import type { Plano } from "./PainelFinanceiro";
import { CampoDeValor } from "./CampoDeValor";
import { classes } from "../tema/classes";
import { formatarCentavos } from "../utilidades/dinheiro";
import { formatarNomeDoMes } from "../utilidades/datas";

export function CenariosDoPlano({meses,parcelas}:{meses:Plano["meses"];parcelas:Plano["parcelas"]}){
  const [inicio,definir]=useState(0);
  const [tipo,trocar]=useState("ferias");
  const [valor,alterar]=useState(0);
  const [extra,receber]=useState(0);
  const [compra,escolher]=useState("");
  const futuras=parcelas.filter(p=>p.vencimento.slice(0,7)>meses[inicio]!.mes && p.vencimento.slice(0,7)<=meses.at(-1)!.mes && p.aberta===true);
  const grupos=new Map(futuras.map(p=>[p.compraId,p]));
  const adiantar=tipo==="adiantar";
  const antecipadas=futuras.filter(p=>p.compraId===compra);
  const custo=antecipadas.reduce((s,p)=>s+p.valorCentavos,0);
  const recorrente=["aumento","reducao","mensal","demissao"].includes(tipo);
  const delta=adiantar?-custo:tipo==="ferias"?extra-valor:tipo==="aumento"?valor:-valor;
  return <details className={classes.cartao}>
    <summary className="cursor-pointer font-semibold">Simular renda, compras ou antecipação</summary>
    <div className="mt-3 grid gap-3">
      <p className={classes.ajudaDoCampo}>Prévia temporária. Não altera os lançamentos nem o calendário.</p>
      <label>O que vai mudar?
        <select className={classes.selecao+" w-full"} value={tipo} onChange={e=>{trocar(e.target.value);escolher("");alterar(0);receber(0)}}>
          <option value="ferias">Férias</option><option value="aumento">Aumento de salário</option>
          <option value="reducao">Redução de salário</option><option value="mensal">Nova despesa mensal</option>
          <option value="demissao">Demissão</option>
          <option value="unica">Compra à vista</option>
          <option value="adiantar">Antecipar parcelas</option>
        </select>
      </label>
      <label>{recorrente?"A partir de":"Mês"}
        <select className={classes.selecao+" w-full"} value={inicio} onChange={e=>{definir(Number(e.target.value));escolher("")}}>
          {meses.map((m,i)=><option key={m.mes} value={i}>{formatarNomeDoMes(m)}</option>)}
        </select>
      </label>
      {tipo==="ferias" && <label>Adicional líquido fora do salário previsto<CampoDeValor rotulo="Adicional de férias" centavos={extra} aoMudar={receber} tamanho="normal"/></label>}
      {adiantar ? <label>Parcelas futuras em faturas totalmente abertas
        <select className={classes.selecao+" w-full"} value={compra} onChange={e=>escolher(e.target.value)}>
          <option value="">{grupos.size?"Selecione a compra":"Sem parcelas elegíveis"}</option>
          {[...grupos].map(([id,p])=><option key={id} value={id}>{p.titulo??"Compra"} · {formatarCentavos(p.valorCentavos)} · até {formatarNomeDoMes({mes:p.vencimento.slice(0,7)})}</option>)}
        </select>
        <p className={classes.ajudaDoCampo}>Somente parcelas dentro da projeção, sem descontos. Nenhum pagamento será feito.</p>
      </label> : <label>{tipo==="demissao"?"Salário líquido mensal que deixará de entrar":tipo==="ferias"?"Gasto nas férias":tipo==="mensal"?"Valor por mês":recorrente?"Diferença mensal líquida":"Valor da despesa"}
        <CampoDeValor rotulo="Valor da simulação" centavos={valor} aoMudar={alterar} tamanho="normal"/>
      </label>}
      {(custo>0 || valor>0 || extra>0) && <div aria-live="polite">
        <p className="mb-2 text-sm">Saldo original → simulado · impacto inicial {formatarCentavos(delta)}{recorrente?" por mês":""}</p>
        {meses.slice(inicio).map((m,i)=>{
          const saldo=m.saldo+delta*(recorrente?i+1:1)+antecipadas.reduce((s,p)=>s+(p.vencimento.startsWith(m.mes)||p.vencimento.slice(0,7)<m.mes?p.valorCentavos:0),0);
          return <div key={m.mes} className="flex flex-wrap justify-between gap-1 border-t border-borda py-2 text-sm">
            {formatarNomeDoMes(m)} <span>{formatarCentavos(m.saldo)} →</span><strong className={saldo<0?classes.valorDeFalta:""}>{formatarCentavos(saldo)}</strong>
          </div>;
        })}
        <button className={classes.linkDeAcao} onClick={()=>{alterar(0);receber(0);escolher("")}}>Limpar simulação</button>
      </div>}
    </div>
  </details>;
}
