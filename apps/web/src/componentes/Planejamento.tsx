import { Link } from "react-router";
import { DicaDaCaju } from "./Caju";
import { useState } from "react";
import { pode, useCartoes, useOperar, usePainel } from "../api/financeiro";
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
    <Projecao key={familia.id} />
  </main>;
}
function Projecao() {
  const { familia } = useFamiliaAtual();
  const textos = useTextos();
  const t = textos.gestao;
  const plano = usePainel(familia.id,"plano",true);
  const [tetos, abrir] = useState(false);
  if (plano.error) return <p role="alert">{plano.error.message}</p>;
  if (!plano.data) return <p>{textos.geral.carregando}</p>;
  const { meses, aumentos, livreCentavos, parcelasFuturasCentavos } = plano.data;
  const assinaturas = new Map(plano.data.assinaturas?.map(a => [a.id, a.titulo]));
  const risco = meses.find(m => m.saldo < 0);
  return <div className="grid gap-3 pt-4">
    <DicaDaCaju plano={plano.data} />
    <section className={classes.cartao}>
      <p>{t.livre}</p><strong className={classes.valorGrande}>{dinheiro(livreCentavos)}</strong>
      <p className="mt-2 text-sm">{t.parcelas} · {dinheiro(parcelasFuturasCentavos)}</p>
      <details>
        <summary className="cursor-pointer py-3 text-sm font-semibold text-destaque-claro">Como é calculado?</summary>
        <p className={classes.ajudaDoCampo}>{t.explicacao}</p>
      </details>
    </section>
    {risco && <p className={classes.situacaoAtencao}>{t.risco} · {formatarNomeDoMes({ mes: risco.mes })} · {dinheiro(risco.saldo)}</p>}
    {aumentos.map((a,i) => <p key={i}>{t.aumento} · <ValorProtegido>{a.nome}</ValorProtegido> +{dinheiro(a.aumento)}</p>)}
    {plano.data.tetos.filter(l => l.valorCentavos > 0 && l.usado * 100 >= l.valorCentavos * l.alerta).map(l =>
      <p key={l.cartaoId ?? "geral"} className={classes.situacaoAtencao}>{t.limite} · {l.cartaoId ? l.nome : t.geral} · {dinheiro(l.usado)} / {dinheiro(l.valorCentavos)}</p>)}
    <details id="plano-tetos" className="scroll-mt-20" onToggle={e => abrir(e.currentTarget.open)}>
      <summary className="cursor-pointer py-3 font-semibold">{t.tetos}</summary>
      {tetos && <Tetos />}
    </details>
    <h2 className="font-semibold">Saldo projetado · 12 meses</h2>
    {meses.map(m => <details key={m.mes} id={"plano-" + m.mes} className="scroll-mt-20 border-t border-borda">
      <summary className="cursor-pointer py-3 first-letter:uppercase">{formatarNomeDoMes({ mes:m.mes })} · <strong className={m.saldo < 0 ? classes.valorDeFalta : ""}>{dinheiro(m.saldo)}</strong></summary>
      <dl className="grid gap-2 pt-3 text-sm">
        {([[t.entradas,m.entradas],[t.despesas,m.despesas],[t.faturas,m.faturas],[t.assinaturas,m.assinaturas ?? 0],[t.metas,m.metas],[t.variacao,m.variacao],[t.saldo,m.saldo]] as const)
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
    </details>)}
  </div>;
}

function Tetos() {
  const { familia } = useFamiliaAtual();
  const t = useTextos().gestao;
  const cartoes = useCartoes({ familiaId: familia.id });
  const plano = usePainel(familia.id,"plano",true);
  return <div className="grid gap-3 py-3">
    <p className={classes.ajudaDoCampo}>{t.explicarTeto}</p>
    {cartoes.error && <p role="alert">{cartoes.error.message}</p>}
    {[{id:null,nome:t.geral},...(cartoes.data ?? [])].map(c => {
      const l = plano.data?.tetos.find(x => x.cartaoId === c.id);
      return <Teto key={(c.id ?? "geral") + "-" + l?.valorCentavos + "-" + l?.alerta} nome={c.nome} id={c.id} inicial={l?.valorCentavos ?? 0} percentual={l?.alerta ?? 80} />;
    })}
  </div>;
}

function Teto({ nome,id,inicial,percentual }: {nome:string;id:string|null;inicial:number;percentual:number}) {
  const { familia, mostrarAviso } = useFamiliaAtual();
  const textos = useTextos();
  const t = textos.gestao;
  const [valorCentavos, mudar] = useState(inicial);
  const [alerta, avisar] = useState(percentual);
  const op = useOperar(familia.id);
  const resumo = <><ValorProtegido>{nome}</ValorProtegido> · {dinheiro(inicial)}</>;
  if (!pode(familia,"tetos")) return <p>{resumo}</p>;
  return <details>
    <summary className="cursor-pointer py-3">{resumo}</summary>
    <div className="grid gap-2 pt-2">
      <label>{t.teto}<CampoDeValor centavos={valorCentavos} aoMudar={mudar} tamanho="normal" /></label>
      <label>{t.alerta}<input type="number" className={classes.campo} min={1} max={100} value={alerta} onChange={e => avisar(Number(e.target.value))} /></label>
      <button className={classes.botaoSecundario} type="button" disabled={op.isPending || (inicial === valorCentavos && percentual === alerta) || alerta < 1 || alerta > 100 || !Number.isInteger(alerta)}
        onClick={() => op.mutate({acao:"tetos",cartaoId:id,valorCentavos,alerta}, {onSuccess:() => mostrarAviso({texto:t.salvo})})}>{textos.geral.salvar}</button>
      {op.error && <p role="alert">{op.error.message}</p>}
    </div>
  </details>;
}
