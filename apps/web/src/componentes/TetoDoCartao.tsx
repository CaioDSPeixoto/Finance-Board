import { useState } from "react";
import { pode, useOperar, usePainel } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarCentavos } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";
import { ValorProtegido } from "./ValorProtegido";

function dinheiro(valor: number) { return <ValorProtegido>{formatarCentavos(valor)}</ValorProtegido>; }

export function TetoDoCartao({id}:{id:string|null}) {
  const {familia}=useFamiliaAtual();
  const plano=usePainel(familia.id,"plano",true);
  if(plano.error) return <button onClick={()=>void plano.refetch()}>Recarregar teto mensal</button>;
  if(!plano.data) return <p role="status">Carregando teto…</p>;
  const atual=plano.data.tetos.find(t=>t.cartaoId===id);
  if(!atual?.valorCentavos && !pode(familia,"tetos")) return null;
  return <section className={classes.cartao}>
    <Teto key={String(id)+":"+atual?.valorCentavos+":"+atual?.alerta} id={id} nome={id?"Teto mensal":"Teto geral dos cartões"} inicial={atual?.valorCentavos??0} percentual={atual?.alerta??80}/>
    {!!atual?.valorCentavos && <p>Uso neste mês · {dinheiro(atual.usado)}</p>}
  </section>;
}

function Teto({ nome,id,inicial,percentual }: {nome:string;id:string|null;inicial:number;percentual:number}) {
  const { familia, mostrarAviso } = useFamiliaAtual();
  const textos = useTextos();
  const t = textos.gestao;
  const [valorCentavos, mudar] = useState(inicial);
  const [alerta, avisar] = useState(percentual);
  const op = useOperar(familia.id);
  const resumo = <><ValorProtegido>{nome}</ValorProtegido> · {inicial?dinheiro(inicial):"Definir"}</>;
  if (!pode(familia,"tetos")) return <p>{resumo}</p>;
  return <details>
    <summary className="cursor-pointer py-3">{resumo}</summary>
    <div className="grid gap-2 pt-2">
      <p className={classes.ajudaDoCampo}>Use zero para desativar. O teto gera um aviso e não bloqueia compras.</p>
      <label>{t.teto}<CampoDeValor centavos={valorCentavos} aoMudar={mudar} tamanho="normal" /></label>
      <label>{t.alerta}<input type="number" className={classes.campo} min={1} max={100} value={alerta} onChange={e => avisar(Number(e.target.value))} /></label>
      <button className={classes.botaoSecundario} type="button" disabled={op.isPending || (inicial === valorCentavos && percentual === alerta) || alerta < 1 || alerta > 100 || !Number.isInteger(alerta)}
        onClick={() => op.mutate({acao:"tetos",cartaoId:id,valorCentavos,alerta}, {onSuccess:() => mostrarAviso({texto:t.salvo})})}>{textos.geral.salvar}</button>
      {op.error && <p role="alert">{op.error.message}</p>}
    </div>
  </details>;
}
