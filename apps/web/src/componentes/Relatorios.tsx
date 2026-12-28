import { useValoresOcultos } from "../api/usuario";
import { useContas, useCartoes, useMetas } from "../api/financeiro";
import { formatarCentavos } from "../utilidades/dinheiro";
import { useState } from "react";
import { chamarApi } from "../api/cliente";
import { pode, useAnalise } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { imprimir, baixarExcel, type Tabela } from "../utilidades/relatorio";
import { Barras, moeda, mover, nomeMes, type Analise } from "./PainelFinanceiro";
import { ValorProtegido } from "./ValorProtegido";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";

function consolidar(dados: Analise, mes: string, anual: boolean, nomes: Map<string,string>) {
  const meses = Array.from({length:anual?12:1},(_,i)=>anual?mover(mes.slice(0,4)+"-01",i):mes);
  const categorias = new Map<string,number>();
  const limites = new Map<string,number>();
  for (const o of dados.orcamentos) if (meses.includes(o.mes))
    limites.set(o.categoriaId,(limites.get(o.categoriaId)??0)+o.valorCentavos);
  let entradas=0, despesas=0, fluxo=0, registrados=0;
  const linhas = meses.map(m=>{
    const d = dados.mensal[m];
    if (!d) return [m,"Sem registros"];
    registrados++;
    entradas+=d.entradasCentavos;
    despesas+=d.despesasCentavos;
    fluxo+=d.fluxoRealizadoCentavos;
    for (const [id,v] of Object.entries(d.porCategoriaCentavos)) categorias.set(id,(categorias.get(id)??0)+v);
    return [m,d.entradasCentavos,d.despesasCentavos,d.entradasCentavos-d.despesasCentavos,d.fluxoRealizadoCentavos];
  });
  const gastos = [...new Set([...categorias.keys(),...limites.keys()])].map(id=>({
    id, nome: nomes.get(id)??id, valor:categorias.get(id)??0, limite:limites.get(id),
  })).sort((a,b)=>b.valor-a.valor);
  const tabelas: Tabela[] = [
    {titulo:"Fechamento",linhas:[["Mês","Entradas (R$)","Despesas (R$)","Sobra (R$)","Fluxo real (R$)"],...linhas,["Total",entradas,despesas,entradas-despesas,fluxo]]},
    {titulo:"Categorias",linhas:[["Categoria","Gastos (R$)","Tetos (R$)"],...gastos.map(g=>[g.nome,g.valor,g.limite??"—"])]},
  ];
  return {meses,entradas,despesas,fluxo,gastos,tabelas,registrados};
}

