import { CenariosDoPlano } from "./CenariosDoPlano";
import { CarregamentoCaju } from "./CarregamentoCaju";
import { Link } from "react-router";
import { DicaDaCaju } from "./Caju";
import { Icone } from "./Icone";
import { useValoresOcultos } from "../api/usuario";
import { useState, type CSSProperties } from "react";
import { pode, useOperar, usePainel } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarNomeDoMes } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";
import { ValorProtegido } from "./ValorProtegido";

function dinheiro(valor: number) { return <ValorProtegido>{formatarCentavos(valor)}</ValorProtegido>; }

export function Planejamento() {
  const t = useTextos().gestao;
  const { familia } = useFamiliaAtual();
  return <main className={classes.pagina}>
    <h1 data-guia="planejamento" className={classes.tituloDaPagina}>{t.plano}</h1>
    <div className="flex flex-wrap gap-1"><Link className={classes.linkDeAcao} to="/financas"><Icone nome="grafico" tamanho={18} />Saúde financeira</Link><Link className={classes.botaoSecundario} to="/financas?aba=Simulador">Simular compra</Link></div>
    <Projecao key={familia.id} />
  </main>;
}
function Projecao() {
  const { familia } = useFamiliaAtual();
  const textos = useTextos();
  const t = textos.gestao;
  const plano = usePainel(familia.id,"plano",true);
  const [selecionado, selecionar] = useState<string | null>(null);
  const ocultos = useValoresOcultos();
  if (plano.error) return <p role="alert">{plano.error.message}</p>;
  if (!plano.data) return <CarregamentoCaju modo="plano" />;
  const { meses, aumentos, livreCentavos, parcelasFuturasCentavos } = plano.data;
  const assinaturas = new Map(plano.data.assinaturas?.map(a => [a.id, a.titulo]));
  const risco = meses.find(m => m.saldo < 0);
  const escala = Math.max(1, ...meses.flatMap(m => [m.entradas, m.despesas]));
  const indice = meses.findIndex(m => m.mes === selecionado);
  const m = meses[indice];
  const menor=meses.reduce((a,b)=>a.saldo<=b.saldo?a:b);
  const finais=plano.data.parcelas.filter(p=>p.vencimento.startsWith(m?.mes??"!") && p.numero===p.total);
  const liberacao=plano.data.liberacoes.filter(p=>p.vencimento.startsWith(m?.mes??"!")).reduce((s,p)=>s+p.valorCentavos,0);
  return <div className="grid min-w-0 gap-4">
    <DicaDaCaju plano={plano.data} />
    <section className="rounded-3xl border border-borda bg-linear-to-br from-destaque-fundo to-superficie px-4 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm"><Icone nome="carteira" tamanho={18} />{t.livre}</p>
          <strong className="text-3xl font-extrabold tracking-tight tabular-nums">{dinheiro(livreCentavos)}</strong>
        </div>
        <div className="text-sm"><p>{t.parcelas}</p><strong>{dinheiro(parcelasFuturasCentavos)}</strong></div>
      </div>
      <details>
        <summary className="cursor-pointer py-3 text-sm font-semibold text-destaque-claro">Como é calculado?</summary>
        <p className={classes.ajudaDoCampo + " pb-4"}>{t.explicacao}</p>
      </details>
    </section>
    {risco && !ocultos && <button type="button" className="flex items-center gap-2 rounded-2xl bg-perigo-fundo p-3 text-left text-sm font-semibold text-perigo"
      onClick={() => {
        selecionar(risco.mes);
        requestAnimationFrame(() => {
          const alvo = document.getElementById("plano-" + risco.mes);
          alvo?.focus({ preventScroll: true });
          alvo?.scrollIntoView({ block: "start" });
        });
      }}>
      <Icone nome="alerta" tamanho={18} />{t.risco} · {formatarNomeDoMes({ mes: risco.mes })} · {dinheiro(risco.saldo)}
    </button>}
    {!ocultos && <CenariosDoPlano meses={meses}/>}
    <section className="calendario-plano min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold"><Icone nome="calendario" tamanho={20} />{t.saldo}</h2>
        {!ocultos && <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1"><span className="h-2 w-3 rounded-full bg-sucesso" />{t.entradas}</span>
          <span className="flex items-center gap-1"><span className="h-2 w-3 rounded-full bg-perigo" />{t.despesas}</span>
        </div>}
      </div>
      <div className="grade-plano">
        {meses.map((item, i) => {
          const ativo = selecionado === item.mes;
          const nome = formatarNomeDoMes({ mes: item.mes });
          const negativo = !ocultos && item.saldo < 0;
          return <button key={item.mes} type="button" id={"plano-" + item.mes}
            style={{ order: i * 2 }} aria-expanded={ativo} aria-controls={ativo ? "detalhe-plano" : undefined}
            onClick={e => {
              const botao = e.currentTarget;
              selecionar(ativo ? null : item.mes);
              requestAnimationFrame(() => botao.scrollIntoView({ block: ativo ? "nearest" : "start" }));
            }}
            className={"min-w-0 scroll-mt-24 rounded-2xl border p-3 text-left transition-colors hover:border-destaque-claro " +
              (ativo ? "border-destaque-claro bg-destaque-fundo ring-1 ring-destaque-claro" :
                negativo ? "border-perigo bg-perigo-fundo" : "border-borda bg-superficie")}>
            <span className="flex items-center justify-between gap-1">
              <span className="sr-only">{nome}</span>
              <span aria-hidden="true" className="text-sm font-bold capitalize">{nome.slice(0,3)} <span className="text-xs font-normal text-texto-suave">{item.mes.slice(0,4)}</span></span>
              <span className={ativo ? "-rotate-90" : "rotate-90"}><Icone nome="seguir" tamanho={14} /></span>
            </span>
            {!ocultos && menor===item && meses.some(outro=>outro.saldo>menor.saldo) && <span className="block text-xs font-bold text-destaque-claro">Menor saldo</span>}
            <strong className={"my-1 block text-sm tabular-nums tracking-tight [overflow-wrap:anywhere] " + (negativo ? classes.valorDeFalta : "")}>{dinheiro(item.saldo)}</strong>
            {!ocultos && <span aria-hidden="true" className="mt-2 grid gap-1">
              <span className="h-1 rounded-full bg-borda"><span className="block h-full rounded-full bg-sucesso" style={{width: 100 * item.entradas / escala + "%"}} /></span>
              <span className="h-1 rounded-full bg-borda"><span className="block h-full rounded-full bg-perigo" style={{width: 100 * item.despesas / escala + "%"}} /></span>
            </span>}
          </button>;
        })}
        {m && <section id="detalhe-plano" className={classes.cartao + " detalhe-plano col-span-full min-w-0"}
          style={{ "--linha-dois": Math.floor(indice / 2) * 4 + 3, "--linha-tres": Math.floor(indice / 3) * 6 + 5,
            "--linha-quatro": Math.floor(indice / 4) * 8 + 7 } as CSSProperties}>
          <div className="flex items-center justify-between">
            <h3 className="font-bold first-letter:uppercase">{formatarNomeDoMes({ mes:m.mes })}</h3>
            <button type="button" aria-label="Fechar mês" className={classes.botaoDeIcone}
              onClick={() => { selecionar(null); document.getElementById("plano-" + m.mes)?.focus(); }}>
              <Icone nome="fechar" tamanho={16} />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-1 text-xs [overflow-wrap:anywhere]">
            <span/><b>Previsto</b><b>Realizado</b>
            <span>Entradas</span><span className="break-words">{dinheiro(m.entradas)}</span><span className="break-words">{dinheiro(m.recebido)}</span>
            <span>Saídas</span><span className="break-words">{dinheiro(m.despesas)}</span><span className="break-words">{dinheiro(m.pago)}</span>
          </div>
          <p className={classes.textoPequenoSuave}>Por mês de vencimento, incluindo baixas parciais.</p>
          {finais.length>0 && <p className="mt-3 text-sm">Últimas parcelas · {finais.length} · {dinheiro(finais.reduce((s,p)=>s+p.valorCentavos,0))}</p>}
          {liberacao>0 && <p className="text-sm">Limite a liberar ao quitar as faturas · {dinheiro(liberacao)}</p>}
          <dl className="grid gap-2 pt-3 text-sm">
            {([["↳ Faturas já incluídas",m.faturas],["↳ Assinaturas previstas já incluídas",m.assinaturas ?? 0],[t.metas,m.metas],[t.variacao,m.variacao],[t.saldo,m.saldo]] as const)
              .map(([nome,valor]) => <div className="flex justify-between gap-2" key={nome}><dt>{nome}</dt><dd>{dinheiro(valor)}</dd></div>)}
            <div className="flex justify-between gap-2"><dt>{t.comprometido}</dt><dd>{m.comprometimento === null ? t.semRenda : <ValorProtegido>{m.comprometimento}%</ValorProtegido>}</dd></div>
          </dl>
          <div className="mt-2 grid gap-2 text-sm empty:hidden">
            {plano.data?.estimativas?.filter(p => p.vencimento.startsWith(m.mes)).map(p =>
              <Link key={p.origem + p.referencia} className="underline" to={p.origem === "meta" ? "/metas" : "/fixos"}>
                <ValorProtegido>{p.titulo}</ValorProtegido> · previsão de {p.origem === "meta" ? "reserva" : p.tipo} · {dinheiro(p.valorCentavos)}
              </Link>)}
            {plano.data?.previsoes?.filter(p => p.vencimento.startsWith(m.mes)).map(p =>
              <Link key={p.assinaturaId + p.data} to={"/cartoes/" + p.cartaoId + "?mes=" + p.fechamento} className="underline">
                <ValorProtegido>{assinaturas.get(p.assinaturaId)}</ValorProtegido> · previsão para {p.vencimento.split("-").reverse().join("/")} · {dinheiro(p.valorCentavos)}
              </Link>)}
            {plano.data?.parcelas?.filter(p => p.vencimento.startsWith(m.mes)).map(p =>
              <Link key={p.compraId + p.numero} to={"/cartoes/" + p.cartaoId + "?mes=" + p.fechamento} className="underline">
                <ValorProtegido>{p.titulo || "Compra"}</ValorProtegido> · parcela {p.numero}/{p.total} · {dinheiro(p.valorCentavos)}
              </Link>)}
          </div>
          <Link className={classes.linkDeAcao} to={"/lancamentos?mes=" + m.mes}>Ver lançamentos <Icone nome="seguir" tamanho={16} /></Link>
        </section>}
      </div>
    </section>
    {aumentos.length > 0 && <details className={classes.cartao}>
      <summary className="cursor-pointer font-semibold">{t.aumento} ({aumentos.length})</summary>
      {aumentos.map((a,i) => <p className="pt-2" key={i}><ValorProtegido>{a.nome}</ValorProtegido> +{dinheiro(a.aumento)}</p>)}
    </details>}

  </div>;
}

