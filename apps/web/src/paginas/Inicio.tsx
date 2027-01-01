import { CampoDeValor } from "../componentes/CampoDeValor";
import { Fala, IconeCaju } from "../componentes/Radical";
import { protegerVirada } from "../utilidades/alertasCaju";
import { NavegacaoMensal } from "../componentes/NavegacaoMensal";
import { pode, usePainel, useMetas, useRitmo } from "../api/financeiro";
import { useState } from "react";
import { PrimeirosPassos } from "../componentes/PrimeirosPassos";
import { DicaDaCaju } from "../componentes/Caju";
import { Link } from "react-router";
import { useAnalise, useCategorias, useResumo, type Resumo, type Categoria } from "../api/financeiro";
import { useUsuarioAtual, useValoresOcultos, usePreferencias, useSalvarPreferencias } from "../api/usuario";
import { Icone, type NomeDoIcone } from "../componentes/Icone";
import { LinhaDeFatura } from "../componentes/LinhaDeFatura";
import { LinhaDeLancamento } from "../componentes/LinhaDeLancamento";
import { ValorProtegido } from "../componentes/ValorProtegido";
import { BarraDeProgresso, EsqueletoDeLista, EstadoDeErro, IconeEmCirculo, type TomVisual } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { obterHojeNoFuso, deslocarMes, formatarDataCurta, formatarNomeDoMes } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";

