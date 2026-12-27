import { conciliarFatura } from "../utilidades/conciliarFatura";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { useCartoes, useFatura } from "../api/financeiro";
import { chamarApi } from "../api/cliente";
import { classes } from "../tema/classes";
import { formatarCentavos as moeda } from "../utilidades/dinheiro";
import type { Movimento } from "../utilidades/importarExtrato";

type Linha = Movimento & {chave:string};
type Props = {
  linhas:Linha[]; familiaId:string; hoje:string; ofx:boolean; saldoOfx:number|null;
  ocupado:boolean; bloquear:(valor:boolean)=>void;
};

export function ImportarFatura(props:Props) {
  const cartoes = useCartoes({familiaId:props.familiaId});
  const [id, escolher] = useState("");
  const [mes, definir] = useState("");
  const [sinal, mudar] = useState(props.ofx ? "-" : "");
  const [iniciado, fixar] = useState(false);
  const cartao = cartoes.data?.find(c=>c.id===id);
  return <>
    <fieldset disabled={props.ocupado || iniciado} className={classes.cartao+" grid min-w-0 gap-3"}>
      <label>Cartão<select className={classes.selecao+" w-full"} value={id} onChange={e=>escolher(e.target.value)}>
        <option value="">Escolha o cartão</option>
        {cartoes.data?.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}
      </select></label>
      {cartoes.error && <button onClick={()=>void cartoes.refetch()}>Tentar carregar cartões novamente</button>}
      {cartoes.data?.length===0 && <Link to="/cartoes">Ver cartões</Link>}
      <label>Mês do fechamento<input type="month" className={classes.campo+" min-w-0"} value={mes}
        onChange={e=>definir(e.target.value)}/></label>
      {!props.ofx && <label>Como as compras aparecem no CSV?
        <select className={classes.selecao+" w-full"} value={sinal} onChange={e=>mudar(e.target.value)}>
          <option value="">Escolha o sinal</option><option value="+">Positivas (32,90)</option><option value="-">Negativas (-32,90)</option>
        </select></label>}
      <p className={classes.ajudaDoCampo}>Use uma fatura por arquivo. Cada linha selecionada entra uma vez nesse fechamento. Para compras parceladas, inclua só a parcela cobrada agora.</p>
    </fieldset>
    {cartao && /^\d{4}-(0[1-9]|1[012])$/.test(mes) && sinal &&
      <Conferir key={id+mes+sinal} {...props} id={id} mes={mes} nome={cartao.nome} negativo={sinal==="-"} iniciar={()=>fixar(true)}/>}
  </>;
}

