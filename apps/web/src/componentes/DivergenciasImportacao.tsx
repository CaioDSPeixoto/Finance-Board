import { useState } from "react";
import { formatarCentavos as moeda } from "../utilidades/dinheiro";
import { classes } from "../tema/classes";

type Props={ofx:number|null; previsto:number; cartao?:boolean; avisos:string[]};

export function DivergenciasImportacao({ofx,previsto,cartao,avisos}:Props) {
  const [texto,editar]=useState("");
  const valido=/^-?\d{1,9}([,.]\d{1,2})?$/.test(texto.trim());
  const alvo=ofx!==null ? (cartao?-ofx:ofx) : valido?Math.round(Number(texto.replace(",","."))*100):null;
  const diferenca=alvo===null?null:previsto-alvo;
  const quantidade=avisos.length+(diferenca?1:0);
  const grupos=new Map<string,number>();
  for(const aviso of avisos) grupos.set(aviso,(grupos.get(aviso)??0)+1);
  return <details className="text-sm border border-borda rounded-xl p-3">
    <summary className="cursor-pointer font-semibold">Conferência · {quantidade===1?"1 alerta":quantidade+" alertas"}
      {!!diferenca && <span className={classes.situacaoAtencao}> · diferença de {moeda(Math.abs(diferenca))}</span>}
    </summary>
    <div className="grid gap-2 pt-2">
      {ofx===null?<label>{cartao?"Total em aberto":"Saldo final"} no arquivo (opcional)
        <input className={classes.campo} value={texto} inputMode="text" placeholder="0,00" onChange={e=>editar(e.target.value)}/>
        {texto&&!valido && <span>Use reais e centavos sem separador de milhar.</span>}
      </label>:<span>Saldo no OFX · {moeda(ofx)}</span>}
      <p>{cartao?"Fatura em aberto":"Saldo da conta"} após a seleção · {moeda(previsto)}</p>
      {diferenca!==null && <p>{diferenca===0?"Valores coincidem.":moeda(Math.abs(diferenca))+(diferenca>0?" acima":" abaixo")+" do valor de referência."}</p>}
      <p>{cartao?"Confira créditos e pagamentos na fatura atual e na anterior.":"Compare a mesma data de corte. A seleção inclui só o mês exibido."}</p>
      {[...grupos].map(([msg,n])=><p key={msg}>{n} × {msg}</p>)}
    </div>
  </details>;
}