export function Inicio() {
  const textos = useTextos();
  const { familia, abrirRapido, abrirLancamento } = useFamiliaAtual();
  const ocultos = useValoresOcultos();
  const [grafico, mostrarGrafico] = useState(false);
  const atual = obterHojeNoFuso({fuso:familia.fuso}).slice(0,7);
  const [escolha,selecionar]=useState<string>();
  const mes=escolha ?? atual;
  const resumo = useResumo({ familiaId: familia.id, enabled:mes===atual });
  const lancar=pode(familia,"lancar");
  const acao=pode(familia,"lancar","comprar","fixos") && <button data-guia="lancar" className={classes.botaoPrimario}
    onClick={()=>(lancar || mes!==atual) ? abrirRapido(undefined,mes===atual?undefined:mes) : abrirLancamento()}>
    <Icone nome="mais"/> {mes===atual && lancar?"Lançar rápido":"Novo lançamento"}
  </button>;
  const plano=useRitmo(familia.id,mes===atual && !!resumo.data && !resumo.data.proximaEntradaMes && !ocultos);
  const uid=useUsuarioAtual().data?.uid;
  const chave="sem-opcionais:"+uid+":"+familia.id;
  const [preferencia,definir]=useState<{chave:string;sem:boolean}>();
  const sem=preferencia?.chave===chave?preferencia.sem:(()=>{
    try{return localStorage.getItem(chave)==="1"}catch{return false}
  })();
  function alterar(sem:boolean){
    definir({chave,sem});
    try{localStorage.setItem(chave,sem?"1":"0")}catch{/* somente nesta sessão */}
  }
  const metas=useMetas({familiaId:familia.id,enabled:mes===atual && !!resumo.data && !sem && !ocultos});
  const extras=sem?0:(metas.data??[]).reduce((s,m)=>s+(!m.prazoMes && m.situacao==="ativa" && m.plano?.mes===mes?
    Math.min(m.faltaCentavos,Math.max(0,m.plano.sugestaoCentavos-m.plano.guardadoNoMesCentavos)):0),0);
  const r=resumo.data;
  const entrada=r?.proximaEntradaMes??plano.data?.recebimentos.map(e=>e.data).filter(d=>r && d>=r.hoje).sort()[0];
  const virada=r?.proximaEntradaMes?0:entrada?plano.data!.compromissos.reduce((s,c)=>s+(c.data.slice(0,7)>atual && c.data<=entrada?c.valorCentavos:0),0):r?protegerVirada(r):0;
  const calculando=!ocultos && ((!r?.proximaEntradaMes && plano.isPending) || (!sem && metas.isPending));
  const falha = !ocultos && ((!r?.proximaEntradaMes && plano.isError) || (!sem && metas.isError));
  const livre=(r?.mes.livreCentavos??0)-virada-extras;
  const fim = entrada ?? deslocarMes({mes:atual,deslocamento:1})+"-01";
  const dias = Math.max(1,(Date.parse(fim)-Date.parse(r?.hoje??fim))/86400000);
  const diario = Math.floor(Math.max(0,livre)/dias);
  const categorias = useCategorias({ familiaId: familia.id });

  return (
    <main className={classes.pagina}>
      <header className="flex items-center justify-between gap-3">
        <h1 className={classes.tituloDaPagina}>{textos.inicio.titulo}</h1>
        <div className="flex items-center gap-2">
          <Link to="/menu?buscar=1" aria-label="Buscar" className={classes.botaoDeIcone}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></Link>
          {!ocultos && <button type="button" aria-expanded={grafico} title="Gastos por categoria"
            aria-label="Gastos por categoria" className={grafico ? classes.botaoPrimario : classes.botaoDeIcone}
            onClick={()=>mostrarGrafico(!grafico)}><Icone nome="grafico" /></button>}
          <span data-guia="privacidade"><BotaoDeOcultarValores /></span>
        </div>
      </header>
      <NavegacaoMensal mes={mes} mesAtual={atual} ultimo={deslocarMes({mes:atual,deslocamento:11})}
        setMes={m=>selecionar(m===atual?undefined:m)}/>
      {mes!==atual ? <>
        {mes>atual ? <Previsao familiaId={familia.id} mes={mes}/> : <Historico familiaId={familia.id} mes={mes}/>}
        {acao}
        {!ocultos && grafico && <GastosDoMes familiaId={familia.id} mes={mes} categorias={categorias.data??[]}/>}
        <Link className={classes.linkDeAcao} to={"/lancamentos?mes="+mes}>Ver lançamentos de {formatarNomeDoMes({mes})}</Link>
      </> : <>
      {resumo.isPending && <EsqueletoDeLista linhas={4} />}
      {resumo.isError && <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(resumo.error.message)} aoTentarDeNovo={() => void resumo.refetch()} />}
      {resumo.data && !resumo.isError && (
        <>
          <section className={classes.cartaoDestaque+" grid gap-4 [overflow-wrap:anywhere]"}>
            <Link data-guia="saldo" to="/contas" className="grid gap-1">
              <span className="flex items-center justify-between gap-2 text-sm font-bold">
                Quanto posso gastar hoje?
                <span className="flex items-center text-destaque-claro">{textos.inicio.verContas}<Icone nome="seguir" tamanho={16}/></span>
              </span>
              <strong className={"text-3xl font-black tabular-nums sm:text-4xl "+(livre<0?classes.valorDeFalta:"")}>
                <ValorProtegido>{falha?"Indisponível":calculando?"Calculando…":formatarCentavos(diario)}</ValorProtegido>
              </strong>
            </Link>
            {!falha && !calculando && <Ritmo dias={dias} resumo={resumo.data} familiaId={familia.id} livre={livre} entrada={entrada} extras={extras} sem={sem} mudar={alterar}/>}
            {falha && <p role="alert">Não foi possível conferir todos os compromissos. <button className={classes.linkDeAcao} onClick={()=>{if(!r?.proximaEntradaMes && plano.isError) void plano.refetch(); if(!sem && metas.isError) void metas.refetch()}}>Tentar novamente</button></p>}
            <div className={classes.textoPequenoSuave}>
              {!falha && !calculando && livre<0 && <p className={classes.valorDeFalta}>Faltam <ValorProtegido>{formatarCentavos(-livre)}</ValorProtegido> para cobrir o plano selecionado.</p>}
              Saldo em contas · <ValorProtegido>{formatarCentavos(resumo.data.saldoDisponivelCentavos)}</ValorProtegido>
              <p>Descontamos as contas do mês e as metas incluídas. Entradas futuras e crédito ficam de fora.</p>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-borda pt-3 text-sm">
              <Link to="/metas"><span className={"block "+classes.textoPequenoSuave}>Reservado em metas</span>
                <strong><ValorProtegido>{formatarCentavos(resumo.data.saldoReservadoCentavos)}</ValorProtegido></strong>
              </Link>
              <Link to="/planejamento"><span className={"block "+classes.textoPequenoSuave}>Saldo previsto sem receitas atrasadas</span>
                <strong className={resumo.data.mes.saldoPrevistoNoFimDoMesCentavos<0 ? classes.valorDeFalta : ""}>
                  <ValorProtegido>{formatarCentavos(resumo.data.mes.saldoPrevistoNoFimDoMesCentavos)}</ValorProtegido>
                </strong>
              </Link>
            </div>
            <p className={classes.textoPequenoSuave}>Total com reservas · <ValorProtegido>{formatarCentavos(resumo.data.saldoTotalCentavos)}</ValorProtegido></p>
          </section>
          {!ocultos && grafico && <GastosDoMes key={resumo.data.mes.mes} familiaId={familia.id} mes={resumo.data.mes.mes} categorias={categorias.data??[]}/>}
          {acao}
          {!ocultos && resumo.data.contas.length === 1 && resumo.data.contas[0]?.padrao &&
            !resumo.data.mes.entradasCentavos && !resumo.data.mes.saidasCentavos &&
            !resumo.data.proximosVencimentos.length && !resumo.data.faturasAPagar.length &&
            <PrimeirosPassos key={familia.id} inicio />}
          <Agenda resumo={resumo.data} categorias={categorias.data ?? []}/>
          {categorias.isError && <EstadoDeErro mensagem={categorias.error.message} aoTentarDeNovo={()=>void categorias.refetch()}/>}
          <ResumoDoMes mes={resumo.data.mes}/>
          {!ocultos && <button className={classes.botaoSecundario} onClick={()=>{selecionar(deslocarMes({mes:atual,deslocamento:-1}));window.scrollTo(0,0)}}>Ver fechamento do mês anterior</button>}
          <div className="empty:hidden"><DicaDaCaju resumo={resumo.data} /></div>
        </>
      )}
      </>}
    </main>
  );
}

