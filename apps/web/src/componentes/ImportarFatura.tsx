import { useFamiliaAtual } from "../contexto/familia";
import { datasDaFatura,mesDoFechamento } from "../utilidades/cicloFatura";
import { DivergenciasImportacao } from "../componentes/DivergenciasImportacao";
import { RecorrenciasImportadas } from "../componentes/RecorrenciasImportadas";
import { useCategoriasImportadas } from "../componentes/CategoriasImportadas";
import { deslocarMes } from "../utilidades/datas";
import { PagamentosImportados } from "./PagamentosImportados";
import { lerParcela, ehEstorno, ehPagamento, conciliarFatura, compraImportada } from "../utilidades/conciliarFatura";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { pode, useCartoes, useFatura } from "../api/financeiro";
import { chamarApi } from "../api/cliente";
import { classes } from "../tema/classes";
import { formatarCentavos as moeda } from "../utilidades/dinheiro";
import type { Movimento } from "../utilidades/importarExtrato";

type Linha = Movimento & {chave:string};
type Props = {
  referenciaPdf?:string;
  posteriores?:Linha[];
  informar?:(id:string,valor:number,futuras:number,n:number)=>void;
  cartaoId:string;
  arquivo:string; linhas:Linha[]; familiaId:string; hoje:string; ofx:boolean; saldoOfx:number|null;
  ocupado:boolean; bloquear:(valor:boolean)=>void;
};

export function ImportarFatura(props:Props) {
  const cartoes = useCartoes({familiaId:props.familiaId});
  const id=props.cartaoId;


  const [iniciado, fixar] = useState(false);
  const cartao = cartoes.data?.find(c=>c.id===id);
  const dataArquivo=props.arquivo.match(/20\d{2}-(?:0[1-9]|1[0-2])-[0-3]\d/)?.[0];
  const sugerido=cartao && dataArquivo?mesDoFechamento(dataArquivo.slice(0,7),cartao):"";
  const confere=cartao && sugerido && datasDaFatura(sugerido,cartao).vencimento===dataArquivo;
  const [vencimento, definir] = useState(props.referenciaPdf || (confere?dataArquivo!.slice(0,7):""));
  const compras=props.linhas.filter(l=>!ehPagamento(l) && !ehEstorno(l) && !/^(estorno|crédito|credito|saldo anterior|total da fatura)/i.test(l.titulo));
  const [sinal,mudar]=useState(props.ofx?"-":compras.length && compras.every(l=>l.valor>0)?"+":"");
  const mes=cartao && vencimento?mesDoFechamento(vencimento,cartao):"";
  const exemplos=props.linhas.filter(l=>!ehPagamento(l));
  const amostra=sinal?[...exemplos.filter(l=>(l.valor<0)===(sinal==="-")).slice(0,2),...exemplos.filter(l=>(l.valor<0)!==(sinal==="-")).slice(0,1)]:exemplos.slice(0,3);
  return <>
    <fieldset disabled={props.ocupado || iniciado} className={classes.cartao+" grid min-w-0 gap-3"}>
      {props.referenciaPdf && <p className={classes.ajudaDoCampo}>As datas sem ano usam o mês informado. Para alterá-lo, escolha o PDF novamente.</p>}
      {!props.referenciaPdf && confere && vencimento===dataArquivo?.slice(0,7) && <p className="text-sm">Vencimento sugerido pelo nome do arquivo. Confira antes de importar.</p>}
      {cartao && dataArquivo && sugerido && !mes && datasDaFatura(sugerido,cartao).vencimento===dataArquivo &&
        <button type="button" className={classes.botaoSecundario} onClick={()=>definir(dataArquivo.slice(0,7))}>Usar sugestão · {datasDaFatura(sugerido,cartao).rotulo}</button>}
      <label>Mês do vencimento<input type="month" className={classes.campo+" min-w-0"} value={vencimento} disabled={!!props.referenciaPdf}
        onChange={e=>definir(e.target.value)}/></label>
      {mes && cartao && <strong>{datasDaFatura(mes,cartao).rotulo}</strong>}
      {!props.ofx && <label>Como as compras aparecem no arquivo?
        <select className={classes.selecao+" w-full"} value={sinal} onChange={e=>mudar(e.target.value)}>
          <option value="">Escolha o sinal</option><option value="+">Positivas (32,90)</option><option value="-">Negativas (-32,90)</option>
        </select></label>}
      {!props.ofx && amostra.map(l=><p key={l.chave} className="break-words text-sm">{l.titulo} · {moeda(l.valor)} {sinal?(ehEstorno(l)?"· verificar crédito":(l.valor<0)===(sinal==="-")?"· compra":"· crédito"):""}</p>)}
      <p className={classes.ajudaDoCampo}>Use uma fatura por arquivo. Cada linha selecionada entra uma vez nesse fechamento. Para parcelas identificadas, confira se deseja incluir também os próximos meses.</p>
    </fieldset>
    {cartao && /^\d{4}-(0[1-9]|1[012])$/.test(mes) && sinal &&
      <Conferir key={id+mes+sinal} {...props} id={id} mes={mes} anterior={cartao.limiteJaUsadoCentavos} nome={cartao.nome} negativo={sinal==="-"} iniciar={()=>fixar(true)}/>}
  </>;
}

