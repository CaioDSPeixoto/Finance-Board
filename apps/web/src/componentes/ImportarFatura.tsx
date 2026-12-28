import { datasDaFatura,mesDoFechamento } from "../utilidades/cicloFatura";
import { DivergenciasImportacao } from "../componentes/DivergenciasImportacao";
import { RecorrenciasImportadas } from "../componentes/RecorrenciasImportadas";
import { useCategoriasImportadas } from "../componentes/CategoriasImportadas";
import { deslocarMes } from "../utilidades/datas";
import { PagamentosImportados } from "./PagamentosImportados";
import { ehPagamento, conciliarFatura, compraImportada } from "../utilidades/conciliarFatura";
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
  arquivo:string; linhas:Linha[]; familiaId:string; hoje:string; ofx:boolean; saldoOfx:number|null;
  ocupado:boolean; bloquear:(valor:boolean)=>void;
};

export function ImportarFatura(props:Props) {
  const cartoes = useCartoes({familiaId:props.familiaId});
  const [manual, escolher] = useState<string>();
  const normalizar=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
  const arquivo=normalizar(props.arquivo);
  const candidatos=cartoes.data?.filter(c=>[c.nome,c.emissor].some(n=>n && normalizar(n).length>=3 && arquivo.includes(normalizar(n))));
  const sugestao=cartoes.data?.length===1?cartoes.data[0]:candidatos?.length===1?candidatos[0]:undefined;
  const id=manual??sugestao?.id??"";
  const [vencimento, definir] = useState("");
  const [sinal, mudar] = useState(props.ofx ? "-" : "");
  const [iniciado, fixar] = useState(false);
  const cartao = cartoes.data?.find(c=>c.id===id);
  const dataArquivo=props.arquivo.match(/20\d{2}-(?:0[1-9]|1[0-2])-[0-3]\d/)?.[0];
  const sugerido=cartao && dataArquivo?mesDoFechamento(dataArquivo.slice(0,7),cartao):"";
  const mes=cartao && vencimento?mesDoFechamento(vencimento,cartao):"";
  const exemplos=props.linhas.filter(l=>!ehPagamento(l));
  const amostra=sinal?[...exemplos.filter(l=>(l.valor<0)===(sinal==="-")).slice(0,2),...exemplos.filter(l=>(l.valor<0)!==(sinal==="-")).slice(0,1)]:exemplos.slice(0,3);
  return <>
    <fieldset disabled={props.ocupado || iniciado} className={classes.cartao+" grid min-w-0 gap-3"}>
      {manual===undefined && sugestao && <p className={classes.ajudaDoCampo}>Cartão sugerido. Confira antes de importar.</p>}
      <label>Cartão<select className={classes.selecao+" w-full"} value={id} onChange={e=>{escolher(e.target.value);definir("")}}>
        <option value="">Escolha o cartão</option>
        {cartoes.data?.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}
      </select></label>
      {cartoes.error && <button onClick={()=>void cartoes.refetch()}>Tentar carregar cartões novamente</button>}
      {cartoes.data?.length===0 && <Link to="/cartoes">Ver cartões</Link>}
      {cartao && dataArquivo && sugerido && !mes && datasDaFatura(sugerido,cartao).vencimento===dataArquivo &&
        <button type="button" className={classes.botaoSecundario} onClick={()=>definir(dataArquivo.slice(0,7))}>Usar sugestão · {datasDaFatura(sugerido,cartao).rotulo}</button>}
      <label>Mês do vencimento<input type="month" className={classes.campo+" min-w-0"} value={vencimento}
        onChange={e=>definir(e.target.value)}/></label>
      {mes && cartao && <strong>{datasDaFatura(mes,cartao).rotulo}</strong>}
      {!props.ofx && <label>Como as compras aparecem no CSV?
        <select className={classes.selecao+" w-full"} value={sinal} onChange={e=>mudar(e.target.value)}>
          <option value="">Escolha o sinal</option><option value="+">Positivas (32,90)</option><option value="-">Negativas (-32,90)</option>
        </select></label>}
      {!props.ofx && amostra.map(l=><p key={l.chave} className="break-words text-sm">{l.titulo} · {moeda(l.valor)} {sinal?((l.valor<0)===(sinal==="-")?"· compra":"· crédito"):""}</p>)}
      <p className={classes.ajudaDoCampo}>Use uma fatura por arquivo. Cada linha selecionada entra uma vez nesse fechamento. Para parcelas identificadas, confira se deseja incluir também os próximos meses.</p>
    </fieldset>
    {cartao && /^\d{4}-(0[1-9]|1[012])$/.test(mes) && sinal &&
      <Conferir key={id+mes+sinal} {...props} id={id} mes={mes} nome={cartao.nome} negativo={sinal==="-"} iniciar={()=>fixar(true)}/>}
  </>;
}