type Periodo={familiaId:string;mes:string};
function Previsao({familiaId,mes}:Periodo){
  const plano=usePainel(familiaId,"plano",true);
  if(plano.error) return <EstadoDeErro mensagem="Não foi possível calcular a previsão." aoTentarDeNovo={()=>void plano.refetch()}/>;
  if(!plano.data) return <EsqueletoDeLista linhas={3}/>;
  const m=plano.data.meses.find(item=>item.mes===mes);
  if(!m) return <p>Previsão indisponível para este mês.</p>;
  const livre=plano.data.meses.slice(1,plano.data.meses.indexOf(m)+1)
    .reduce((saldo,item)=>saldo-item.comprometidoCentavos,plano.data.livreCentavos);
  return <Balanco titulo="Quanto posso gastar neste mês?" valor={Math.max(0,livre)} detalhe="Do saldo de hoje, descontamos os compromissos até o fim deste mês, sem contar novas entradas."
    linhas={[...(livre<0?[["A cobrir com novas entradas",-livre] as [string,number]]:[]),["Entradas previstas",m.entradas],["Despesas previstas",m.despesas],["↳ Faturas incluídas",m.faturas],["↳ Assinaturas incluídas",m.assinaturas??0],["Para guardar",m.metas],["Saldo final com recebimentos",m.saldo]]}/>;
}
function Historico({familiaId,mes}:Periodo){
  const consulta=useAnalise(familiaId,mes);
  const privado=useValoresOcultos();
  if(consulta.error) return <EstadoDeErro mensagem="Não foi possível carregar o histórico." aoTentarDeNovo={()=>void consulta.refetch()}/>;
  if(!consulta.data) return <EsqueletoDeLista linhas={3}/>;
  const m=consulta.data.mensal[mes];
  if(!m) return <p>Sem registros neste mês.</p>;
  if(privado || m.recebido===undefined) return <Balanco titulo="Movimentação líquida" valor={m.fluxoRealizadoCentavos} detalhe="Fluxo do mês com ajustes." linhas={[]}/>;
  const anterior=consulta.data.mensal[deslocarMes({mes,deslocamento:-1})];
  const economia=m.recebido-m.pago;
  const diferenca=anterior ? economia-(anterior.recebido-anterior.pago) : null;
  const destaque=m.aportes>0?"Você guardou "+formatarCentavos(m.aportes)+" em metas.":
    diferenca!==null && diferenca>0?"Seu resultado melhorou em "+formatarCentavos(diferenca)+".":
    economia>0?"Você terminou o mês com folga.":"";
  const conselho=economia<0?"As saídas ultrapassaram as entradas. Confira os vencimentos do próximo mês.":
    diferenca!==null && diferenca<0?"A sobra diminuiu. Compare as maiores despesas antes de assumir novas parcelas.":
    economia>0?"Confira as contas em aberto antes de reforçar a reserva.":"Confira se todos os recebimentos e pagamentos foram registrados.";
  return <>
    <Balanco titulo={economia<0?"Faltou no mês":"Sobrou no mês"} valor={economia}
      detalhe="Entradas menos saídas efetivas, incluindo estornos. Transferências entre contas ficam de fora."
      linhas={[["Entrou",m.recebido],["Saiu",m.pago],["Aportes líquidos em metas",m.aportes],["Ajustes de saldo",m.ajustes],["Variação patrimonial estimada",m.variacaoPatrimonial]]}/>
    <section className={classes.cartao+" grid gap-2 text-sm"}>
      <div className="flex items-center gap-2"><IconeCaju classe="w-12" arte={economia>0?"trofeu":"aviso"}/><h2 className="font-bold">Fechamento da Caju</h2></div>
      <p><Fala tom={economia>0?"conquista":"aviso"}/>{destaque} {conselho}</p>
      {diferenca===null?<p>Sem registros no mês anterior para comparar.</p>:<p>Resultado em relação ao mês anterior · {diferenca===0?"igual":formatarCentavos(Math.abs(diferenca))+(diferenca>0?" a mais":" a menos")}</p>}
      <details><summary className={classes.linkDeAcao}>Como o patrimônio variou?</summary>
        <p>Estimativa das contas e cartões cadastrados. Inclui ajustes e desconta faturas líquidas no mês do vencimento, em vez de contar o pagamento delas de novo. Parcelas futuras entram quando vencem. Não representa o patrimônio total.</p>
        <p>Por vencimento · Entradas {formatarCentavos(m.entradasCentavos)} · Despesas {formatarCentavos(m.despesasCentavos)}</p>
        {anterior && <p>Variação anterior · {formatarCentavos(anterior.variacaoPatrimonial)}</p>}
      </details>
    </section>
  </>;
}
function Balanco({titulo,valor,detalhe,linhas}:{titulo:string;valor:number;detalhe:string;linhas:[string,number][]}){
  return <section className={classes.cartaoDestaque+" grid gap-3"}>
    <h2 className="font-bold">{titulo}</h2>
    <strong className={"text-3xl font-black "+(valor<0?classes.valorDeFalta:"")}><ValorProtegido>{formatarCentavos(valor)}</ValorProtegido></strong>
    <p className={classes.textoPequenoSuave}>{detalhe}</p>
    <dl className="grid gap-2 text-sm">{linhas.map(([nome,n])=><div className="flex flex-wrap justify-between gap-1" key={nome}>
      <dt>{nome}</dt><dd className="font-semibold"><ValorProtegido>{formatarCentavos(n)}</ValorProtegido></dd>
    </div>)}</dl>
  </section>;
}

