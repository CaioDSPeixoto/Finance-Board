import { Fala } from "../componentes/Radical";
import { useState } from "react";
import { Link } from "react-router";
import { usePainel, type Resumo } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { deslocarMes, formatarNomeDoMes, somarDias } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { EstadoDeErro } from "./Visual";
import { ValorProtegido } from "./ValorProtegido";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";

function valor(v:number) {
  return <ValorProtegido>{formatarCentavos(v)}</ValorProtegido>;
}

export function DecisoesDoMes({ resumo }: { resumo:Resumo }) {
  const { familia } = useFamiliaAtual();
  const [aberto, abrir] = useState(false);
  const [data, escolher] = useState("");
  const plano = usePainel(familia.id,"plano",aberto);
  const mes = resumo.mes.mes;
  const fim = somarDias({data:deslocarMes({mes,deslocamento:1})+"-01",dias:-1});
  const max = somarDias({data:deslocarMes({mes,deslocamento:12})+"-01",dias:-1});
  const valido = !data || (data>=resumo.hoje && data<=max);
  const dados = plano.data;
  const atual = dados?.meses[0];
  const pronto = dados && dados.compromissos && atual?.mes===mes;
  const despesas = pronto ? dados.compromissos.reduce((s,i)=>s+(i.data<=(data || fim)?i.valorCentavos:0),0) : 0;
  const livre = resumo.saldoDisponivelCentavos - despesas;
  let caixa = resumo.saldoDisponivelCentavos;
  const falta = dados?.compromissos?.slice().sort((a,b)=>a.data.localeCompare(b.data)).find(i=>{
    if (i.data>(data||fim)) return false;
    caixa -= i.valorCentavos;
    return caixa<0;
  });
  const anterior = dados?.despesasAnterioresCentavos;
  const diferenca = anterior!=null && atual ? atual.despesas-anterior : null;
  return <details open={aberto} onToggle={e=>abrir(e.currentTarget.open)} className={classes.cartao}>
    <summary className="cursor-pointer font-bold">Quanto sobra até o salário?
      <span className={"block mt-1 font-normal "+classes.textoPequenoSuave}>Simule uma data e compare os próximos meses.</span>
    </summary>
    {aberto && <div className="mt-4 grid gap-4 text-sm">
      {plano.isPending ? <p role="status">Somando compromissos…</p> :
        plano.error || !pronto ? <EstadoDeErro mensagem="Não foi possível atualizar a projeção." aoTentarDeNovo={()=>void plano.refetch()}/> : <>
        <label className={classes.rotuloDeCampo}>Próximo recebimento
          <input type="date" className={classes.campo+" min-w-0"} value={data} min={resumo.hoje} max={max} onChange={e=>escolher(e.target.value)}/>
        </label>
        {!valido ? <p role="alert">Escolha uma data de hoje até o fim dos 12 meses do planejamento.</p> :
          <div role="status" className="grid gap-2 rounded-2xl bg-destaque-fundo p-4">
            <p>{data ? "Até a data escolhida" : "Até o fim deste mês"} · {valor(despesas)} em compromissos</p>
            {livre<0 && <p role="status">{resumo.saldoDisponivelCentavos<0?"O saldo já está negativo.":falta && falta.data<=resumo.hoje?"Os compromissos até hoje já superam o saldo.":falta?"O saldo fica insuficiente em "+falta.data.split("-").reverse().join("/")+".":""}</p>}
            <strong className={"text-lg "+(livre<0?classes.valorDeFalta:"")}>{livre<0?"Faltam ":"Sobram "}{valor(Math.abs(livre))}</strong>
            <p className={classes.textoPequenoSuave}>Saldo disponível menos atrasos, despesas, faturas, assinaturas previstas e aportes até esse dia, inclusive. Sem contar novas entradas.</p>
          </div>}
        <div className="flex items-center gap-3">
          <ExpressaoDaCaju pequena tipo={diferenca!=null && diferenca>0?"pensando":"livro"}/>
          <div><h3 className="font-bold">Saídas do mês</h3>
            <p><Fala/>{diferenca===null ? "Ainda não há registros do mês anterior para comparar." :
              diferenca===0 ? "A previsão está igual ao mês anterior." :
              <>Previsão de {valor(Math.abs(diferenca))} {diferenca>0?"a mais":"a menos"} que as saídas registradas no mês anterior.</>}</p>
          </div>
        </div>
        <h3 className="font-bold">Compromissos dos próximos meses</h3>
        <ul className="divide-y divide-borda">
          {dados.meses.slice(1,4).map(m=><li key={m.mes}>
            <Link to={"/lancamentos?mes="+m.mes} className="flex min-h-11 flex-wrap items-center justify-between gap-1">
              <span className="first-letter:uppercase">{formatarNomeDoMes({mes:m.mes})}</span>
              <strong>{valor(m.comprometidoCentavos)}</strong>
            </Link>
          </li>)}
        </ul>
        <p className={classes.textoPequenoSuave}>Inclui estimativas que ainda não aparecem em Lançamentos.</p>
        <Link to="/planejamento" className={classes.botaoSecundario}>Ver os 12 meses</Link>
      </>}
    </div>}
  </details>;
}
