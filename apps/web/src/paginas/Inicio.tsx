import { pode } from "../api/financeiro";
import { useState } from "react";
import { PrimeirosPassos } from "../componentes/PrimeirosPassos";
import { DicaDaCaju } from "../componentes/Caju";
import { Link } from "react-router";
import { useAnalise, useCategorias, useResumo, type Resumo, type Categoria } from "../api/financeiro";
import { useValoresOcultos, usePreferencias, useSalvarPreferencias } from "../api/usuario";
import { Icone, type NomeDoIcone } from "../componentes/Icone";
import { LinhaDeFatura } from "../componentes/LinhaDeFatura";
import { LinhaDeLancamento } from "../componentes/LinhaDeLancamento";
import { ValorProtegido } from "../componentes/ValorProtegido";
import { BarraDeProgresso, EsqueletoDeLista, EstadoDeErro, IconeEmCirculo, type TomVisual } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { deslocarMes, formatarDataCurta, formatarNomeDoMes } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";

export function Inicio() {
  const textos = useTextos();
  const { familia, abrirRapido } = useFamiliaAtual();
  const ocultos = useValoresOcultos();
  const [grafico, mostrarGrafico] = useState(false);
  const resumo = useResumo({ familiaId: familia.id });
  const categorias = useCategorias({ familiaId: familia.id });

  return (
    <main className={classes.pagina}>
      <header className="flex items-center justify-between gap-3">
        <h1 className={classes.tituloDaPagina}>{textos.inicio.titulo}</h1>
        <div className="flex items-center gap-2">
          <Link to="/menu?buscar=1" aria-label="Buscar" className={classes.botaoDeIcone}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></Link>
          {!ocultos && resumo.data && <button type="button" aria-expanded={grafico} title="Gastos por categoria"
            aria-label="Gastos por categoria" className={grafico ? classes.botaoPrimario : classes.botaoDeIcone}
            onClick={()=>mostrarGrafico(!grafico)}><Icone nome="grafico" /></button>}
          <span data-guia="privacidade"><BotaoDeOcultarValores /></span>
        </div>
      </header>
      {resumo.isPending && <EsqueletoDeLista linhas={4} />}
      {resumo.isError && <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(resumo.error.message)} aoTentarDeNovo={() => void resumo.refetch()} />}
      {resumo.data && !resumo.isError && (
        <>
          {!ocultos && resumo.data.contas.length === 1 && resumo.data.contas[0]?.padrao &&
            !resumo.data.mes.entradasCentavos && !resumo.data.mes.saidasCentavos &&
            !resumo.data.proximosVencimentos.length && !resumo.data.faturasAPagar.length &&
            <PrimeirosPassos key={familia.id} inicio />}
          <section className={classes.cartaoDestaque+" grid gap-4 [overflow-wrap:anywhere]"}>
            <Link data-guia="saldo" to="/contas" className="grid gap-1">
              <span className="flex items-center justify-between gap-2 text-sm font-bold">
                Quanto posso gastar até o fim do mês?
                <span className="flex items-center text-destaque-claro">{textos.inicio.verContas}<Icone nome="seguir" tamanho={16}/></span>
              </span>
              <strong className={"text-3xl font-black tabular-nums sm:text-4xl "+(resumo.data.mes.livreCentavos<0?classes.valorDeFalta:"")}>
                <ValorProtegido>{formatarCentavos(Math.max(0,resumo.data.mes.livreCentavos))}</ValorProtegido>
              </strong>
            </Link>
            <div className={classes.textoPequenoSuave}>
              {resumo.data.mes.livreCentavos<0 && <p className={classes.valorDeFalta}>Faltam <ValorProtegido>{formatarCentavos(-resumo.data.mes.livreCentavos)}</ValorProtegido> para cobrir os compromissos.</p>}
              Saldo em contas · <ValorProtegido>{formatarCentavos(resumo.data.saldoDisponivelCentavos)}</ValorProtegido>
              <p>Descontamos contas, faturas e aportes pendentes até o fim do mês. Sem contar receitas futuras ou limite de crédito.</p>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-borda pt-3 text-sm">
              <Link to="/metas"><span className={"block "+classes.textoPequenoSuave}>Reservado em metas</span>
                <strong><ValorProtegido>{formatarCentavos(resumo.data.saldoReservadoCentavos)}</ValorProtegido></strong>
              </Link>
              <Link to="/planejamento"><span className={"block "+classes.textoPequenoSuave}>Se receber tudo até o fim do mês</span>
                <strong className={resumo.data.mes.saldoPrevistoNoFimDoMesCentavos<0 ? classes.valorDeFalta : ""}>
                  <ValorProtegido>{formatarCentavos(resumo.data.mes.saldoPrevistoNoFimDoMesCentavos)}</ValorProtegido>
                </strong>
              </Link>
            </div>
            <p className={classes.textoPequenoSuave}>Total com reservas · <ValorProtegido>{formatarCentavos(resumo.data.saldoTotalCentavos)}</ValorProtegido></p>
          </section>
          {!ocultos && grafico && <GastosDoMes key={resumo.data.mes.mes} familiaId={familia.id} mes={resumo.data.mes.mes} categorias={categorias.data??[]}/>}
          {pode(familia,"lancar") && <button className={classes.botaoPrimario} onClick={()=>abrirRapido()}>Lançar rápido</button>}
          <Agenda resumo={resumo.data} categorias={categorias.data ?? []}/>
          {categorias.isError && <EstadoDeErro mensagem={categorias.error.message} aoTentarDeNovo={()=>void categorias.refetch()}/>}
          <ResumoDoMes mes={resumo.data.mes}/>
          <div className="empty:hidden"><DicaDaCaju resumo={resumo.data} /></div>
        </>
      )}
      <Link to="/planejamento" className={classes.botaoSecundario}><Icone nome="alta" />{textos.gestao.plano}</Link>
    </main>
  );
}