export function Relatorios({atual,nomes}:{atual:string;nomes:Map<string,string>}) {
  const {familia}=useFamiliaAtual();
  const [mes,mudar]=useState(mover(atual,-1));
  const privado = useValoresOcultos();
  const [anual,alternar]=useState(false);
  const [ocupado,processar]=useState(false);
  const [aviso,informar]=useState("");
  const consulta=useAnalise(familia.id,mes,anual);
  const [metrica,escolher]=useState<"entradasCentavos"|"despesasCentavos"|"fluxoRealizadoCentavos">("despesasCentavos");
  const periodo=anual?mes.slice(0,4):mes;
  const dados=consulta.data;
  const resultado=dados && consolidar(dados,mes,anual,nomes);
  const fechados = (resultado?.meses ?? []).flatMap(m=>{
    const d = dados?.mensal[m];
    return m < atual && d && (d.entradasCentavos || d.despesasCentavos)
      ? [{mes:m,sobra:d.entradasCentavos-d.despesasCentavos}] : [];
  });
  const melhor = [...fechados].sort((a,b)=>b.sobra-a.sobra)[0];
  const positivos = fechados.filter(m=>m.sobra>0);
  return <>
    <button disabled={ocupado} className={classes.botaoSecundario} onClick={()=>{alternar(false);mudar(mover(atual,-1));informar("")}}>Fechamento do mês passado</button>
    <fieldset disabled={ocupado} className="grid min-w-0 grid-cols-1 sm:grid-cols-2 gap-2">
      <select aria-label="Período" className={classes.selecao} value={anual?"ano":"mes"} onChange={e=>{alternar(e.target.value==="ano");informar("")}}>
        <option value="mes">Mensal</option><option value="ano">Anual</option>
      </select>
      <input type="month" aria-label="Mês de referência" className={classes.campo+" min-w-0"} value={mes} max={atual} min="1900-01"
        onChange={e=>{if(e.target.validity.valid && e.target.value){mudar(e.target.value);informar("")}}}/>
    </fieldset>
    {consulta.error ? <button onClick={()=>void consulta.refetch()}>Falha ao carregar. Tentar novamente</button> :
      !resultado || !dados ? <p>Carregando…</p> : <>
      <section className={classes.cartao+" grid gap-3"}>
        <h2 className="font-bold">{anual?"Retrospectiva de "+periodo:nomeMes(mes)}</h2>
        {anual && <p className={classes.ajudaDoCampo}>{resultado.registrados} {resultado.registrados === 1 ? "mês" : "meses"} com registros. Inclui compromissos futuros já cadastrados no ano.</p>}
        <Barras valores={[["Entradas",resultado.entradas],["Despesas",resultado.despesas],["Sobra",resultado.entradas-resultado.despesas],["Fluxo realizado",resultado.fluxo]]}/>
        <p className={classes.ajudaDoCampo}>Sobra por vencimento. Fluxo pela data do pagamento ou ajuste.</p>
      </section>
      <aside className={classes.cartao+" flex items-center gap-3"}>
        <ExpressaoDaCaju tipo="livro"/>
        <ValorProtegido>{!resultado.registrados?"Sem registros para analisar.":<>
          {resultado.entradas>=resultado.despesas?"Sobra de ":"Déficit de "}{formatarCentavos(Math.abs(resultado.entradas-resultado.despesas))} no período.
          {resultado.gastos[0] && resultado.gastos[0].valor>0 && <> Maior gasto em {resultado.gastos[0].nome} ({formatarCentavos(resultado.gastos[0].valor)}).</>}
        </>}</ValorProtegido>
      </aside>
      {!privado && !anual && mes<atual && dados.mensal[mes] && <Fechamento dados={dados} mes={mes} familiaId={familia.id} />}
      {anual && <section className={classes.cartao}>
        <h2 className={classes.tituloDaSecao}>Seu ano com a Caju</h2>
        {!melhor ? <p>A retrospectiva começa com o primeiro mês encerrado com entradas ou despesas.</p> :
          <ValorProtegido>
            Meses encerrados com sobra por vencimento: {positivos.length} de {fechados.length} com movimento.
            {" "}O melhor resultado foi em {nomeMes(melhor.mes)} ({formatarCentavos(melhor.sobra)}).
            {" "}{positivos.length ? "Confira o que funcionou nesse mês ao planejar o próximo." :
              "Comece revisando as despesas recorrentes no Radar da Caju."}
          </ValorProtegido>}
      </section>}
      <section className={classes.cartao+" grid gap-3"}>
        <select aria-label="Comparar valores" className={classes.selecao} value={metrica} onChange={e=>escolher(e.target.value as typeof metrica)}>
          <option value="despesasCentavos">Despesas</option><option value="entradasCentavos">Entradas</option><option value="fluxoRealizadoCentavos">Fluxo realizado</option>
        </select>
        <Barras valores={(anual?resultado.meses:[mover(mes,-2),mover(mes,-1),mes]).flatMap(m=>dados.mensal[m]?[[nomeMes(m),dados.mensal[m]![metrica]] as [string,number]]:[])}/>
        {resultado.gastos.map(g=><details key={g.id}>
          <summary className="cursor-pointer py-2">{g.nome} · {moeda(g.valor)}</summary>
          <p>Limites cadastrados {g.limite===undefined?"—":moeda(g.limite)}</p>
          {resultado.meses.map(m=>dados.mensal[m]?.porCategoriaCentavos[g.id]!==undefined && <p key={m}>{nomeMes(m)} · {moeda(dados.mensal[m]!.porCategoriaCentavos[g.id]!)}</p>)}
        </details>)}
      </section>
      {pode(familia,"exportar") && <form key={periodo} className={classes.cartao+" grid gap-3"} onSubmit={async e=>{
        e.preventDefault();
        if(ocupado)return;
        const form = e.currentTarget;
        const formato = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
        if(formato!=="excel" && formato!=="pdf")return;
        const senha = new FormData(form).get("senha");
        form.reset();processar(true);informar("");
        try {
          const resposta=await chamarApi<Analise>({caminho:"/api/familias/"+familia.id+"/relatorio",metodo:"POST",
            corpo:{senha,formato,mes,anual:anual?"sim":"nao"}});
          if(!form.isConnected)return;
          const {tabelas}=consolidar(resposta,mes,anual,nomes);
          if(formato==="excel") baixarExcel(tabelas,periodo);
          else imprimir(tabelas,periodo);
          informar(formato==="excel"?"Planilha gerada.":"Use Salvar como PDF na impressão.");
        } catch(err){informar((err as Error).message)} finally{processar(false)}
      }}>
        <label>Confirme sua senha<input type="password" name="senha" autoComplete="current-password" required disabled={ocupado} className={classes.campo}/></label>
        <p className={classes.ajudaDoCampo}>O relatório revela os valores e o pedido fica registrado. Para PDF, escolha Salvar como PDF na impressão.</p>
        <button type="submit" value="pdf" disabled={ocupado} className={classes.botaoPrimario}>Imprimir / PDF</button>
        <button type="submit" value="excel" disabled={ocupado} className={classes.botaoSecundario}>Excel (.xml)</button>
        <span role="status">{aviso}</span>
      </form>}
    </>}
  </>;
}

