import { celebrarAporte } from "../utilidades/celebrarAporte";
import { useRef, useState } from "react";
import { pode, usePagarLancamento, type Meta } from "../api/financeiro";
import { useValoresOcultos } from "../api/usuario";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { formatarCentavos } from "../utilidades/dinheiro";
import { ValorProtegido } from "./ValorProtegido";
import { CampoDeValor } from "./CampoDeValor";

export function AporteOpcional({meta,valor,alterar,hoje,restante}:{meta:Meta;restante:number;valor:number;alterar:(n:number|null)=>void;hoje:string}){
  const {familia,mostrarAviso}=useFamiliaAtual();
  const privado=useValoresOcultos();
  const pagamento=usePagarLancamento({familiaId:familia.id});
  const chave=useRef(crypto.randomUUID());
  const [aberto,abrir]=useState(false);
  const id=meta.plano?.lancamentoId;
  const valido=valor>0 && valor<=meta.faltaCentavos;
  function guardar(){
    if(!id || !valido || pagamento.isPending || privado) return;
    pagamento.mutate({lancamentoId:id,data:hoje,valorCentavos:valor,chaveDeIdempotencia:chave.current},{
      onSuccess:()=>{
        chave.current=crypto.randomUUID();
        alterar(null);
        abrir(false);
        mostrarAviso(celebrarAporte(meta.faltaCentavos,valor,meta.plano?.guardadoNoMesCentavos??0));
      }
    });
  }
  return <li className={classes.cartao+" grid gap-2 text-sm"}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <strong className="break-words"><ValorProtegido>{meta.nome}</ValorProtegido></strong>
      <ValorProtegido>{restante>0?formatarCentavos(restante):"Valor livre"}</ValorProtegido>
    </div>
    <p className={classes.ajudaDoCampo}>Meta opcional · {meta.regraMensal?"Sugestão mensal menos os aportes já feitos.":meta.reservaEmergencia && meta.plano?.baseCentavos?"Referência de 10% do salário, descontando o que já guardou.":"Sem valor fixo. Não entra na soma."}</p>
    {id && pode(familia,"pagar") && !privado && (aberto?<fieldset disabled={pagamento.isPending} className="grid gap-2">
      <label>Quanto guardar agora?
        <CampoDeValor rotulo="Quanto guardar" centavos={valor} tamanho="normal" aoMudar={n=>{alterar(n);chave.current=crypto.randomUUID()}}/></label>
      {valor>meta.faltaCentavos && <p role="alert">Faltam apenas {formatarCentavos(meta.faltaCentavos)} para atingir a meta.</p>}
      <div className="flex flex-wrap gap-2">
        <button className={classes.botaoPrimario} disabled={!valido} onClick={guardar}>{pagamento.isPending?"Guardando…":"Confirmar aporte"}</button>
        <button className={classes.botaoSecundario} onClick={()=>{alterar(null);abrir(false);pagamento.reset()}}>Cancelar</button>
      </div>
      {pagamento.error && <p role="alert">{pagamento.error.message}</p>}
    </fieldset>:<button className={classes.linkDeAcao} onClick={()=>abrir(true)}>Guardar na meta</button>)}
  </li>;
}
