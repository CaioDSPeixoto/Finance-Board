import { Fala } from "../componentes/Radical";
import { formatarCentavos as moeda } from "../utilidades/dinheiro";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { pode, useAnalise, useLancamentos, useMetas } from "../api/financeiro";
import { useValoresOcultos } from "../api/usuario";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { CarregamentoCaju } from "../componentes/CarregamentoCaju";
import { ExpressaoDaCaju } from "../componentes/ExpressaoDaCaju";
import { Icone } from "../componentes/Icone";
import { EstadoDeErro } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { deslocarMes, formatarNomeDoMes, obterHojeNoFuso } from "../utilidades/datas";
import { jornada } from "../utilidades/jornada";

export function Jornada() {
  const {familia} = useFamiliaAtual();
  const ocultos = useValoresOcultos();
  const mes = obterHojeNoFuso({fuso:familia.fuso}).slice(0,7);
  return <main className={classes.pagina}>
    <CabecalhoDeSubpagina titulo="Conquistas"/>
    {ocultos ? <p className={classes.cartao}>As conquistas ficam ocultas no modo privado.</p> :
      <Colecao key={familia.id+mes} mes={mes}/>}
  </main>;
}

const filtros = ["Todos","A conquistar","Obtidos"] as const;

function Colecao({mes}:{mes:string}) {
  const {familia} = useFamiliaAtual();
  const familiaId = familia.id;
  const metas = useMetas({familiaId});
  const registros = useLancamentos({familiaId,mes});
  const dados = useAnalise(familiaId,mes);
  const [ver,abrir]=useState(false);
  const [filtro,filtrar] = useState<typeof filtros[number]>("Todos");
  const detalhe = useRef<HTMLElement>(null);
  const [foco,escolher] = useState("");
  const erro = [metas,registros,dados].find(q=>q.isError);
  if (erro) return <EstadoDeErro mensagem="Não foi possível atualizar as conquistas." aoTentarDeNovo={()=>void erro.refetch()}/>;
  if (!metas.data || !registros.data || !dados.data) return <CarregamentoCaju modo="plano"/>;

  const {lista,ganhos,nivel,nome,proximo,meses} = jornada(mes,metas.data,registros.data,dados.data);
  const visiveis = lista.filter(s=>filtro==="Todos" || s.completo===(filtro==="Obtidos"));
  const atual = visiveis.find(s=>s.id===foco) ?? visiveis.find(s=>!s.completo) ?? visiveis[0];
  const periodo = [-3,-2,-1,0].map(deslocamento=>deslocarMes({mes,deslocamento}));
  const podeAgir = atual && (
    atual.id==="meta" ? pode(familia,"metas") : atual.id==="inicio" ? pode(familia,"lancar") :
    atual.id==="categorias" ? pode(familia,"editar") : pode(familia,"pagar"));
  return <>
    <details className={classes.cartao} onToggle={e=>abrir(e.currentTarget.open)}>
      <summary className="cursor-pointer font-bold">Retrospectiva da Caju</summary>
      {ver && <Retrospectiva familiaId={familiaId} atual={mes}/>}
    </details>
    <section className={classes.cartao+" grid gap-3 bg-destaque-fundo"}>
      <div className="flex items-center gap-3">
        <ExpressaoDaCaju tipo={ganhos===lista.length?"feliz":"muda"}/>
        <div className="min-w-0">
          <p className="break-words text-sm text-texto-suave">{familia.nome} · Nível {nivel+1}</p>
          <h2 className="text-xl font-bold">{nome}</h2>
          <p className="text-sm">{ganhos} de {lista.length} selos da família</p>
        </div>
      </div>
      <div aria-hidden className="grid grid-cols-8 gap-1">
        {lista.map((s,i)=><span key={s.id} className={"h-2 rounded-full "+(i<ganhos?"bg-destaque-claro":"bg-superficie-alta")}/>)}
      </div>
      <p className="text-sm"><Fala key={ganhos} tom={proximo?"missao":"conquista"}/>{proximo ? (ganhos%2?"Falta um selo":"Faltam dois selos")+" para chegar a "+proximo+"." :
        "Coleção completa! A Caju comemora com a família."}</p>
    </section>
    <div role="group" aria-label="Filtrar selos" className="flex flex-wrap gap-1 text-sm max-sm:[&>button]:grow max-sm:[&>button]:px-1 sm:gap-2">
      {filtros.map(f=><button key={f} type="button" aria-pressed={filtro===f}
        className={filtro===f?classes.botaoPrimario:classes.botaoSecundario}
        onClick={()=>{filtrar(f);escolher("")}}>{f}</button>)}
    </div>
    {atual ? <>
      <section ref={detalhe} aria-live="polite" className={classes.cartao+" grid scroll-mt-20 gap-2"}>
        <div className="flex items-center gap-3">
          <ExpressaoDaCaju key={atual.id} tipo={atual.completo && foco===atual.id?"festa":atual.completo?"selo":"livro"}/>
          <div><p className="text-sm text-texto-suave">{atual.completo?"Selo obtido":"Missão da família"}</p>
            <h2 className="text-lg font-semibold">{atual.nome}</h2></div>
        </div>
        <p className="text-sm"><Fala key={atual.id} tom={atual.completo?"conquista":"missao"}/>{atual.descricao}</p>
        {!atual.completo && !podeAgir && <p className={classes.ajudaDoCampo}>Quem tem permissão na família pode completar esta missão.</p>}
        <Link className={classes.linkDeAcao} to={atual.rota}>{atual.acao}</Link>
      </section>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="group" aria-label="Escolha um selo para conhecer a missão">
        {visiveis.map(s=><button key={s.id} type="button" aria-pressed={s.id===atual.id} onClick={()=>{escolher(s.id);detalhe.current?.scrollIntoView({block:"nearest"})}}
          className={"grid min-w-0 content-start justify-items-center gap-2 rounded-2xl border px-2 py-4 text-sm "+
            (s.id===atual.id?"border-destaque bg-destaque-fundo":"border-borda bg-superficie")}>
          <span className={"grid size-12 place-items-center rounded-full "+(s.completo?"bg-destaque text-texto-sobre-destaque":"bg-superficie-alta text-texto-suave")}>
            <Icone nome={s.icone} tamanho={24}/>
          </span>
          <strong>{s.nome}</strong>
          <span>{s.completo?"✓ Obtido":s.id==="metade" || s.id==="colheita"?s.atual+"% de "+s.alvo+"%":s.atual+" de "+s.alvo}</span>
        </button>)}
      </div>
    </> : <p role="status">{filtro==="Obtidos"?"Escolha uma missão em A conquistar para começar.":"Todos os selos foram obtidos!"}</p>}
    <section className={classes.cartao+" grid gap-3"}>
      <h2 className={classes.tituloDaSecao}>Ritmo de aportes</h2>
      <div className="grid grid-cols-4 gap-1">
        {periodo.map(m=>{
          const rotulo = formatarNomeDoMes({mes:m});
          return <div key={m} className="grid justify-items-center gap-1 text-sm">
            <span aria-hidden className="capitalize">{rotulo.slice(0,3)}</span>
            <span aria-hidden>{meses.has(m)?"✓":"—"}</span>
            <span className="sr-only">{rotulo} · {meses.has(m)?"com aporte":"sem aporte"}</span>
          </div>;
        })}
      </div>
      <Link className={classes.linkDeAcao} to="/metas">Conferir aportes por meta</Link>
    </section>
    <p className={classes.ajudaDoCampo}>Referência de {formatarNomeDoMes({mes})}. Os selos refletem os registros atuais e podem mudar com estornos, edições ou a virada do mês. Nenhum gasto extra é necessário.</p>
  </>;
}

