import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { chamarApi } from "../api/cliente";
import { useValoresOcultos } from "../api/usuario";
import type { components } from "../api/tipos-gerados";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { somarDias, obterHojeNoFuso, deslocarMes } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";

type Previa=components["schemas"]["PreviaInicio"];
const dataBR=(s:string)=>s.split("-").reverse().join("/");

export function Acompanhamento(){
  const {familia,mostrarAviso}=useFamiliaAtual();
  const privado=useValoresOcultos();
  const cache=useQueryClient();
  const hoje=obterHojeNoFuso({fuso:familia.fuso});
  const [inicio,mudar]=useState(familia.inicioAcompanhamento??hoje);
  const [previa,exibir]=useState<Previa>();
  const [saldos,definir]=useState<Record<string,number>>({});
  const [negativos,sinal]=useState<string[]>([]);
  const [manter,selecionar]=useState<string[]>([]);
  const [confirmando,confirmar]=useState<"salvar"|"remover">();
  const [ocupado,bloquear]=useState(false);
  const [erro,avisar]=useState("");
  const caminho="/api/familias/"+familia.id+"/acompanhamento";
  const antigas=previa?.itens.filter(i=>i.data<inicio)??[];
  const futuras=previa?.itens.filter(i=>i.data>=inicio)??[];
  const ignoradas=antigas.filter(i=>!manter.includes(i.id));
  function data(valor:string){
    if(previa && !confirmando && !window.confirm("Trocar a data descarta esta revisão. Continuar?"))return;
    mudar(valor);exibir(undefined);confirmar(undefined);avisar("")}
  async function revisar(){
    bloquear(true);avisar("");
    try{
      const p=await chamarApi<Previa>({metodo:"GET",caminho:caminho+"?inicio="+inicio});
      const atual=p.config?.inicio===inicio?p.config:null;
      const valores=Object.fromEntries(p.contas.map(c=>[c.id,(previa?saldos[c.id]:undefined)??atual?.saldosCentavos.find(s=>s.id===c.id)?.valor??c.saldoCentavos]));
      definir(valores);sinal(Object.keys(valores).filter(id=>valores[id]!<0));
      selecionar(p.itens.filter(i=>i.data<inicio && (previa?.itens.some(a=>a.id===i.id)?manter.includes(i.id):!atual || atual.manter.includes(i.id))).map(i=>i.id));
      exibir(p);confirmar(undefined);
    }catch(e){avisar((e as Error).message)}finally{bloquear(false)}
  }
  async function salvar(){
    if(!previa||!confirmando||ocupado)return;
    bloquear(true);avisar("");
    try {
      const config=confirmando==="remover"?null:{inicio,manter,saldosCentavos:previa.contas.map(c=>({id:c.id,valor:saldos[c.id]!}))};
      await chamarApi({metodo:"POST",caminho,corpo:{config,versao:previa.versao},chaveDeIdempotencia:crypto.randomUUID()});
      await cache.invalidateQueries();
      data(config?.inicio??hoje);
      mostrarAviso({texto:config?(inicio>hoje?"Início agendado para ":"Acompanhamento desde ")+dataBR(inicio):"Histórico completo restaurado."});
    }catch(e){avisar((e as Error).message);confirmar(undefined)}finally{bloquear(false)}
  }
  return <section className={classes.cartao+" grid min-w-0 gap-3"}>
    <h2 className={classes.tituloDaSecao}>Início do acompanhamento</h2>
    <p className={classes.ajudaDoCampo}>Escolha quando começar a contar. O histórico e as parcelas futuras ficam guardados.</p>
    {familia.inicioAcompanhamento && <strong>{familia.inicioAcompanhamento>hoje?"Agendado para ":"Ativo desde "}{dataBR(familia.inicioAcompanhamento)}</strong>}
    {privado?<p>Mostre os valores para revisar os saldos.</p>:<fieldset disabled={ocupado} className="grid min-w-0 gap-3">
      {!confirmando && <>
        <label>Data inicial<input className={classes.campo+" min-w-0 w-full"} type="date" min="2000-01-01" max="2099-12-31" value={inicio} onChange={e=>data(e.target.value)}/></label>
        <div className="flex flex-wrap gap-3">
          <button className={classes.linkDeAcao} onClick={()=>data(hoje)}>Hoje</button>
          <button className={classes.linkDeAcao} onClick={()=>data(deslocarMes({mes:hoje.slice(0,7),deslocamento:1})+"-01")}>Início do próximo mês</button>
        </div>
        <button className={classes.botaoSecundario} disabled={!inicio} onClick={revisar}>{previa?"Atualizar prévia":"Revisar saldos e pendências"}</button>
      </>}
      {previa && !confirmando && <>
        {previa.config && <div className={classes.cartaoCompacto}>
          <p>Início configurado para {dataBR(previa.config.inicio)}</p>
          <button className={classes.linkDeAcao} onClick={()=>confirmar("remover")}>Restaurar histórico completo</button>
        </div>}
        {inicio>hoje && <p className={classes.alertaDeAtencao}>Até {dataBR(inicio)}, o saldo atual continua valendo. Na virada, confira os valores de abertura.</p>}
        <h3 className="font-semibold">1. Saldos de abertura</h3>
        <p className="text-sm">Use o saldo do fim de {dataBR(somarDias({data:inicio,dias:-1}))}, antes dos movimentos de {dataBR(inicio)}. As reservas ficam intactas.</p>
        {previa.contas.map(c=><div key={c.id} className="grid min-w-0 gap-1">
          <label className="break-words">{c.nome}
            <CampoDeValor tamanho="normal" rotulo={c.nome} centavos={Math.abs(saldos[c.id]!)} aoMudar={n=>definir({...saldos,[c.id]:negativos.includes(c.id)?-n:n})}/>
          </label>
          <label className="text-sm"><input type="checkbox" checked={negativos.includes(c.id)} onChange={e=>{
            sinal(e.target.checked?[...negativos,c.id]:negativos.filter(id=>id!==c.id));definir({...saldos,[c.id]:-saldos[c.id]!});
          }}/> Saldo negativo</label>
        </div>)}
        <h3 className="font-semibold">2. Pendências anteriores ({antigas.length})</h3>
        {antigas.length>0 && <><p className="text-sm">Deixe marcado o que ainda precisa pagar ou receber. Desmarcar não quita dívidas nem libera limite.</p>
          <button className={classes.linkDeAcao} onClick={()=>selecionar(manter.length?[]:antigas.map(i=>i.id))}>{manter.length?"Desmarcar todas":"Manter todas"}</button></>}
        {antigas.map(i=><label key={i.id} className="flex items-center gap-3 border-t border-borda py-2">
          <input type="checkbox" checked={manter.includes(i.id)} onChange={e=>selecionar(e.target.checked?[...manter,i.id]:manter.filter(id=>id!==i.id))}/>
          <span className="min-w-0 break-words">{i.nome}<small className="block">{dataBR(i.data)} · {formatarCentavos(i.valor)}</small></span>
        </label>)}
        <details><summary className="cursor-pointer">Faturas em aberto nos próximos 12 meses ({futuras.length})</summary>
          {futuras.map(i=><p className="py-2 text-sm" key={i.id}>{i.nome} · {dataBR(i.data)} · {formatarCentavos(-i.valor)}</p>)}
        </details>
        <button className={classes.botaoPrimario} onClick={()=>confirmar("salvar")}>Conferir resumo</button>
      </>}
      {previa && confirmando && <div className="grid gap-3" role="status">
        {confirmando==="remover"?<p>Voltar a usar o saldo e o histórico originais, incluindo movimentações registradas depois da configuração?</p>:<>
          <strong>Início em {dataBR(inicio)}</strong>
          {previa.contas.map(c=><p key={c.id}>{c.nome} · {formatarCentavos(saldos[c.id]!)}</p>)}
          <p>{manter.length} pendências mantidas · {antigas.length-manter.length} ignoradas</p>
          {ignoradas.length>0 && <details><summary className="cursor-pointer">Ficam de fora · {formatarCentavos(-ignoradas.reduce((s,i)=>s+Math.min(i.valor,0),0)||0)} a pagar e {formatarCentavos(ignoradas.reduce((s,i)=>s+Math.max(i.valor,0),0))} a receber</summary>
            {ignoradas.map(i=><p key={i.id} className="break-words">{i.nome} · {dataBR(i.data)} · {formatarCentavos(i.valor)}</p>)}</details>}
          <p>O histórico anterior sai dos indicadores da família. Compras, faturas futuras, contas fixas e metas continuam cadastradas.</p>
        </>}
        <button className={classes.botaoPrimario} onClick={salvar}>{confirmando==="remover"?"Confirmar restauração":"Confirmar início"}</button>
        <button className={classes.linkDeAcao} onClick={()=>confirmar(undefined)}>Voltar à revisão</button>
      </div>}
      {erro && <p role="alert">{erro}</p>}
    </fieldset>}
  </section>;
}