export function TetoDoCartao({id}:{id:string|null}) {
  const {familia}=useFamiliaAtual();
  const plano=usePainel(familia.id,"plano",true);
  if(plano.error) return <button onClick={()=>void plano.refetch()}>Recarregar teto mensal</button>;
  if(!plano.data) return <p role="status">Carregando teto…</p>;
  const atual=plano.data.tetos.find(t=>t.cartaoId===id);
  if(!atual?.valorCentavos && !pode(familia,"tetos")) return null;
  return <section className={classes.cartao}>
    <Teto key={String(id)+":"+atual?.valorCentavos+":"+atual?.alerta} id={id} nome={id?"Teto mensal":"Teto geral dos cartões"} inicial={atual?.valorCentavos??0} percentual={atual?.alerta??80}/>
    {!!atual?.valorCentavos && <p>Uso neste mês · {dinheiro(atual.usado)}</p>}
  </section>;
}

function Teto({ nome,id,inicial,percentual }: {nome:string;id:string|null;inicial:number;percentual:number}) {
  const { familia, mostrarAviso } = useFamiliaAtual();
  const textos = useTextos();
  const t = textos.gestao;
  const [valorCentavos, mudar] = useState(inicial);
  const [alerta, avisar] = useState(percentual);
  const op = useOperar(familia.id);
  const resumo = <><ValorProtegido>{nome}</ValorProtegido> · {inicial?dinheiro(inicial):"Definir"}</>;
  if (!pode(familia,"tetos")) return <p>{resumo}</p>;
  return <details>
    <summary className="cursor-pointer py-3">{resumo}</summary>
    <div className="grid gap-2 pt-2">
      <p className={classes.ajudaDoCampo}>Use zero para desativar. O teto gera um aviso e não bloqueia compras.</p>
      <label>{t.teto}<CampoDeValor centavos={valorCentavos} aoMudar={mudar} tamanho="normal" /></label>
      <label>{t.alerta}<input type="number" className={classes.campo} min={1} max={100} value={alerta} onChange={e => avisar(Number(e.target.value))} /></label>
      <button className={classes.botaoSecundario} type="button" disabled={op.isPending || (inicial === valorCentavos && percentual === alerta) || alerta < 1 || alerta > 100 || !Number.isInteger(alerta)}
        onClick={() => op.mutate({acao:"tetos",cartaoId:id,valorCentavos,alerta}, {onSuccess:() => mostrarAviso({texto:t.salvo})})}>{textos.geral.salvar}</button>
      {op.error && <p role="alert">{op.error.message}</p>}
    </div>
  </details>;
}