function Retrospectiva({familiaId,atual}:{familiaId:string;atual:string}){
  const [anual,alternar]=useState(false);
  const [mes,escolher]=useState(atual);
  const dados=useAnalise(familiaId,mes,anual);
  const meses=Object.entries(dados.data?.mensal??{}).filter(([m])=>anual?m.startsWith(mes.slice(0,4)) && m<=atual:m===mes);
  const total=meses.reduce((s,[,m])=>s+m.fluxoRealizadoCentavos,0);
  const positivos=meses.filter(([,m])=>m.fluxoRealizadoCentavos>0).length;
  const despesas=meses.reduce((s,[,m])=>s+m.despesasCentavos,0);
  return <div className="grid gap-3 pt-3">
    <div className={classes.segmentado}>{["Mês","Ano"].map((nome,i)=><button key={nome}
      className={classes.opcaoDoSegmentado+(anual===!!i?" bg-destaque-fundo text-destaque-claro":"")}
      aria-pressed={anual===!!i} onClick={()=>alternar(!!i)}>{nome}</button>)}</div>
    <div className="flex items-center justify-between">
      {[-1,0,1].map(i=>i===0?<strong key={i}>{anual?mes.slice(0,4):formatarNomeDoMes({mes})}</strong>:
        <button key={i} aria-label={i<0?"Período anterior":"Próximo período"} className={classes.botaoDeIcone}
          disabled={i>0 && (anual?mes.slice(0,4)===atual.slice(0,4):mes>=atual)}
          onClick={()=>{const m=deslocarMes({mes,deslocamento:i*(anual?12:1)});escolher(m>atual?atual:m)}}>
          <Icone nome={i<0?"voltar":"seguir"}/></button>)}
    </div>
    {dados.error?<button onClick={()=>void dados.refetch()}>Tentar novamente</button>:!dados.data?"Buscando histórico…":!meses.length?"Sem movimentos neste período.":<>
      <div className="flex items-center gap-3"><ExpressaoDaCaju tipo={total>0?"brilho":"atenta"}/>
        <div>Fluxo realizado <strong className="block text-xl">{moeda(total)}</strong>
        <p className="text-sm">Despesas por vencimento · {moeda(despesas)}</p></div></div>
      {anual && <p>Meses com fluxo positivo · {positivos} de {meses.length}.</p>}
      <p className="text-sm">{total>0?"Entrou mais do que saiu. Confira as próximas contas antes de guardar parte da diferença.":total<0?"Saiu mais do que entrou. Confira os próximos vencimentos em Planejar.":"O fluxo líquido realizado foi zero. Confira os valores pendentes antes de decidir."}</p>
      <Link className={classes.linkDeAcao} to={total>0?"/metas":"/planejamento"}>{total>0?"Ver metas":"Planejar"}</Link>
    </>}
  </div>
}