function Conferir({arquivo,id,mes,nome,negativo,linhas,saldoOfx,hoje,familiaId,ocupado,bloquear,iniciar}:Props & {
  id:string;mes:string;nome:string;negativo:boolean;iniciar:()=>void;
}) {
  const consulta = useFatura({familiaId,cartaoId:id,mes});
  const cache = useQueryClient();
  const [projetadas,projetar] = useState<string[]>([]);
  const [selecionadas,marcar] = useState<string[]>([]);
  const [feitas,registrar] = useState<string[]>([]);
  const [erro,avisar] = useState("");
  const [aceite,aceitar] = useState(false);
  const categorias = useCategoriasImportadas(familiaId,linhas,true,()=>aceitar(false));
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
  const previsao = new Map<string,number>();
  for (const {m,parcela,valor} of lote) {
    if (!parcela || !projetadas.includes(m.chave)) continue;
    for (let i=1;i<=parcela.futuras;i++) {
      const ciclo = deslocarMes({mes,deslocamento:i});
      previsao.set(ciclo,(previsao.get(ciclo)??0)+valor);
    }
  }
  const futuras = [...previsao.values()].reduce((a,b)=>a+b,0);
  const excedeu = lote.length>100 || lote.reduce((s,r)=>s+1+(projetadas.includes(r.m.chave)?r.parcela?.futuras??0:0),0)>180;
  const liberado = !excedeu && aceite && !fechado && !ocupado && !consulta.isFetching && lote.length>0;
  async function salvar() {
    if (!liberado) return;
    iniciar();
    bloquear(true);
    aceitar(false);
    avisar("");
    const grupo={id:crypto.randomUUID(),nome:arquivo.trim().slice(0,120)};
    let esperado = fatura.abertoCentavos;
    try {
      for (const {m,valor} of lote) {
        if (!ativo.current) break;
        await chamarApi({caminho:"/api/familias/"+familiaId+"/cartoes/"+id+"/compras",metodo:"POST",
          chaveDeIdempotencia:m.chave,corpo:{lote:grupo,referenciaOfx:m.referencia,...compraImportada(m,mes,esperado,projetadas.includes(m.chave)),categoriaId:categorias.categoria(m)}});
        await categorias.salvar(m);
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
    <DivergenciasImportacao cartao ofx={saldoOfx} previsto={fatura.abertoCentavos+total}
      avisos={revisao.flatMap(({m,valor,motivo,parecida})=>{
        if(ehPagamento(m)) return detalhe.pagamentos.some(p=>!p.estornado && p.data===m.data && p.valorCentavos===valor)
          ? [] : ["Pagamento sem correspondência nesta fatura"];
        if(motivo==="Importada") return [];
        return motivo?[motivo]:parecida?["Compra de mesmo valor na fatura"]:[];
      })}/>
    <fieldset className="grid gap-3 min-w-0" disabled={ocupado || fechado || consulta.isFetching}>
      <div className="flex flex-wrap gap-3">
        <button className={classes.linkDeAcao} onClick={()=>{marcar(revisao.filter(r=>!r.motivo&&!r.parecida).map(r=>r.m.chave));aceitar(false)}}>Selecionar sem alertas</button>
        <button className={classes.linkDeAcao} onClick={()=>{marcar([]);projetar([]);aceitar(false)}}>Limpar</button>
      </div>
      {revisao.map(({m,motivo,parecida,parcela,valor})=><div key={m.chave}><label className="flex items-start gap-3 border-t border-borda pt-3 text-sm">
        <input type="checkbox" disabled={!!motivo} checked={!motivo && selecionadas.includes(m.chave)}
          onChange={e=>{aceitar(false);projetar(projetadas.filter(k=>k!==m.chave));marcar(e.target.checked?[...selecionadas,m.chave]:selecionadas.filter(k=>k!==m.chave))}}/>
        <span className="min-w-0 break-words">{m.titulo} · {moeda(m.valor)}<br/>{m.data.split("-").reverse().join("/")}
          {motivo?" · "+motivo:parecida?" · Mesmo valor na fatura. Confira antes de marcar.":""}</span>
      </label>
      {!motivo && selecionadas.includes(m.chave) && categorias.campo(m)}
      {!motivo && parcela && selecionadas.includes(m.chave) && <div className="ml-6 mt-2 text-sm">
        {!parcela.futuras ? <p>Última parcela</p> : parcela.futuras>=24 || valor*(1+parcela.futuras)>10000000000 ?
          <p>Acima do limite para reconstrução. Apenas esta parcela será lançada.</p> :
          <label><input type="checkbox" checked={projetadas.includes(m.chave)} onChange={e=>{
            aceitar(false);
            projetar(e.target.checked?[...projetadas,m.chave]:projetadas.filter(k=>k!==m.chave));
          }}/> Incluir mais {parcela.futuras} × {moeda(valor)} até {deslocarMes({mes,deslocamento:parcela.futuras}).split("-").reverse().join("/")}</label>}
      </div>}
      </div>)}
      {futuras>0 && <details open>
        <summary className="font-semibold cursor-pointer">Parcelas futuras · {moeda(futuras)}</summary>
        <p className={classes.ajudaDoCampo}>Estimativa por fechamento, com parcelas iguais. Confira arredondamentos e compras já cadastradas antes de gravar.</p>
        {[...previsao].sort(([a],[b])=>a.localeCompare(b)).map(([ciclo,v])=><p key={ciclo} className="flex justify-between text-sm">{ciclo.split("-").reverse().join("/")}<b>{moeda(v)}</b></p>)}
        <p>Compras que ocuparão limite · {moeda(total+futuras)}</p>
      </details>}
      {lote.length>0 && categorias.preferencia}
      <strong>{lote.length} compras · {moeda(total)}</strong>
      <p>Em aberto após importar · {moeda(fatura.abertoCentavos+total)}</p>
      <p className={classes.ajudaDoCampo}>Pagamentos e créditos ficam fora das compras. Confira os pagamentos separadamente abaixo.</p>
      <label className="text-sm"><input type="checkbox" checked={aceite} disabled={!lote.length} onChange={e=>aceitar(e.target.checked)}/> Conferi a fatura e não contei estas compras antes.</label>
      {excedeu && <p role="alert">Selecione até 100 compras e 180 parcelas por lote.</p>}
      <button className={classes.botaoPrimario} disabled={!liberado} onClick={()=>void salvar()}>{ocupado?"Importando…":"Importar compras"}</button>
    </fieldset>
    <RecorrenciasImportadas familiaId={familiaId} mes={mes} hoje={hoje} id={id} cartao linhas={linhas.filter(m=>(m.valor<0)===negativo)}/>
    <PagamentosImportados linhas={linhas} negativo={negativo} id={id} mes={mes} hoje={hoje} detalhe={detalhe} ocupado={ocupado} bloquear={bloquear} iniciar={iniciar} saldoOfx={saldoOfx} selecionadas={lote.length}/>
    {erro && <p role="alert">{erro}</p>}
  </section>;
}
