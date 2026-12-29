import { useState, useSyncExternalStore } from "react";
import { Link } from "react-router";
import { pode, useLancamentos, type Lancamento } from "../api/financeiro";
import { useUsuarioAtual } from "../api/usuario";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { formatarCentavos } from "../utilidades/dinheiro";
import { ValorProtegido } from "./ValorProtegido";

type Ref = {id:string; mes:string};
function observar(atualizar:()=>void) {
  window.addEventListener("favoritos", atualizar);
  window.addEventListener("storage", atualizar);
  return () => {
    window.removeEventListener("favoritos", atualizar);
    window.removeEventListener("storage", atualizar);
  };
}

function useFavoritos(){
  const {familia,mostrarAviso} = useFamiliaAtual();
  const uid = useUsuarioAtual().data?.uid;
  const chave = "favoritos:"+uid+":"+familia.id;
  const dados = useSyncExternalStore(observar,()=>{
    try { return localStorage.getItem(chave) } catch { return null }
  });
  let itens:Ref[] = [];
  try {
    itens = JSON.parse(dados ?? "[]").filter((r:Ref)=>typeof r?.id==="string" && /^\d{4}-(0[1-9]|1[012])$/.test(r.mes)).slice(0,6);
  } catch { /* Preferências inválidas */ }
  function alternar(ref:Ref){
    if(!uid) return;
    const lista = itens.some(i=>i.id===ref.id) ? itens.filter(i=>i.id!==ref.id) : [ref,...itens];
    if(lista.length>6) return mostrarAviso({texto:"Remova um dos seis favoritos antes de incluir outro."});
    try {
      localStorage.setItem(chave, JSON.stringify(lista));
      window.dispatchEvent(new Event("favoritos"));
    } catch { mostrarAviso({texto:"Não foi possível salvar neste navegador."}) }
  }
  return {itens,alternar};
}

export function Repetir({item}:{item:Lancamento}){
  const {abrirRapido} = useFamiliaAtual();
  const {itens,alternar} = useFavoritos();
  const salvo = itens.some(i=>i.id===item.id);
  return <>
    <button className={classes.botaoSecundario} onClick={()=>abrirRapido(item)}>Repetir hoje</button>
    <button className={classes.botaoSecundario} aria-pressed={salvo} onClick={()=>alternar({id:item.id,mes:item.vencimento.slice(0,7)})}>{salvo?"★ Nos favoritos":"☆ Favoritar"}</button>
  </>;
}

function Favorito({referencia,remover}:{referencia:Ref;remover:()=>void}){
  const {familia,abrirRapido} = useFamiliaAtual();
  const lista = useLancamentos({familiaId:familia.id,mes:referencia.mes});
  const item = lista.data?.find(i=>i.id===referencia.id && !i.metaId && !i.noCreditoCentavos);
  return <div className="flex items-center gap-2">
    {item ? <button className={classes.botaoSecundario+" min-w-0 flex-1 break-words"} onClick={()=>abrirRapido(item)}>
      {item.titulo || (item.tipo==="entrada"?"Entrada":"Gasto")} · <ValorProtegido>{formatarCentavos(item.valorCentavos)}</ValorProtegido>
    </button> : <span>{lista.isPending?"Carregando…":lista.isError?"Falha ao consultar":"Indisponível no mês original"}</span>}
    <button className={classes.botaoSecundario} aria-label={"Remover dos favoritos · "+(item?.titulo ?? referencia.mes)} onClick={remover}>Remover</button>
  </div>;
}

export function Atalhos(){
  const {familia,abrirRapido} = useFamiliaAtual();
  const {itens,alternar} = useFavoritos();
  const [aberto,mostrar] = useState(false);
  const lancar = pode(familia,"lancar");
  return <section aria-label="Atalhos" className="grid gap-2">
    <div className="flex flex-wrap gap-2">
      {lancar && <button className={classes.botaoPrimario+" flex-1"} onClick={()=>abrirRapido()}>Lançar rápido</button>}
      <Link className={classes.botaoSecundario} to="/menu?buscar=1">Buscar</Link>
      {lancar && <button className={classes.botaoSecundario} aria-expanded={aberto} onClick={()=>mostrar(!aberto)}>★ Favoritos</button>}
    </div>
    {aberto && lancar && (itens.length ? itens.map(i=><Favorito key={i.id} referencia={i} remover={()=>alternar(i)}/>) :
      <Link className={classes.linkDeAcao} to="/lancamentos">Abra um lançamento e toque em Favoritar para repetir aqui.</Link>)}
  </section>;
}
