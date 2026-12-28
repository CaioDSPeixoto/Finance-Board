import { datasDaFatura } from "../utilidades/cicloFatura";
import { useState } from "react";
import { useHistorico, pode, useCategorias, useOperar, usePainel, useRegistrarCompra, useTentativaDeCriacao, type Cartao } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { deslocarMes, formatarNomeDoMes, obterHojeNoFuso } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";
import { ValorProtegido } from "./ValorProtegido";
import { Parcelas } from "./AcoesDoLancamento";

type Props = { parcelasIniciais?: boolean; cartao: Cartao; abrir: (mes: string) => void };

export function GestaoDoCartao(props: Props) {
  const { familia } = useFamiliaAtual();
  const podeComprar = pode(familia, "comprar");
  const fixos = pode(familia, "fixos");
  const [aberto, mudar] = useState(!!props.parcelasIniciais);
  return <details className="mt-3" open={props.parcelasIniciais} onToggle={e => { if (e.currentTarget.open) mudar(true); }}>
    <summary className="cursor-pointer py-2 font-bold">{podeComprar ? (fixos ? "Registrar compra, parcelas ou assinatura" : "Registrar compra ou parcelas") : "Parcelas e assinaturas"}</summary>
    {aberto && <Painel {...props} />}
  </details>;
}