function GastosDoMes({familiaId,mes:inicial,categorias}:{familiaId:string;mes:string;categorias:Categoria[]}) {
  const [mes,escolher]=useState(inicial);
  const consulta=useAnalise(familiaId,mes);
  if(consulta.isError) return <EstadoDeErro mensagem="Não foi possível carregar os gastos por categoria." aoTentarDeNovo={()=>void consulta.refetch()}/>;
  if(!consulta.data) return <EsqueletoDeLista linhas={2}/>;
  const valores=Object.entries(consulta.data.mensal[mes]?.porCategoriaCentavos??{}).filter(([,n])=>n!==0).sort((a,b)=>b[1]-a[1]);
  const total=valores.reduce((s,[,n])=>s+Math.max(0,n),0);
  function linha([id,n]:[string,number]) {
    const fracao=total>0 && n>0?n/total:0;
    return <div key={id} className="grid gap-1 text-sm">
      <div className="flex flex-wrap justify-between gap-1"><span>{categorias.find(c=>c.id===id)?.nome??"Sem categoria"}</span>
        <b>{formatarCentavos(n)} · {n<0?"crédito":fracao.toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1})}</b>
      </div>
      {n>0 && <div aria-hidden className="h-2 rounded-full bg-superficie-alta">
        <div className="h-full rounded-full bg-destaque" style={{width:fracao*100+"%"}}/>
      </div>}
    </div>;
  }
  return <section className={classes.cartao+" grid gap-3"}>
    <h2 className="font-semibold">Gastos por categoria</h2>
    <div className="flex items-center justify-between gap-2 text-sm">
      <button className={classes.botaoDeIcone} aria-label="Gastos do mês anterior" onClick={()=>escolher(deslocarMes({mes,deslocamento:-1}))}><Icone nome="voltar"/></button>
      <button className="font-semibold" title="Voltar ao mês atual" onClick={()=>escolher(inicial)}>{formatarNomeDoMes({mes})}</button>
      <button className={classes.botaoDeIcone} aria-label="Gastos do próximo mês" onClick={()=>escolher(deslocarMes({mes,deslocamento:1}))}><Icone nome="seguir"/></button>
    </div>
    <p className={classes.textoPequenoSuave}>{valores.length?
      "Contas e cartões por vencimento · "+formatarCentavos(total)+" em despesas pagas e em aberto.":
      "Nenhuma despesa registrada com vencimento neste mês."}</p>
    {valores.slice(0,4).map(linha)}
    {valores.length>4 && <details><summary className="cursor-pointer text-sm">Mais {valores.length-4} categorias</summary>
      <div className="mt-3 grid gap-3">{valores.slice(4).map(linha)}</div></details>}
  </section>;
}

