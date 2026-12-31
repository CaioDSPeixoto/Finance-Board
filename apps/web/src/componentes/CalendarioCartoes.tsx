import { useState } from "react";
import { Link } from "react-router";
import type { Cartao } from "../api/financeiro";
import { classes } from "../tema/classes";
import { datasDaFatura,mesDoFechamento } from "../utilidades/cicloFatura";
import { deslocarMes,formatarDataCurta,somarDias } from "../utilidades/datas";
import { NavegacaoMensal } from "./NavegacaoMensal";

export function CalendarioCartoes({cartoes,hoje}:{cartoes:Cartao[];hoje:string}) {
  const atual=hoje.slice(0,7);
  const [mes,setMes]=useState(atual);
  const eventos=cartoes.flatMap(c=>{
    const anterior=deslocarMes({mes,deslocamento:-1});
    const ciclo=mesDoFechamento(mes,c);
    const evento=(data:string,texto:string,fatura:string)=>({data,texto,fatura,c});
    return [
      evento(datasDaFatura(mes,c).fechamento,"Fecha",mes),
      evento(datasDaFatura(ciclo,c).vencimento,"Vence",ciclo),
      ...[anterior,mes].map(m=>evento(somarDias({data:datasDaFatura(m,c).fechamento,dias:1}),"Melhor dia para comprar",deslocarMes({mes:m,deslocamento:1})))
    ];
  }).filter(e=>e.data.startsWith(mes)).sort((a,b)=>a.data.localeCompare(b.data));
  return <details className={classes.cartao}>
    <summary className="cursor-pointer font-semibold">Calendário dos cartões</summary>
    <NavegacaoMensal mes={mes} mesAtual={atual} setMes={setMes}/>
    {eventos.map(({data,texto,fatura,c})=><Link key={data+c.id+texto} className="flex gap-3 py-2 text-sm" to={"/cartoes/"+c.id+"?mes="+fatura}>
      <strong>{formatarDataCurta({data})}</strong><span>{c.nome} · {texto}{data===hoje?" · hoje":""}</span>
    </Link>)}
    <p className="text-xs">Para ganhar prazo, prefira o dia após o fechamento estimado. Confirme no banco antes de comprar.</p>
  </details>;
}
