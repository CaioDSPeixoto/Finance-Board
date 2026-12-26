import { useState } from "react";
import { useFamiliaAtual } from "../contexto/familia";
import { pode, useAnalise, useOperar, type Categoria } from "../api/financeiro";
import { classes } from "../tema/classes";
import { CampoDeValor } from "./CampoDeValor";
import { BarraDeProgresso } from "./Visual";
import { moeda, mover, nomeMes, type Analise } from "./PainelFinanceiro";

export function acompanhar(dados: Analise, hoje: string, mes: string) {
  const [ano, numero, dia] = hoje.split("-").map(Number);
  const dias = new Date(ano!,numero!,0).getDate();
  return dados.orcamentos.filter(o=>o.mes===mes).map(o=>{
    const gasto = dados.mensal[mes]?.porCategoriaCentavos[o.categoriaId] ?? 0;
    const vencido = dados.ateHoje[o.categoriaId] ?? 0;
    const previsto = mes === hoje.slice(0,7) ? Math.max(gasto,Math.round(vencido*dias/dia!)) : gasto;
    return {...o,gasto,previsto, risco: previsto > o.valorCentavos, alerta: gasto >= o.valorCentavos*.8};
  });
}

export function Orcamentos({ hoje, categorias }: { hoje: string; categorias: Categoria[] }) {
  const {familia, mostrarAviso} = useFamiliaAtual();
  const [mes, mudar] = useState(hoje.slice(0,7));
  const itens = categorias.filter(c=>c.tipo==="despesa");
  const [categoriaId, escolher] = useState(itens[0]?.id ?? "");
  const consulta = useAnalise(familia.id,mes);
  const op = useOperar(familia.id);
  const lista = consulta.data ? acompanhar(consulta.data,hoje,mes) : [];
  const esperado = lista.find(o=>o.categoriaId===categoriaId)?.valorCentavos ?? 0;
  const atual = hoje.slice(0,7);
  return <>
    <label className="grid gap-1">Mês do orçamento
      <select className={classes.selecao} value={mes} disabled={op.isPending} onChange={e=>mudar(e.target.value)}>
        {Array.from({length:13},(_,i)=>mover(atual,i-1)).map(m=><option key={m} value={m}>{nomeMes(m)}</option>)}
      </select>
    </label>
    {consulta.error ? <button onClick={()=>void consulta.refetch()}>Tentar novamente</button> : !consulta.data ? <p>Carregando…</p> : <>
      {pode(familia,"tetos") && mes>=atual && itens.length>0 && <section className={classes.cartao+" grid gap-3"}>
        <label className="grid gap-1">Categoria
          <select className={classes.selecao} disabled={op.isPending} value={categoriaId} onChange={e=>escolher(e.target.value)}>
            {itens.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <Editor key={mes+categoriaId+esperado} inicial={esperado} ocupado={op.isPending}
          salvar={valorCentavos=>op.mutate({acao:"orcamento",mes,categoriaId,valorCentavos,esperado},
            {onSuccess:()=>mostrarAviso({texto:valorCentavos?"Orçamento salvo.":"Limite removido."})})}/>
        {op.error && <p role="alert">{op.error.message}</p>}
      </section>}
      {!lista.length && <p>Nenhum limite neste mês.</p>}
      {lista.map(o=>{
        const nome = itens.find(c=>c.id===o.categoriaId)?.nome ?? o.categoriaId;
        return <section key={o.categoriaId} className={classes.cartao+" grid gap-2"}>
          <h2 className="font-bold">{nome}</h2>
          <p>Registrado {moeda(o.gasto)} de {moeda(o.valorCentavos)}</p>
          <BarraDeProgresso parte={o.gasto} total={o.valorCentavos} tom={o.risco?"perigo":o.alerta?"aviso":"sucesso"} rotulo={nome}/>
          {mes===atual && <p>Projeção {moeda(o.previsto)}</p>}
          <p className={o.risco?classes.valorDeFalta:o.alerta?classes.situacaoAtencao:""}>
            {o.gasto>o.valorCentavos?"Limite excedido":o.risco?"Risco de ultrapassar o limite":o.alerta?"80% ou mais comprometidos":"Dentro do limite"}
          </p>
        </section>;
      })}
      {mes===atual && <p className={classes.ajudaDoCampo}>Projeção pelo ritmo diário dos vencimentos até hoje, considerando pelo menos o total já registrado. Uma conta grande no início do mês pode elevar a estimativa.</p>}
    </>}
  </>;
}

function Editor({inicial,ocupado,salvar}:{inicial:number;ocupado:boolean;salvar:(v:number)=>void}) {
  const [valor,mudar] = useState(inicial);
  return <>
    <label>Limite mensal<CampoDeValor tamanho="normal" centavos={valor} aoMudar={mudar}/></label>
    <button className={classes.botaoPrimario} disabled={ocupado||valor<=0||valor===inicial} onClick={()=>salvar(valor)}>Salvar limite</button>
    {inicial>0 && <button className={classes.botaoPerigoSuave} disabled={ocupado} onClick={()=>salvar(0)}>Remover limite</button>}
  </>;
}