function Conferir({id,mes,nome,negativo,linhas,saldoOfx,hoje,familiaId,ocupado,bloquear,iniciar}:Props & {
  id:string;mes:string;nome:string;negativo:boolean;iniciar:()=>void;
}) {
  const consulta = useFatura({familiaId,cartaoId:id,mes});
  const cache = useQueryClient();
  const [selecionadas,marcar] = useState<string[]>([]);
  const [feitas,registrar] = useState<string[]>([]);
  const [erro,avisar] = useState("");
  const [aceite,aceitar] = useState(false);
  const ativo = useRef(true);
  useEffect(()=>{ativo.current=true;return ()=>{ativo.current=false}},[]);
  const detalhe = consulta.data;
  if (consulta.error) return <button onClick={()=>void consulta.refetch()}>Falha ao consultar fatura. Tentar novamente</button>;
  if (!detalhe) return <p>Consultando fatura…</p>;
  const {fatura} = detalhe;
  const fechado = fatura.pagoCentavos>0 || fatura.roladoCentavos>0 || fatura.abertoCentavos<0;
  const revisao = conciliarFatura(linhas,negativo,detalhe,hoje,feitas);
  const lote = revisao.filter(r=>!r.motivo && selecionadas.includes(r.m.chave));
  const total = lote.reduce((s,r)=>s+r.valor,0);
  const liberado = aceite && !fechado && !ocupado && !consulta.isFetching && lote.length>0;
  async function salvar() {
    if (!liberado) return;
    iniciar();
    bloquear(true);
    aceitar(false);
    avisar("");
    let esperado = fatura.abertoCentavos;
    try {
      for (const {m,valor} of lote) {
        if (!ativo.current) break;
        await chamarApi({caminho:"/api/familias/"+familiaId+"/cartoes/"+id+"/compras",metodo:"POST",
          chaveDeIdempotencia:m.chave,corpo:{titulo:m.titulo,data:m.data,parcelas:1,valorCentavos:valor,
            primeiroFechamento:mes,saldoFaturaEsperadoCentavos:esperado}});
        esperado += valor;
        registrar(v=>[...v,m.chave]);
      }
    } catch(e) { avisar("Importação interrompida. Confira a fatura antes de continuar. "+(e as Error).message); }
    finally {
      marcar([]);
      try { await cache.invalidateQueries({queryKey:["familia",familiaId]}); }
      finally { bloquear(false); }
    }
  }
  return <section className={classes.cartao+" grid gap-3"}>
    <h2 className={classes.tituloDaSecao}>{nome} · {mes.split("-").reverse().join("/")}</h2>
    <Link to={"/cartoes/"+id+"?mes="+mes} className={classes.linkDeAcao}>Conferir fatura · {moeda(fatura.abertoCentavos)} em aberto</Link>
    {fechado && <p role="alert">Esta fatura tem pagamento, crédito excedente ou saldo transferido. Importação bloqueada.</p>}
    {feitas.length>0 && <p role="status">{feitas.length} compras importadas</p>}
    <fieldset className="grid gap-3 min-w-0" disabled={ocupado || fechado || consulta.isFetching}>
      <div className="flex flex-wrap gap-3">
        <button className={classes.linkDeAcao} onClick={()=>{marcar(revisao.filter(r=>!r.motivo&&!r.parecida).map(r=>r.m.chave));aceitar(false)}}>Selecionar sem alertas</button>
        <button className={classes.linkDeAcao} onClick={()=>{marcar([]);aceitar(false)}}>Limpar</button>
      </div>
      {revisao.map(({m,motivo,parecida})=><label key={m.chave} className="flex items-start gap-3 border-t border-borda pt-3 text-sm">
        <input type="checkbox" disabled={!!motivo} checked={!motivo && selecionadas.includes(m.chave)}
          onChange={e=>{aceitar(false);marcar(e.target.checked?[...selecionadas,m.chave]:selecionadas.filter(k=>k!==m.chave))}}/>
        <span className="min-w-0 break-words">{m.titulo} · {moeda(m.valor)}<br/>{m.data.split("-").reverse().join("/")}
          {motivo?" · "+motivo:parecida?" · Mesmo valor na fatura. Confira antes de marcar.":""}</span>
      </label>)}
      <strong>{lote.length} compras · {moeda(total)}</strong>
      <p>Em aberto após importar · {moeda(fatura.abertoCentavos+total)}</p>
      {saldoOfx!==null && <aside className="grid gap-1 text-sm">
        <b>Saldo informado no OFX · {moeda(saldoOfx)}</b>
        {saldoOfx<=0 && fatura.abertoCentavos+total!==-saldoOfx &&
          <p role="status">Diferença de {moeda(Math.abs(fatura.abertoCentavos+total+saldoOfx))} em relação ao saldo devedor do arquivo. Confira pagamentos e créditos antes de confirmar.</p>}
      </aside>}
      <p className={classes.ajudaDoCampo}>Pagamentos e créditos ficam de fora. Um pagamento pode se referir a outra fatura. Confira no banco antes de dar baixa.</p>
      <label className="text-sm"><input type="checkbox" checked={aceite} disabled={!lote.length} onChange={e=>aceitar(e.target.checked)}/> Conferi o sinal e o fechamento. As compras não estão incluídas em saldo anterior ou outra fatura.</label>
      <button className={classes.botaoPrimario} disabled={!liberado} onClick={()=>void salvar()}>{ocupado?"Importando…":"Importar compras"}</button>
    </fieldset>
    {erro && <p role="alert">{erro}</p>}
  </section>;
}
