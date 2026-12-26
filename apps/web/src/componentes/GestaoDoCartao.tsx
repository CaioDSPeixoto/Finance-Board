import { useState } from "react";
import { pode, useCategorias, useOperar, usePainel, useRegistrarCompra, useTentativaDeCriacao, type Cartao } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { deslocarMes, formatarNomeDoMes, obterHojeNoFuso } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";
import { ValorProtegido } from "./ValorProtegido";
import { Parcelas } from "./AcoesDoLancamento";

type Props = { cartao: Cartao; abrir: (mes: string) => void };

export function GestaoDoCartao(props: Props) {
  const [aberto, mudar] = useState(false);
  return <details className="mt-3" onToggle={e => { if (e.currentTarget.open) mudar(true); }}>
    <summary className="cursor-pointer py-2 font-bold">Compras, parcelas e assinaturas</summary>
    {aberto && <Painel {...props} />}
  </details>;
}

function Painel({ cartao, abrir }: Props) {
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
  const [modo, trocar] = useState("nova");
  const [titulo, nomear] = useState("");
  const [valorCentavos, valorar] = useState(0);
  const [categoriaId, escolher] = useState("");
  const [data, datar] = useState(hoje);
  const [mes, mudarMes] = useState(cartao.faturaAtual.mes);
  const [parcelas, dividir] = useState(1);
  const [pagas, quitar] = useState(1);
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
    nomear(""); valorar(0); dividir(1); quitar(1); marcar(false); datar(hoje);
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
  const lista = plano.data?.parcelas?.filter(p => p.cartaoId === cartaoId) ?? [];
  const grupos = new Map<string, typeof lista>();
  for (const p of lista) grupos.set(p.compraId, [...(grupos.get(p.compraId) ?? []), p]);
  const assinaturas = plano.data?.assinaturas?.filter(a => a.cartaoId === cartaoId) ?? [];
  return <div className="grid gap-4 py-3 text-sm">
    {comprar && <form onSubmit={e => {
      e.preventDefault();
      const base = { titulo: titulo.trim(), valorCentavos, categoriaId };
      if (mensal) operar.mutate({ ...base, acao: "assinatura", inicio: data, cartaoId }, { onSuccess: limpar });
      else registrar({ ...base, data, parcelas, ...(anterior ? { parcelasPagas: pagas,
        ...(incluido ? { saldoAnteriorMes: mes } : { primeiroFechamento: mes }) } : {}) }, ciclo);
    }}>
      <fieldset disabled={ocupado} className="grid min-w-0 gap-3">
        <label>Tipo de registro<select className={classes.selecao} value={modo} onChange={e => trocar(e.target.value)}>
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
        <label>{anterior ? "Total que falta pagar" : mensal ? "Valor mensal" : "Valor total"}<CampoDeValor tamanho="normal" centavos={valorCentavos} aoMudar={valorar} /></label>
        {anterior && <>
          <label>Parcelas já pagas<input type="number" required min={1} max={120-parcelas} className={classes.campo} value={pagas || ""} onChange={e => quitar(Number(e.target.value))} /></label>
          <label>Fechamento da próxima fatura com parcela<input type="month" required min={data.slice(0,7)} className={classes.campo} value={mes} onChange={e => mudarMes(e.target.value)} /></label>
          {cartao.limiteJaUsadoCentavos > 0 && pode(familia,"editarCartoes") && <label><input type="checkbox" checked={incluido} onChange={e => marcar(e.target.checked)} /> Já incluído no limite usado informado no cadastro</label>}
          <strong>Quantas parcelas faltam?</strong>
        </>}
        {mensal ? <p>O Planejar prevê as cobranças mensais. Confirme cada cobrança aqui quando aparecer no cartão para usar o limite.</p> : <>
          <Parcelas valor={parcelas} mudar={dividir} />
          {ciclo && <p>Último vencimento em {formatarNomeDoMes({ mes: deslocarMes({ mes: ciclo, deslocamento: parcelas - 1 + Number(cartao.diaDeVencimento <= cartao.diaDeFechamento) }) })}</p>}
        </>}
        <button className={classes.botaoPrimario} disabled={(!mensal && !ciclo) || !titulo.trim() || valorCentavos < (mensal ? 1 : parcelas)}>{mensal ? "Agendar assinatura" : "Registrar compra"}</button>
      </fieldset>
    </form>}
    {(compra.error || operar.error) && <p role="alert">{(compra.error ?? operar.error)?.message}</p>}
    {plano.isPending && <p>Carregando parcelas e assinaturas…</p>}
    {plano.error && <button onClick={() => void plano.refetch()}>Falha ao carregar. Tentar novamente</button>}
    {plano.data && <>
      <strong>Parcelas desde o mês atual</strong>
      {!lista.length && <p>Nenhuma parcela neste período.</p>}
      {Array.from(grupos, ([id, itens]) => {
        const p = itens[0]!;
        return <details key={id}><summary className="cursor-pointer">{p.titulo || "Compra"} · {p.numero}/{p.total} até {dataBR(itens[itens.length-1]!.vencimento)}</summary>
          {itens.map(i => <p key={i.numero}>{i.numero}/{i.total} · {dataBR(i.vencimento)} · <ValorProtegido>{formatarCentavos(i.valorCentavos)}</ValorProtegido></p>)}
        </details>;
      })}
      <strong>Assinaturas ativas</strong>
      {!assinaturas.length && <p>Nenhuma assinatura ativa.</p>}
      {assinaturas.map(a => <div key={a.id} className="grid gap-2">
        <p>{a.titulo} · <ValorProtegido>{formatarCentavos(a.valorCentavos)}</ValorProtegido> · Próxima cobrança em {dataBR(a.proxima)}</p>
        {comprar && a.proxima <= hoje && <button disabled={ocupado} className={classes.botaoPrimario} onClick={() => registrar({
          assinaturaId: a.id, titulo: a.titulo, valorCentavos: a.valorCentavos, categoriaId: a.categoriaId, data: a.proxima, parcelas: 1
        }, fechamento(a.proxima))}>Confirmar cobrança</button>}
        {pode(familia,"editarFixos") && <button disabled={ocupado} className={classes.botaoSecundario} onClick={() => {
          if (window.confirm("Encerrar as previsões de " + a.titulo + "? Isso não cancela o serviço no fornecedor."))
            operar.mutate({ acao: "encerrarAssinatura", id: a.id });
        }}>Encerrar previsão</button>}
      </div>)}
    </>}
  </div>;
}