function GastosDoMes({familiaId,mes,categorias}:{familiaId:string;mes:string;categorias:Categoria[]}) {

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

    <p className={classes.textoPequenoSuave}>{valores.length?
      "Contas e cartões por vencimento · "+formatarCentavos(total)+" em despesas pagas e em aberto.":
      "Nenhuma despesa registrada com vencimento neste mês."}</p>
    {valores.slice(0,4).map(linha)}
    {valores.length>4 && <details><summary className="cursor-pointer text-sm">Mais {valores.length-4} categorias</summary>
      <div className="mt-3 grid gap-3">{valores.slice(4).map(linha)}</div></details>}
  </section>;
}

function Ritmo({dias,resumo,familiaId,livre,entrada,extras,sem,mudar}:{dias:number;resumo:Resumo;familiaId:string;livre:number;entrada?:string;extras:number;sem:boolean;mudar:(v:boolean)=>void}){
  const [abrir,alternar]=useState(false);
  const plano=useRitmo(familiaId,abrir);
  const [preco,alterar]=useState(0);
  const semana=Math.min(7,dias);
  const ocultos=useValoresOcultos();
  const hoje=resumo.avulsosHojeCentavos??0;
  if(ocultos) return null;
  const anterior=plano.data?.despesasAnterioresCentavos;
  const delta=resumo.mes.saidasCentavos-(anterior??0);
  return <div className="grid gap-2 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <strong><ValorProtegido>{formatarCentavos(Math.max(0,livre))}</ValorProtegido> livres para {dias===1?"hoje":dias+" dias"}</strong>
      <button className={classes.linkDeAcao} aria-expanded={abrir} onClick={()=>alternar(!abrir)}>{abrir?"Fechar detalhes":"Ver cálculo"}</button>
    </div>
    <p>{semana>1 && formatarCentavos(Math.floor(Math.max(0,livre)*semana/dias))+" em "+semana+" dias · "}{entrada?"Próxima entrada em "+formatarDataCurta({data:entrada}):"Até o fim do mês"}</p>
    {hoje>Math.max(0,livre+hoje)/dias && <p>Os gastos avulsos pagos com vencimento hoje passaram do ritmo diário.</p>}
    {abrir && <div className={classes.cartaoCompacto+" grid gap-2"} role="status">
      <p>Saldo {formatarCentavos(resumo.saldoDisponivelCentavos)} menos {formatarCentavos(resumo.saldoDisponivelCentavos-livre-extras)} em contas, faturas e metas com prazo. Protegemos o mês inteiro e vencimentos posteriores até a próxima entrada prevista.</p>
      <label><input type="checkbox" checked={!sem} onChange={e=>mudar(!e.target.checked)}/> Incluir metas opcionais · {formatarCentavos(extras)}</label>
      <p>Dividimos o restante por {dias} {dias===1?"dia":"dias"}, sem antecipar receitas.</p>
      <label className="grid gap-1 font-semibold">E se eu comprar à vista hoje?
        <CampoDeValor rotulo="Preço à vista" tamanho="normal" centavos={preco} aoMudar={alterar}/>
      </label>
      {preco>0 && <div className="grid gap-2" aria-live="polite">
        <p>{preco>livre?"Faltariam "+formatarCentavos(preco-livre)+" para cobrir o plano.":"Restariam "+formatarCentavos(livre-preco)+" livres neste período."}</p>
        {plano.data?.meses?.map(m=><div key={m.mes} className="flex flex-wrap justify-between gap-1">
          <span>{formatarNomeDoMes({mes:m.mes})}</span>
          <strong className={m.saldo-extras-preco<0?classes.valorDeFalta:""}>{formatarCentavos(m.saldo-extras)} → {formatarCentavos(m.saldo-extras-preco)}</strong>
        </div>)}
        <p className={classes.textoPequenoSuave}>Saldo no fim de cada mês antes e depois da compra. Inclui as entradas previstas e as metas opcionais selecionadas deste mês. Nada será salvo.</p>
      </div>}
      {plano.error?<button onClick={()=>void plano.refetch()}>Tentar novamente</button>:!plano.data?"Calculando…":anterior==null?"Sem histórico do mês anterior.":<>
        <p>Despesas por vencimento</p>
        <ValorProtegido>{formatarCentavos(anterior)} no mês anterior · {formatarCentavos(resumo.mes.saidasCentavos)} neste mês</ValorProtegido>
        <p className="font-bold"><ValorProtegido>{delta===0?"Mesmo total":formatarCentavos(Math.abs(delta))+(delta>0?" a mais":" a menos")}</ValorProtegido></p>
      </>}
    </div>}
  </div>;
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
  const prioridade = atrasos.length ? "Resolva primeiro os pagamentos em atraso." :
    pagarHoje>resumo.saldoDisponivelCentavos && pagarHoje>0 ? "O saldo em conta não cobre os pagamentos de hoje." :
    resumo.mes.livreCentavos<0 ? "Adie gastos opcionais até cobrir as contas do mês." :
    pagarHoje>0 ? "Confira as contas que vencem hoje antes de gastar." :
    resumo.aPagarNosProximosDiasCentavos>0 ? "Confira o que vence nos próximos sete dias." : "";
  const lista = (grupo:typeof itens) => <ul className="mt-2 grid gap-2">{grupo.map(i=>i.linha)}</ul>;
  return <section id="vencimentos" className="grid scroll-mt-20 gap-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-extrabold">Hoje · {formatarDataCurta({data:resumo.hoje})}</h2>
      <Link to="/lancamentos" className={classes.linkDeAcao}>Ver lançamentos <Icone nome="seguir" tamanho={16}/></Link>
    </div>
    {prioridade && <p className="flex items-center gap-2 text-sm font-semibold"><IconeCaju classe="w-8 shrink-0"/><span><Fala tom="aviso"/>{prioridade}</span></p>}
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
