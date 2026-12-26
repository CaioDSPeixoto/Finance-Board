import { useState } from "react";
import { pode, useContas, useMembros, useHistorico, useOperar, usePainel } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarCentavos } from "../utilidades/dinheiro";
import { ValorProtegido } from "./ValorProtegido";

export function Auditoria() {
  const { familia } = useFamiliaAtual();
  const textos = useTextos();
  const t = textos.gestao;
  const [mostrar, abrir] = useState(false);
  const [lixo, alternar] = useState(false);
  const [autor, membro] = useState("");
  const [conta, selecionar] = useState("");
  const [acao, filtrar] = useState("");
  const [desde, inicio] = useState("");
  const [ate, fim] = useState("");
  const membros = useMembros({familiaId:familia.id,enabled:mostrar});
  const contas = useContas({familiaId:familia.id,enabled:mostrar});
  const historico = useHistorico(familia.id, mostrar);
  const lixeira = usePainel(familia.id,"lixeira",lixo && pode(familia,"restaurar"));
  const op = useOperar(familia.id);
  const registros = historico.data?.pages.flat() ?? [];
  const data = new Intl.DateTimeFormat("sv-SE",{timeZone:familia.fuso});
  const invalido = Boolean(desde && ate && desde > ate);
  const filtrados = registros.filter(h => {
    const dia = data.format(new Date(h.em));
    return (!autor || h.autor === autor) && (!conta || h.contas.includes(conta)) && (!acao || h.acao === acao) &&
      (!desde || dia >= desde) && (!ate || dia <= ate);
  });
  function detalhes(json: string | null) {
    if (!json) return null;
    return Object.entries(JSON.parse(json)).map(([campo,valor]) => {
      const exibido = typeof valor === "boolean" ? (valor ? t.sim : t.nao) :
        campo.endsWith("Centavos") && typeof valor === "number" ? formatarCentavos(valor) :
        contas.data?.find(c => c.id === valor)?.nome ?? String(valor ?? "—");
      return <p key={campo} className="break-words">{t.campos[campo] ?? campo} · <ValorProtegido>{exibido}</ValorProtegido></p>;
    });
  }
  return <>
    <details className={classes.cartao} onToggle={e => abrir(e.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">{textos.operacoes.historico}</summary>
      <div className="grid gap-2 py-3 sm:grid-cols-2">
        <label className={classes.rotuloDeCampo}>{t.desde}<input type="date" className={classes.campo} max={ate || undefined} value={desde} onChange={e => inicio(e.target.value)} /></label>
        <label className={classes.rotuloDeCampo}>{t.ate}<input type="date" className={classes.campo} min={desde || undefined} value={ate} onChange={e => fim(e.target.value)} /></label>
        <select className={classes.selecao} aria-label={t.membro} value={autor} onChange={e => membro(e.target.value)}>
          <option value="">{t.membro}</option>
          {membros.data?.map(m => <option key={m.uid} value={m.uid}>{m.email}</option>)}
        </select>
        <select className={classes.selecao} aria-label={t.conta} value={conta} onChange={e => selecionar(e.target.value)}>
          <option value="">{t.conta}</option>
          {contas.data?.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        <select className={classes.selecao} aria-label={t.operacao} value={acao} onChange={e => filtrar(e.target.value)}>
          <option value="">{t.operacao}</option><option value="exportada">{t.exportacoes}</option>
          {[...new Set(registros.map(h => h.acao))].filter(a => a !== "exportada").map(a => <option key={a} value={a}>{a.replaceAll("_"," ")}</option>)}
        </select>
      </div>
      {invalido && <p role="alert">A data inicial deve ser anterior ou igual à final.</p>}
      <div className="flex flex-wrap items-center justify-between">
        {historico.hasNextPage && <p className={classes.ajudaDoCampo}>{t.filtros}</p>}
        {(autor || conta || acao || desde || ate) && <button type="button" className={classes.linkDeAcao}
          onClick={() => { membro(""); selecionar(""); filtrar(""); inicio(""); fim(""); }}>Limpar filtros do histórico</button>}
      </div>
      {historico.isLoading && textos.geral.carregando}
      {historico.error && <p role="alert">{historico.error.message}</p>}
      {historico.data && !invalido && !filtrados.length && <p>{registros.length ? "Nenhum resultado nos registros carregados." : textos.operacoes.semHistorico}</p>}
      {filtrados.map(h => <details key={h.id} className="border-b border-borda py-3 text-sm">
        <summary>{textos.operacoes.evento(h.entidade,h.acao)} {h.descricao}
          {h.valorCentavos !== null && <ValorProtegido> {formatarCentavos(h.valorCentavos)}</ValorProtegido>}
          <span className={"block "+classes.textoPequenoSuave}>{new Date(h.em).toLocaleString(textos.formato.localidade,{timeZone:familia.fuso})} · {h.porMim ? textos.geral.voce : membros.data?.find(m => m.uid === h.autor)?.email || textos.operacoes.outro}</span>
        </summary>
        {h.antes && <><strong>{t.antes}</strong>{detalhes(h.antes)}</>}
        {h.depois && <><strong>{t.depois}</strong>{detalhes(h.depois)}</>}
      </details>)}
      {historico.hasNextPage && <button className={classes.botaoSecundario} disabled={historico.isFetching} onClick={() => void historico.fetchNextPage()}>{textos.operacoes.mais}</button>}
    </details>
    {pode(familia,"restaurar") && <details className={classes.cartao} onToggle={e => alternar(e.currentTarget.open)}>
      <summary>{t.lixeira}</summary>
      {lixeira.isLoading && textos.geral.carregando}
      {lixeira.data?.length === 0 && <p>{t.vazio}</p>}
      {lixeira.data?.map(l => <div className="grid gap-2 py-2" key={l.id}>
        <p>{l.vencimento.split("-").reverse().join("/")} · {l.titulo} · <ValorProtegido>{formatarCentavos(l.valorCentavos)}</ValorProtegido></p>
        <button className={classes.botaoSecundario} disabled={op.isPending} onClick={() => op.mutate({acao:"restaurar",id:l.id})}>{t.restaurar}</button>
      </div>)}
      {(lixeira.error || op.error) && <p role="alert">{lixeira.error?.message ?? op.error?.message}</p>}
    </details>}
  </>;
}
