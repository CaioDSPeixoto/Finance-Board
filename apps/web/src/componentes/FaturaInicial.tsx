import { useState } from "react";
import { Link } from "react-router";
import { useCartoes, useFatura, type Cartao } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { formatarCentavos } from "../utilidades/dinheiro";
import { ValorProtegido } from "./ValorProtegido";
import { RegistrarFatura } from "./RegistrarFatura";

export function FaturaInicial({inicial, continuar}:{inicial:Cartao;continuar:()=>void}){
  const {familia}=useFamiliaAtual();
  const familiaId=familia.id;
  const cartao=useCartoes({familiaId}).data?.find(c=>c.id===inicial.id) ?? inicial;
  const [mes,mudar]=useState(inicial.faturaAtual.mes);
  const [aberto,abrir]=useState(false);
  const [salva,confirmar]=useState(false);
  const consulta=useFatura({familiaId,cartaoId:cartao.id,mes,enabled:/^20\d\d-(0[1-9]|1[0-2])$/.test(mes)});
  const restante=cartao.limiteJaUsadoCentavos;
  return <section className={classes.cartao+" grid gap-3"}>
    <h1 tabIndex={-1} autoFocus className={classes.tituloDaSecao}>{cartao.nome} · cartão salvo</h1>
    {(salva || !restante) && <p role="status">Fatura salva em Lançamentos.</p>}
    {restante>0 && <>
      <p><ValorProtegido>{formatarCentavos(restante)}</ValorProtegido> do limite usado ainda não têm vencimento. Informe o total de cada fatura ou importe o arquivo, sem repetir os mesmos gastos.</p>
      <label>Fechamento da fatura<input className={classes.campo} type="month" disabled={aberto} value={mes} onChange={e=>{mudar(e.target.value);confirmar(false)}}/></label>
      {consulta.error && <button onClick={()=>void consulta.refetch()}>Tentar carregar fatura novamente</button>}
      {consulta.data && <>
        <p>Vencimento · {consulta.data.fatura.vencimento.split("-").reverse().join("/")}</p>
        <RegistrarFatura key={mes} noRoteiro cartao={cartao} fatura={consulta.data.fatura} aoAbrir={abrir} aoSalvar={()=>confirmar(true)}/>
      </>}
      {!aberto && <Link className={classes.botaoSecundario} to={"/cartoes/importar?passos=1&cartao="+encodeURIComponent(cartao.id)}>Importar fatura</Link>}
    </>}
    {(!aberto || !restante) && <button className={classes.botaoPrimario} onClick={continuar}>{restante?"Deixar o restante para depois":"Continuar"}</button>}
  </section>;
}
