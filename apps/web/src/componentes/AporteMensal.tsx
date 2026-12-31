import { useValoresOcultos } from "../api/usuario";
import { useState } from "react";
import { useFixos, type Meta } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { formatarCentavos } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";

export function useAporteMensal(reserva:boolean, inicial?:Meta["regraMensal"]){
  const privado=useValoresOcultos();
  const {familia}=useFamiliaAtual();
  const [modo,trocar]=useState(inicial?.pontosBase?"percentual":inicial?.valorCentavos?"valor":"padrao");
  const [valor,definir]=useState(inicial?.valorCentavos??0);
  const [percentual,digitar]=useState(String((inicial?.pontosBase??1000)/100).replace(".",","));
  const [ids,marcar]=useState(inicial?.fixos??[]);
  const fixos=useFixos({familiaId:familia.id,enabled:modo==="percentual"});
  const entradas=fixos.data?.filter(f=>f.tipo==="entrada" && f.situacao==="ativo")??[];
  const selecionadas=entradas.filter(f=>ids.includes(f.id));
  const pontosBase=Math.round(Number(percentual.replace(",","."))*100);
  const soma=selecionadas.reduce((s,f)=>s+f.valorCentavos,0);
  const valido=modo==="padrao" || (modo==="valor"?valor>0:
    pontosBase>0 && pontosBase<=10000 && selecionadas.length>0 && selecionadas.length<=50 && selecionadas.length===ids.length);
  const regra=modo==="padrao"?null:modo==="valor"?{valorCentavos:valor}:{pontosBase,fixos:ids};
  const campo=<fieldset className="grid min-w-0 gap-2 rounded-xl border border-borda p-3">
    <label className={classes.rotuloDeCampo}>Sugestão de aporte mensal
      <select className={classes.selecao+" w-full"} value={modo} onChange={e=>trocar(e.target.value)}>
        <option value="padrao">{reserva?"10% do salário":"Sem sugestão"}</option>
        <option value="valor">Valor fixo em reais</option>
        <option value="percentual">Porcentagem das entradas</option>
      </select>
    </label>
    {modo==="valor" && <CampoDeValor rotulo="Valor mensal em reais" tamanho="normal" centavos={valor} aoMudar={definir}/>}
    {modo==="percentual" && <>
      <label>Porcentagem (%)<input className={classes.campo+" w-full"} inputMode="decimal" value={percentual}
        onChange={e=>{if(/^\d{0,3}([.,]\d{0,2})?$/.test(e.target.value))digitar(e.target.value)}}/></label>
      <p>Escolha uma ou mais entradas fixas</p>
      {fixos.error?<button type="button" onClick={()=>void fixos.refetch()}>Recarregar entradas</button>:fixos.isPending?"Buscando entradas…":
        !entradas.length?"Cadastre uma entrada em Contas fixas.":entradas.map(f=><label key={f.id} className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={ids.includes(f.id)} onChange={e=>marcar(e.target.checked?[...ids,f.id]:ids.filter(id=>id!==f.id))}/>
          {privado?"Entrada "+(entradas.indexOf(f)+1):f.titulo+" · "+formatarCentavos(f.valorCentavos)}
        </label>)}
      {fixos.data && ids.length!==selecionadas.length && <button type="button" onClick={()=>marcar(selecionadas.map(f=>f.id))}>Remover entradas indisponíveis</button>}
      <p aria-live="polite">{privado?"Mostre os valores para conferir as entradas.":valido?"Estimativa pelo cadastro · "+formatarCentavos(Math.round(soma*pontosBase/10000)):"Use de 0,01% a 100% e selecione até 50 entradas."}</p>
    </>}
    <p className={classes.ajudaDoCampo}>O aporte é opcional. {modo==="percentual" && "A porcentagem usa os lançamentos previstos para cada mês, mesmo antes do recebimento."}</p>
  </fieldset>;
  return {campo,regra,valido};
}