function Agenda({ resumo, categorias }: { resumo: Resumo; categorias: Categoria[] }) {
  const itens = [
    ...[...(resumo.despesasVencidas ?? []), ...resumo.proximosVencimentos].map(l=>({
      data:l.vencimento, pagar:l.tipo==="despesa"?l.abertoCentavos:0,
      linha:<LinhaDeLancamento key={l.id} lancamento={l} categorias={categorias}/>
    })),
    ...resumo.faturasAPagar.map(f=>({
      data:f.vencimento, pagar:f.abertoCentavos,
      linha:<LinhaDeFatura key={"f"+f.id} fatura={f}/>
    })),
  ].sort((a,b)=>a.data.localeCompare(b.data)||b.pagar-a.pagar);
  const atrasos = itens.filter(i=>i.data<resumo.hoje);
  const hoje = itens.filter(i=>i.data===resumo.hoje);
  const depois = itens.filter(i=>i.data>resumo.hoje);
  const pagarHoje = hoje.reduce((s,i)=>s+i.pagar,0);
  const lista = (grupo:typeof itens) => <ul className="mt-2 grid gap-2">{grupo.map(i=>i.linha)}</ul>;
  return <section id="vencimentos" className="grid scroll-mt-20 gap-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-extrabold">Hoje · {formatarDataCurta({data:resumo.hoje})}</h2>
      <Link to="/lancamentos" className={classes.linkDeAcao}>Ver lançamentos <Icone nome="seguir" tamanho={16}/></Link>
    </div>
    {atrasos.length>0 && <details className="rounded-2xl border border-perigo/40 bg-perigo-fundo p-3">
      <summary className="cursor-pointer font-bold text-perigo">Em atraso ({atrasos.length}) · <ValorProtegido>{formatarCentavos(resumo.vencidos.totalCentavos)}</ValorProtegido></summary>
      {lista(atrasos)}
    </details>}
    {hoje.length ? <div>
      <p className={classes.textoSuave}>A pagar hoje · <ValorProtegido>{formatarCentavos(pagarHoje)}</ValorProtegido></p>
      {lista(hoje.slice(0,3))}
      {hoje.length>3 && <details><summary className="mt-2 cursor-pointer py-2 text-sm font-bold text-destaque-claro">Ver mais {hoje.length-3} de hoje</summary>{lista(hoje.slice(3))}</details>}
    </div> : <p className={classes.textoSuave}>Nenhum vencimento registrado para hoje.</p>}
    <details className={classes.cartaoCompacto}>
      <summary className="cursor-pointer text-sm font-bold">Hoje e próximos 7 dias
        <span className="mt-2 grid grid-cols-2 gap-2 [overflow-wrap:anywhere]">
          <span><span className={"block font-normal "+classes.textoPequenoSuave}>A pagar</span><ValorProtegido>{formatarCentavos(resumo.aPagarNosProximosDiasCentavos)}</ValorProtegido></span>
          <span className="text-sucesso"><span className={"block font-normal "+classes.textoPequenoSuave}>A receber</span><ValorProtegido>{formatarCentavos(resumo.aReceberNosProximosDiasCentavos)}</ValorProtegido></span>
        </span>
      </summary>
      <p className={"mt-3 "+classes.textoPequenoSuave}>{depois.length?"A partir de amanhã":"Sem outros vencimentos nos próximos sete dias."}</p>
      {lista(depois)}
    </details>
  </section>;
}