function Fechamento({dados,mes,familiaId}:{dados:Analise;mes:string;familiaId:string}) {
  const periodo = dados.mensal[mes]!;
  const antes = dados.mensal[mover(mes,-1)];
  const [aberto,abrir] = useState(false);
  const saldo = periodo.entradasCentavos-periodo.despesasCentavos;
  const evolucao: [string,number][] = [];
  let acumulado = 0;
  for (const periodo of [mover(mes,-2),mover(mes,-1),mes]) {
    const registro = dados.mensal[periodo];
    if (!registro) continue;
    acumulado += registro.fluxoRealizadoCentavos;
    evolucao.push([nomeMes(periodo),acumulado]);
  }
  const variacao = antes ? periodo.despesasCentavos-antes.despesasCentavos : null;
  return <section className={classes.cartao+" grid gap-3"}>
    <h2 className={classes.tituloDaSecao}>Fechamento de {nomeMes(mes)}</h2>
    {antes ? <Barras valores={[
      ["Sobra anterior",antes.entradasCentavos-antes.despesasCentavos],
      ["Sobra do mês",saldo],
      ["Despesas anteriores",antes.despesasCentavos],
      ["Despesas do mês",periodo.despesasCentavos],
    ]}/> : <p>Sem registros no mês anterior para comparar.</p>}
    <p className="text-sm">{saldo<0 ? <>Para equilibrar um mês igual, seriam necessários mais {moeda(-saldo)} em entradas ou cortes.</> :
      variacao!==null && variacao>0 ? <>As despesas subiram {moeda(variacao)}. Compare as categorias antes de definir os próximos limites.</> :
      periodo.fluxoRealizadoCentavos<0 ? "O caixa diminuiu. Confira pagamentos de meses anteriores." :
      "Confira os próximos vencimentos antes de reservar a sobra para metas."}</p>
    {evolucao.length>1 && <details>
      <summary className="cursor-pointer font-semibold">Evolução acumulada em contas</summary>
      <p className={classes.ajudaDoCampo}>Mudança desde o início do período exibido, sem saldo inicial. Considera pagamentos, recebimentos e ajustes registrados.</p>
      <Barras valores={evolucao}/>
    </details>}
    <details onToggle={e=>abrir(e.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">Patrimônio financeiro e metas de hoje</summary>
      {aberto && <Posicao familiaId={familiaId}/>}
    </details>
  </section>;
}

function Posicao({familiaId}:{familiaId:string}) {
  const contas = useContas({familiaId});
  const cartoes = useCartoes({familiaId,incluirArquivados:true});
  const metas = useMetas({familiaId});
  const erro = [contas,cartoes,metas].find(q=>q.error);
  if (erro) return <button onClick={()=>void erro.refetch()}>Falha ao carregar. Tentar novamente</button>;
  if (!contas.data || !cartoes.data || !metas.data) return <p>Carregando…</p>;
  const liquido = contas.data.reduce((s,c)=>s+c.saldoCentavos,0)-cartoes.data.reduce((s,c)=>s+c.usadoCentavos,0);
  return <div className="grid gap-2 pt-3 text-sm">
    <b>Contas menos crédito usado hoje · {moeda(liquido)}</b>
    <p>Sem bens ou dívidas externas. As reservas já estão nas contas.</p>
    {!metas.data.length && <p>Nenhuma meta cadastrada.</p>}
    {metas.data.map(m=><div key={m.id}>
      <span>{m.nome} · {moeda(m.guardadoCentavos)} de {moeda(m.valorAlvoCentavos)}</span>
      <progress className="block w-full" aria-label={m.nome} max={m.valorAlvoCentavos} value={m.guardadoCentavos}/>
    </div>)}
  </div>;
}
