import { Fala } from "./Radical";
import { useState } from "react";
import { Link } from "react-router";
import { pode, useFatura, useLancamentos, useOperar, usePainel } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { deslocarMes } from "../utilidades/datas";
import { formatarCentavos as moeda } from "../utilidades/dinheiro";
import { estabelecimento } from "../utilidades/sugestoesImportacao";
import { detectarRecorrencias, type Item } from "../utilidades/recorrenciasImportadas";
import type { Movimento } from "../utilidades/importarExtrato";

type Props = { familiaId:string; mes:string; hoje:string; id:string; cartao:boolean; linhas:Movimento[] };

export function RecorrenciasImportadas(props:Props) {
  const [ativa,abrir] = useState(false);
  return <details onToggle={e=>abrir(e.currentTarget.open)} className="text-sm">
    <summary className="cursor-pointer py-3 font-semibold"><Fala tom="cartoes" normal="Caju · "/>Conferir cobranças mensais</summary>
    {ativa && <Comparar {...props}/>}
  </details>;
}

function Comparar(props:Props) {
  const {familiaId,mes,cartao,id} = props;
  const anterior = deslocarMes({mes,deslocamento:-1});
  const remoto = deslocarMes({mes,deslocamento:-2});
  const a = useFatura({familiaId,cartaoId:id,mes:anterior,enabled:cartao});
  const b = useFatura({familiaId,cartaoId:id,mes:remoto,enabled:cartao});
  const c = useLancamentos({familiaId,mes:anterior,enabled:!cartao});
  const d = useLancamentos({familiaId,mes:remoto,enabled:!cartao});
  const falha = (cartao?[a,b]:[c,d]).find(q=>q.error);
  if(falha) return <button onClick={()=>void falha.refetch()}>Tentar carregar histórico novamente</button>;
  const ultimos:Item[]|undefined = cartao?a.data?.itens:c.data;
  const antigos:Item[]|undefined = cartao?b.data?.itens:d.data;
  if(!ultimos || !antigos) return <p>Conferindo dois meses anteriores…</p>;
  const alertas=detectarRecorrencias(props,ultimos,antigos).map(({k,m,valores})=>{
    if(!valores) return <p key={k}>{m.titulo} · cobranças de mesmo valor. Confira possíveis duplicidades.</p>;
    const {base,anterior,variacao}=valores;
    return [<div key={k} className="grid gap-1 border-t border-borda py-3 break-words">
      <b>{m.titulo} · possível recorrência</b>
      <span>{moeda(base)} → {moeda(anterior)} → {moeda(Math.abs(m.valor))}</span>
      {variacao>0 && <p className={classes.situacaoAtencao}>Aumento de {moeda(variacao)} desde o mês anterior.</p>}
      {cartao?<Agendar {...props} movimento={m}/>:<Link className={classes.linkDeAcao} to="/fixos">Revisar contas fixas</Link>}
    </div>];
  });
  return <>{alertas.length?alertas:<p>Nenhuma recorrência identificada nos três meses.</p>}</>;
}

function Agendar({familiaId,id,hoje,movimento:m}:Props & {movimento:Movimento}) {
  const {familia}=useFamiliaAtual();
  const plano=usePainel(familiaId,"plano",true);
  const op=useOperar(familiaId);
  const mes=deslocarMes({mes:m.data.slice(0,7),deslocamento:1});
  const limite=new Date(Number(mes.slice(0,4)),Number(mes.slice(5)),0).getDate();
  const inicio=mes+"-"+String(Math.min(limite,Number(m.data.slice(8)))).padStart(2,"0");
  if(!pode(familia,"fixos")||!pode(familia,"comprar")||inicio<=hoje) return null;
  if(!plano.data || plano.error) return <p>Confira as assinaturas no cartão antes de agendar.</p>;
  if(op.isSuccess || plano.data.assinaturas.some(a=>a.cartaoId===id && estabelecimento(a.titulo)===estabelecimento(m.titulo)))
    return <p>Assinatura já cadastrada.</p>;
  return <><button type="button" className={classes.botaoSecundario} disabled={op.isPending || plano.isFetching}
    onClick={()=>op.mutate({acao:"assinatura",cartaoId:id,inicio,titulo:m.titulo,valorCentavos:Math.abs(m.valor),categoriaId:"assinaturas"})}>
    Agendar assinatura de {moeda(Math.abs(m.valor))} a partir de {inicio.split("-").reverse().join("/")}
  </button>{op.error && <p role="alert">{op.error.message}</p>}</>;
}