function BotaoDeOcultarValores() {
  const textos = useTextos();
  const preferencias = usePreferencias({ ativo: true });
  const salvar = useSalvarPreferencias();
  const ocultos = preferencias.data?.ocultarValores ?? false;
  return (
    <button
      type="button"
      aria-pressed={ocultos}
      aria-label={ocultos ? textos.configuracoes.mostrarValores : textos.configuracoes.ocultarValores}
      disabled={!preferencias.data}
      onClick={() => salvar.mutate({ ocultarValores: !ocultos })}
      className={classes.botaoDeIcone}
    >
      <Icone nome={ocultos ? "olhoFechado" : "olho"} />
    </button>
  );
}

function ResumoDoMes({ mes }: { mes: Resumo["mes"] }) {
  const textos = useTextos();
  const sobra = mes.resultadoCentavos >= 0;
  return (
    <Link to="/lancamentos" className={`${classes.cartao} flex flex-col gap-4`}>
      <span className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Icone nome="grafico" tamanho={18} />
          <span className="first-letter:uppercase">{textos.inicio.resumoDoMes(formatarNomeDoMes({ mes: mes.mes }))}</span>
        </span>
        <Icone nome="seguir" tamanho={16} />
      </span>
      <LinhaDoResumo
        icone="entrada"
        tom="sucesso"
        rotulo={textos.inicio.entradas}
        valor={mes.entradasCentavos}
        parte={mes.recebidoCentavos}
        detalhe={textos.inicio.recebido(formatarCentavos(mes.recebidoCentavos))}
      />
      <LinhaDoResumo
        icone="saida"
        tom="perigo"
        rotulo={textos.inicio.saidas}
        valor={mes.saidasCentavos}
        parte={mes.pagoCentavos}
        detalhe={textos.inicio.pago(formatarCentavos(mes.pagoCentavos))}
      />
      {mes.assinaturasCentavos > 0 && <p className={classes.textoPequenoSuave}>Saídas incluem <ValorProtegido>{formatarCentavos(mes.assinaturasCentavos)}</ValorProtegido> em assinaturas previstas.</p>}
      {mes.paraGuardarCentavos > 0 && (
        <LinhaDoResumo
          icone="meta"
          tom="destaque"
          rotulo={textos.metas.paraGuardarNoMes}
          valor={mes.paraGuardarCentavos}
          parte={mes.guardadoCentavos}
          detalhe={textos.metas.guardadoNoResumo(formatarCentavos(mes.guardadoCentavos))}
        />
      )}
      <span className="flex items-center justify-between gap-3 border-t border-borda pt-3">
        <span className={classes.textoSuave}>{sobra ? textos.inicio.sobraDoMes : textos.inicio.faltaNoMes}</span>
        <span className={`font-bold tabular-nums ${sobra ? classes.valorDeSobra : classes.valorDeFalta}`}><ValorProtegido>{formatarCentavos(Math.abs(mes.resultadoCentavos))}</ValorProtegido></span>
      </span>
    </Link>
  );
}

function LinhaDoResumo({
  icone,
  tom,
  rotulo,
  valor,
  parte,
  detalhe,
}: {
  icone: NomeDoIcone;
  tom: TomVisual;
  rotulo: string;
  valor: number;
  parte: number;
  detalhe: string;
}) {
  return (
    <span className="flex items-center gap-3">
      <IconeEmCirculo icone={icone} tom={tom} tamanho="pequeno" />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-medium">{rotulo}</span>
          <span className="font-semibold tabular-nums"><ValorProtegido>{formatarCentavos(valor)}</ValorProtegido></span>
        </span>
        <BarraDeProgresso parte={parte} total={valor} tom={tom} rotulo={detalhe} />
        <span className={classes.textoPequenoSuave}><ValorProtegido>{detalhe}</ValorProtegido></span>
      </span>
    </span>
  );
}