function Painel({ cartao, abrir, parcelasIniciais }: Props) {
  const { familia, mostrarAviso } = useFamiliaAtual();
  const familiaId = familia.id;
  const cartaoId = cartao.id;
  const hoje = obterHojeNoFuso({ fuso: familia.fuso });
  const plano = usePainel(familiaId, "plano", true);
  const categorias = useCategorias({ familiaId });
  const compra = useRegistrarCompra({ familiaId });
  const operar = useOperar(familiaId);
  const tentativa = useTentativaDeCriacao();
  const ocupado = compra.isPending || operar.isPending;
  const [historicoId, consultar] = useState("");
  const historico = useHistorico(familiaId, !!historicoId);
  const [edicao, editar] = useState({ id: "", valor: 0 });
  const [modo, trocar] = useState(parcelasIniciais ? "anterior" : "nova");
  const [titulo, nomear] = useState("");
  const [valorCentavos, valorar] = useState(0);
  const [categoriaId, escolher] = useState("");
  const [data, datar] = useState(hoje);
  const [mes, mudarMes] = useState(cartao.faturaAtual.mes);
  const [quantidade, dividir] = useState(1);
  const [numero, numerar] = useState(1);
  const [total, totalizar] = useState(2);
  const [paga, quitar] = useState(false);
  const pagas=numero-1+Number(paga);
  const parcelas=modo==="anterior"?total-pagas:quantidade;
  const [incluido, marcar] = useState(false);
  const anterior = modo === "anterior";
  const mensal = modo === "mensal";
  const comprar = pode(familia, "comprar");
  const dataBR = (d: string) => d.split("-").reverse().join("/");
  function fechamento(d: string) {
    return deslocarMes({ mes: d.slice(0,7), deslocamento: Number(Number(d.slice(8)) > cartao.diaDeFechamento) });
  }
  const ciclo = anterior ? (/^\d{4}-\d{2}$/.test(mes) ? mes : "") : data && fechamento(data);
  function limpar() {
    nomear(""); valorar(0); dividir(1); quitar(false);numerar(1);totalizar(2); marcar(false); datar(hoje);
    mostrarAviso({ texto: mensal ? "Assinatura agendada" : "Compra registrada", reacao: "recibo" });
  }
  function registrar(dados: Parameters<typeof compra.mutate>[0]["dados"], destino: string) {
    compra.mutate({ cartaoId, dados, chaveDeIdempotencia: tentativa.chave(dados) }, { onSuccess() {
      tentativa.concluir();
      if (!dados.assinaturaId) limpar();
      else mostrarAviso({ texto: "Cobrança confirmada", reacao: "recibo" });
      abrir(destino);
    } });
  }
  const liberacoes = plano.data?.liberacoes?.filter(f => f.cartaoId === cartaoId) ?? [];
  const lista = plano.data?.parcelas?.filter(p => p.cartaoId === cartaoId) ?? [];
  const grupos = new Map<string, typeof lista>();
  for (const p of lista) grupos.set(p.compraId, [...(grupos.get(p.compraId) ?? []), p]);
  const assinaturas = plano.data?.assinaturas?.filter(a => a.cartaoId === cartaoId) ?? [];
  return <div className="grid gap-4 py-3 text-sm">
    {comprar && <form onSubmit={e => {
      e.preventDefault();
      if(anterior && (parcelas<1 || numero<1 || numero>total))return;
      const base = { titulo: titulo.trim(), valorCentavos:anterior?valorCentavos*parcelas:valorCentavos, categoriaId };
      if (mensal) operar.mutate({ ...base, acao: "assinatura", inicio: data, cartaoId }, { onSuccess: limpar });
      else registrar({ ...base, data, parcelas, ...(anterior ? { parcelasPagas: pagas,
        ...(incluido ? { saldoAnteriorMes: mes } : { primeiroFechamento: mes }) } : {}) }, ciclo);
    }}>
      <fieldset disabled={ocupado} className="grid min-w-0 gap-3">
        <label>Tipo de registro<select className={classes.selecao} value={modo} onChange={e => {trocar(e.target.value);valorar(0);marcar(false)}}>
          <option value="nova">Nova compra</option>
          <option value="anterior">Parcelamento em andamento</option>
          {pode(familia,"fixos") && <option value="mensal">Assinatura mensal</option>}
        </select></label>
        <label>Descrição<input className={classes.campo} required maxLength={120} value={titulo} onChange={e => nomear(e.target.value)} /></label>
        <label>Categoria<select required className={classes.selecao} value={categoriaId} onChange={e => escolher(e.target.value)}>
          <option value="">Selecione</option>
          {categorias.data?.filter(c => c.tipo === "despesa" && !c.sistema).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select></label>
        {categorias.error && <p role="alert">{categorias.error.message}</p>}
        <label>{mensal ? "Primeira cobrança" : "Data da compra"}<input className={classes.campo} type="date" required value={data} max={mensal ? undefined : hoje} onChange={e => datar(e.target.value)} /></label>
        <label>{anterior ? "Valor de cada parcela" : mensal ? "Valor mensal" : "Valor total"}<CampoDeValor tamanho="normal" centavos={valorCentavos} aoMudar={valorar} /></label>
        {anterior && <>
          <div className="grid grid-cols-2 gap-2">
            <label>Parcela atual<input type="number" min={1} max={total} required className={classes.campo} value={numero||""} onChange={e=>numerar(Number(e.target.value))}/></label>
            <label>Total de parcelas<input type="number" min={2} max={120} required className={classes.campo} value={total||""} onChange={e=>totalizar(Number(e.target.value))}/></label>
          </div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={paga} onChange={e=>quitar(e.target.checked)}/>Já paguei a parcela {numero}</label>
          <label>Fechamento da primeira fatura ainda em aberto<input type="month" required min={data.slice(0,7)} className={classes.campo} value={mes} onChange={e => mudarMes(e.target.value)} /></label>
          {cartao.limiteJaUsadoCentavos > 0 && pode(familia,"editarCartoes") && <label><input type="checkbox" checked={incluido} onChange={e => marcar(e.target.checked)} /> Já incluído no limite usado informado no cadastro</label>}
          {ciclo && <p>{datasDaFatura(ciclo,cartao).rotulo}</p>}
          {parcelas>0 && numero>0 && numero<=total?<strong>{parcelas} restantes · <ValorProtegido>{formatarCentavos(parcelas*valorCentavos)}</ValorProtegido></strong>:<p role="alert">Confira os números. É preciso ter pelo menos uma parcela em aberto.</p>}
        </>}
        {mensal ? <p>O Planejar prevê as cobranças mensais. Confirme cada cobrança aqui quando aparecer no cartão para usar o limite.</p> : <>
          {!anterior && <Parcelas valor={parcelas} mudar={dividir} />}
          {ciclo && parcelas>0 && <p>Último vencimento em {formatarNomeDoMes({ mes: deslocarMes({ mes: ciclo, deslocamento: parcelas - 1 + Number(cartao.diaDeVencimento <= cartao.diaDeFechamento) }) })}</p>}
        </>}
        <button className={classes.botaoPrimario} disabled={(!mensal && !ciclo) || !titulo.trim() || parcelas<1 || valorCentavos < (mensal || anterior ? 1 : parcelas)}>{mensal ? "Agendar assinatura" : "Registrar compra"}</button>
      </fieldset>
    </form>}
    {(compra.error || operar.error) && <p role="alert">{(compra.error ?? operar.error)?.message}</p>}
    {plano.isPending && <p>Carregando parcelas e assinaturas…</p>}
    {plano.error && <button onClick={() => void plano.refetch()}>Falha ao carregar. Tentar novamente</button>}
    {plano.data && <>
      {liberacoes.length > 0 && <details>
        <summary className="cursor-pointer font-semibold">Limite a liberar por fatura</summary>
        <p className={classes.ajudaDoCampo}>Estimativa se cada fatura for paga integralmente. Não inclui novas compras.</p>
        {liberacoes.map(f => <button key={f.fechamento} className="block py-2 underline" onClick={() => abrir(f.fechamento)}>
          {dataBR(f.vencimento)} · <ValorProtegido>{formatarCentavos(f.valorCentavos)}</ValorProtegido>
        </button>)}
      </details>}
      <strong>Parcelas desde o mês atual</strong>
      {!lista.length && <p>Nenhuma parcela neste período.</p>}
      {Array.from(grupos, ([id, itens]) => {
        const p = itens[0]!;
        return <details key={id}><summary className="cursor-pointer"><ValorProtegido>{p.titulo || "Compra"}</ValorProtegido> · {p.numero}/{p.total} até {dataBR(itens[itens.length-1]!.vencimento)}</summary>
          <p>Total das parcelas exibidas, inclusive quitadas · <ValorProtegido>{formatarCentavos(itens.reduce((s,i) => s+i.valorCentavos,0))}</ValorProtegido></p>
          {itens.every(i => i.aberta !== null) && <p>Em aberto · <ValorProtegido>{formatarCentavos(itens.reduce((s,i) => s + (i.aberta ? i.valorCentavos : 0),0))}</ValorProtegido></p>}
          {itens.some(i => i.aberta === null) && <p>Consulte o saldo das faturas para verificar pagamentos parciais ou parcelas fora da projeção.</p>}
          {itens.map(i => <button className="block py-2 underline" key={i.numero} onClick={() => abrir(i.fechamento)}>{i.numero}/{i.total} · {dataBR(i.vencimento)} · <ValorProtegido>{formatarCentavos(i.valorCentavos)}</ValorProtegido></button>)}
        </details>;
      })}
      <strong>Assinaturas mensais</strong>
      {!assinaturas.length && <p>Nenhuma assinatura ativa.</p>}
      {assinaturas.map(a => {
        function gerir(tarefa: "pausar" | "retomar" | "pular" | "alterar") {
          if (tarefa === "pular" && !window.confirm("Pular a cobrança de " + dataBR(a.proxima) + " sem lançar?")) return;
          operar.mutate({ acao: "gerirAssinatura", tarefa, id: a.id, esperado: a.valorCentavos, proxima: a.proxima,
            ...(tarefa === "alterar" ? { valorCentavos: edicao.valor } : {}) },
            { onSuccess: () => editar({ id:"", valor:0 }) });
        }
        return <div key={a.id} className="grid gap-2 border-t border-borda pt-3">
        <p><ValorProtegido>{a.titulo}</ValorProtegido> · <ValorProtegido>{formatarCentavos(a.valorCentavos)}</ValorProtegido> · {a.pausada ? "Pausada" : (a.proxima < hoje ? "Pendente desde " : "Próxima cobrança em ") + dataBR(a.proxima)}</p>
        {comprar && !a.pausada && a.proxima <= hoje && <button disabled={ocupado} className={classes.botaoPrimario} onClick={() => registrar({
          assinaturaId: a.id, titulo: a.titulo, valorCentavos: a.valorCentavos, categoriaId: a.categoriaId, data: a.proxima, parcelas: 1
        }, fechamento(a.proxima))}>Confirmar cobrança</button>}
        {pode(familia,"editarFixos") && <fieldset disabled={ocupado} className="grid gap-2">
          <div className="flex flex-wrap gap-3">
            <button className={classes.linkDeAcao} onClick={() => gerir(a.pausada ? "retomar" : "pausar")}>{a.pausada ? "Retomar a partir de hoje" : "Pausar"}</button>
            {!a.pausada && <button className={classes.linkDeAcao} onClick={() => gerir("pular")}>Pular cobrança</button>}
            <button className={classes.linkDeAcao} onClick={() => editar({ id: edicao.id === a.id ? "" : a.id, valor: a.valorCentavos })}>{edicao.id === a.id ? "Cancelar" : "Alterar valor"}</button>
          </div>
          {edicao.id === a.id && <>
            <label>Novo valor a partir da próxima cobrança<CampoDeValor tamanho="normal" centavos={edicao.valor} aoMudar={valor => editar({id:a.id,valor})} /></label>
            <button className={classes.botaoPrimario} disabled={!edicao.valor || edicao.valor === a.valorCentavos} onClick={() => gerir("alterar")}>Salvar valor</button>
          </>}
        </fieldset>}
        <button className={classes.linkDeAcao} aria-expanded={historicoId === a.id} onClick={() => consultar(historicoId === a.id ? "" : a.id)}>Histórico da assinatura</button>
        {historicoId === a.id && <>
          {historico.isPending && <p>Carregando…</p>}
          {historico.error && <p role="alert">{historico.error.message}</p>}
          {historico.data?.pages.flat().filter(h => h.entidade === "assinatura" && h.entidadeId === a.id).map(h =>
            <p key={h.id}>{new Date(h.em).toLocaleDateString("pt-BR",{timeZone:familia.fuso})} · {h.acao} {h.valorCentavos != null && <ValorProtegido>{formatarCentavos(h.valorCentavos)}</ValorProtegido>}</p>)}
          {historico.hasNextPage && <button disabled={historico.isFetching} onClick={() => void historico.fetchNextPage()}>Buscar eventos anteriores</button>}
        </>}
        {pode(familia,"editarFixos") && <button disabled={ocupado} className={classes.botaoSecundario} onClick={() => {
          if (window.confirm("Encerrar as previsões desta assinatura? Isso não cancela o serviço no fornecedor."))
            operar.mutate({ acao: "encerrarAssinatura", id: a.id });
        }}>Encerrar previsão</button>}
      </div>; })}
    </>}
  </div>;
}