function Conferir({posteriores,informar,anterior,arquivo,id,mes,nome,negativo,linhas,saldoOfx,hoje,familiaId,ocupado,bloquear,iniciar}:Props & {
  anterior:number;id:string;mes:string;nome:string;negativo:boolean;iniciar:()=>void;
}) {
  const {familia}=useFamiliaAtual();
  const [origem,escolher]=useState("");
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
  const seguintes = new Map<string,number>();
  for(const m of posteriores??[]){
    const p = lerParcela(m.titulo);
    if(!p) continue;
    const serie = p.base.trim().toLowerCase()+"|"+p.total;
    seguintes.set(serie, Math.max(seguintes.get(serie)??0,p.numero));
  }
  const revisao = detalhe?conciliarFatura(linhas,negativo,detalhe,hoje,feitas):[];
  const lote = revisao.filter(r=>!r.motivo && selecionadas.includes(r.m.chave));
  const total = lote.reduce((s,r)=>s+r.valor,0);
  const projetado=lote.reduce((s,r)=>s+(projetadas.includes(r.m.chave)?(r.parcela?.futuras??0)*r.valor:0),0);
  const chave=linhas[0]!.chave;
  useEffect(()=>{
    informar?.(chave,total,projetado,lote.length);
    return ()=>informar?.(chave,0,0,0);
  },[informar,chave,total,projetado,lote.length]);
  if (consulta.error) return <button onClick={()=>void consulta.refetch()}>Falha ao consultar fatura. Tentar novamente</button>;
  if (!detalhe) return <p>Consultando fatura…</p>;
  const {fatura} = detalhe;
  const fechado = fatura.roladoCentavos>0 || fatura.abertoCentavos<0;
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
  const vincular=anterior>0 && origem==="anterior";
  const origemOk=!anterior || origem==="novo" || (vincular && !fatura.pagoCentavos && total+futuras<=anterior && pode(familia,"editarCartoes"));
  const liberado = origemOk && !excedeu && aceite && !fechado && !ocupado && !consulta.isFetching && lote.length>0;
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
          chaveDeIdempotencia:m.chave,corpo:{lote:grupo,referenciaOfx:m.referencia,...compraImportada(m,mes,esperado,projetadas.includes(m.chave)),...(vincular?{primeiroFechamento:undefined,saldoAnteriorMes:mes}:{}),categoriaId:categorias.categoria(m)}});
        await categorias.salvar(m);
        esperado += valor;
        registrar(v=>[...v,m.chave]);
      }
    } catch(e) { avisar("Importação interrompida. Confira a fatura antes de continuar. "+(e as Error).message); }
    finally {
      marcar([]); escolher("");
      try { await cache.invalidateQueries({queryKey:["familia",familiaId]}); }
      finally { bloquear(false); }
    }
  }
  return <section className={classes.cartao+" grid gap-3"}>
    <h2 className={classes.tituloDaSecao}>{nome} · {mes.split("-").reverse().join("/")}</h2>
    <Link to={"/cartoes/"+id+"?mes="+mes} className={classes.linkDeAcao}>Conferir fatura · {moeda(fatura.abertoCentavos)} em aberto</Link>
    {fatura.pagoCentavos>0 && !fechado && <p role="status">Já pago neste ciclo · {moeda(fatura.pagoCentavos)}. Selecione apenas compras que faltam. O pagamento será mantido.</p> }
    {fechado && <p role="alert">Esta fatura tem crédito excedente ou saldo transferido. Importação bloqueada.</p>}
    {feitas.length>0 && <p role="status">{feitas.length} {feitas.length===1?"compra importada":"compras importadas"}. <a className={classes.linkDeAcao} href="#historico-importacao" onClick={()=>document.getElementById("historico-importacao")?.setAttribute("open","")}>Ver histórico e opções de reversão</a></p>}
    <DivergenciasImportacao cartao ofx={saldoOfx} previsto={fatura.abertoCentavos+total}
      avisos={revisao.flatMap(({m,valor,motivo,parecida})=>{
        if(ehPagamento(m)) return detalhe.pagamentos.some(p=>!p.estornado && p.data===m.data && p.valorCentavos===valor)
          ? [] : ["Pagamento sem correspondência nesta fatura"];
        if(motivo==="Importada" || motivo==="Já consta nesta fatura") return [];
        return motivo?[motivo]:parecida?["Compra de mesmo valor na fatura"]:[];
      })}/>
    <fieldset className="grid gap-3 min-w-0" disabled={ocupado || fechado || consulta.isFetching}>
      <div className="flex flex-wrap gap-3">
        {!arquivo.toLowerCase().endsWith(".pdf") && <button className={classes.linkDeAcao} onClick={()=>{marcar(revisao.filter(r=>!r.motivo&&!r.parecida).map(r=>r.m.chave));aceitar(false)}}>Selecionar sem alertas</button>}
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
        {!parcela.futuras ? <p>Última parcela</p> : (seguintes.get(parcela.base.trim().toLowerCase()+"|"+parcela.total)??0)>parcela.numero ? <p>Próxima parcela encontrada no lote. Importe só esta agora.</p> : parcela.futuras>=24 || valor*(1+parcela.futuras)>10000000000 ?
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
      </details>}
      {lote.length>0 && <>
        {anterior>0 && <label>As compras selecionadas já fazem parte dos {moeda(anterior)} usados no cadastro?
          <select className={classes.selecao+" w-full"} value={origem} onChange={e=>{escolher(e.target.value);aceitar(false)}}>
            <option value="">Escolha a origem</option>
            <option value="anterior" disabled={fatura.pagoCentavos>0 || !pode(familia,"editarCartoes")}>Sim, manter limite livre</option>
            <option value="novo">Não, reduzir limite livre</option>
          </select>
        </label>}
        {vincular && total+futuras>anterior && <p role="alert">Selecione apenas os itens que cabem no valor já usado, incluindo parcelas futuras.</p>}
        <p>Redução do limite livre · {moeda(vincular?0:total+futuras)}</p>
      </>}
      {lote.length>0 && categorias.preferencia}
      {lote.length>0 && <div className="rounded-xl border border-borda p-3 text-sm">
        <b>Resumo antes de confirmar · {nome}</b>
        <p className="break-all">{arquivo} · fechamento {mes.split("-").reverse().join("/")}</p>
        <p>{lote.length} de {linhas.length} linhas selecionadas · {lote.filter(r=>r.parcela).length} com parcelamento</p>
        <p>Compromisso total com parcelas futuras · {moeda(total+futuras)}</p>
      </div>}
      <strong>{lote.length} {lote.length===1?"compra":"compras"} · {moeda(total)}</strong>
      <p>Em aberto após importar · {moeda(fatura.abertoCentavos+total)}</p>
      <p className={classes.ajudaDoCampo}>Pagamentos e créditos ficam fora das compras. Confira os pagamentos separadamente abaixo.</p>
      <label className="text-sm"><input type="checkbox" checked={aceite} disabled={!lote.length} onChange={e=>aceitar(e.target.checked)}/> Conferi a fatura e não contei estas compras antes.</label>
      {excedeu && <p role="alert">Selecione até 100 compras e 180 parcelas por lote.</p>}
      <button className={classes.botaoPrimario} disabled={!liberado} onClick={()=>void salvar()}>{ocupado?"Importando…":"Importar compras"}</button>
    </fieldset>
    <RecorrenciasImportadas familiaId={familiaId} mes={mes} hoje={hoje} id={id} cartao linhas={linhas.filter(m=>!ehEstorno(m) && (m.valor<0)===negativo)}/>
    <PagamentosImportados linhas={linhas} negativo={negativo} id={id} mes={mes} hoje={hoje} detalhe={detalhe} ocupado={ocupado} bloquear={bloquear} iniciar={iniciar} saldoOfx={saldoOfx} selecionadas={lote.length}/>
    {erro && <p role="alert">{erro}</p>}
  </section>;
}
