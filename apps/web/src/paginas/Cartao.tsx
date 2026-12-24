import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import {
  useCartoes,
  useCategorias,
  useContas,
  useEditarCartao,
  useEstornarPagamentoDaFatura,
  useExcluirCompra,
  useFatura,
  usePagarFatura,
  type Cartao as DadosDoCartao,
  type Categoria,
  type DetalheDaFatura,
  type ItemDaFatura,
  type ModoDePagamentoDaFatura,
} from "../api/financeiro";
import { BarraDeLimite } from "../componentes/BarraDeLimite";
import { CampoDeValor } from "../componentes/CampoDeValor";
import { Icone } from "../componentes/Icone";
import { SeletorDeConta } from "../componentes/SeletorDeConta";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { deslocarMes, formatarDataCurta, formatarNomeDoMes, obterHojeNoFuso } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";

const MODOS_DE_PAGAMENTO: readonly ModoDePagamentoDaFatura[] = ["total", "parcial"];

export function Cartao() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const { cartaoId = "" } = useParams();
  const [parametros, setParametros] = useSearchParams();
  const cartoes = useCartoes({ familiaId: familia.id });
  const [editando, setEditando] = useState(false);
  const cartao = cartoes.data?.find((item) => item.id === cartaoId);
  const mes = parametros.get("mes") ?? cartao?.faturaAPagar?.mes ?? cartao?.faturaAtual.mes ?? "";
  const podeEscrever = familia.papel !== "leitor";

  function irParaMes(deslocamento: number) {
    setParametros({ mes: deslocarMes({ mes, deslocamento }) }, { replace: true });
  }

  if (cartoes.isPending) return <p className={`p-6 ${classes.textoSuave}`}>{textos.geral.carregando}</p>;
  if (cartoes.isError) return <p className={`m-4 ${classes.alertaDeErro}`}>{textos.geral.naoFoiPossivelCarregar(cartoes.error.message)}</p>;
  if (!cartao) return <p className={`m-4 ${classes.alertaDeErro}`}>{textos.erros.cartao_nao_encontrado}</p>;

  return (
    <main className={classes.pagina}>
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1">
          <Link to="/cartoes" aria-label={textos.cartoes.titulo} className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-texto-suave">
            <Icone nome="voltar" />
          </Link>
          <div className="min-w-0">
            <h1 className={`${classes.tituloDaPagina} truncate`}>{cartao.nome}</h1>
            <p className={classes.subtituloDaPagina}>{cartao.titular}</p>
          </div>
        </div>
        {podeEscrever && !editando && (
          <button type="button" onClick={() => setEditando(true)} className={`${classes.botaoSecundario} text-sm`}>
            {textos.cartoes.editarCartao}
          </button>
        )}
      </header>
      {editando ? <FormularioDeEdicao cartao={cartao} aoTerminar={() => setEditando(false)} /> : <BarraDeLimite cartao={cartao} />}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => irParaMes(-1)}
          aria-label={textos.cartoes.faturaAnterior}
          className="flex w-11 items-center justify-center rounded-full bg-superficie"
        >
          <Icone nome="voltar" />
        </button>
        <h2 className="text-lg font-bold capitalize">{formatarNomeDoMes({ mes })}</h2>
        <button
          type="button"
          onClick={() => irParaMes(1)}
          aria-label={textos.cartoes.proximaFatura}
          className="flex w-11 items-center justify-center rounded-full bg-superficie"
        >
          <Icone nome="seguir" />
        </button>
      </div>
      <PainelDaFatura cartao={cartao} mes={mes} />
    </main>
  );
}

function PainelDaFatura({ cartao, mes }: { cartao: DadosDoCartao; mes: string }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const detalhe = useFatura({ familiaId: familia.id, cartaoId: cartao.id, mes });
  const categorias = useCategorias({ familiaId: familia.id });
  const [pagando, setPagando] = useState(false);
  if (detalhe.isPending) return <p className={classes.textoSuave}>{textos.geral.carregando}</p>;
  if (detalhe.isError) return <p className={classes.alertaDeErro}>{textos.geral.naoFoiPossivelCarregar(detalhe.error.message)}</p>;
  const { fatura, itens } = detalhe.data;
  const podePagar = familia.papel !== "leitor" && fatura.abertoCentavos > 0;
  return (
    <>
      <section className={`${classes.cartao} flex flex-col gap-3`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className={classes.textoSuave}>{fatura.abertoCentavos > 0 ? textos.cartoes.emAberto : textos.cartoes.total}</p>
            <p className="text-3xl font-bold">{formatarCentavos(fatura.abertoCentavos > 0 ? fatura.abertoCentavos : fatura.totalCentavos)}</p>
          </div>
          <span className={`text-right ${classes.textoPequenoSuave}`}>
            <span className="block">{textos.cartoes.fechaEm(formatarDataCurta({ data: fatura.fechamento }))}</span>
            <span className="block">{textos.cartoes.venceEm(formatarDataCurta({ data: fatura.vencimento }))}</span>
            <span className="block font-semibold">{textos.cartoes.situacao[fatura.situacao]}</span>
          </span>
        </div>
        {fatura.pagoCentavos > 0 && (
          <p className={classes.textoPequenoSuave}>
            {textos.cartoes.total} {formatarCentavos(fatura.totalCentavos)}
            {textos.formato.separador}
            {textos.cartoes.pago} {formatarCentavos(fatura.pagoCentavos)}
          </p>
        )}
        {fatura.roladoCentavos > 0 && <p className={classes.textoPequenoSuave}>{textos.cartoes.restanteLevado(formatarCentavos(fatura.roladoCentavos))}</p>}
        {podePagar && !pagando && (
          <button type="button" onClick={() => setPagando(true)} className={classes.botaoPrimario}>
            {textos.cartoes.pagarFatura}
          </button>
        )}
        {pagando && <FormularioDePagamento cartao={cartao} mes={mes} abertoCentavos={fatura.abertoCentavos} aoTerminar={() => setPagando(false)} />}
      </section>
      <section>
        <h2 className={classes.tituloDaSecao}>{textos.cartoes.compras}</h2>
        {itens.length === 0 ? (
          <p className={classes.textoSuave}>{textos.cartoes.nenhumaCompra}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {itens.map((item) => (
              <ItemDeCompra key={item.id} item={item} cartaoId={cartao.id} categorias={categorias.data ?? []} />
            ))}
          </ul>
        )}
      </section>
      <Pagamentos cartaoId={cartao.id} mes={mes} pagamentos={detalhe.data.pagamentos} />
    </>
  );
}

function ItemDeCompra({ item, cartaoId, categorias }: { item: ItemDaFatura; cartaoId: string; categorias: Categoria[] }) {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const excluir = useExcluirCompra({ familiaId: familia.id });
  const [aberto, setAberto] = useState(false);
  const nomeDaCategoria = categorias.find((categoria) => categoria.id === item.categoriaId)?.nome ?? textos.geral.semCategoria;
  const rotuloDaOrigem = item.origem in textos.cartoes.origens ? textos.cartoes.origens[item.origem as keyof typeof textos.cartoes.origens] : null;
  const podeExcluir = familia.papel === "dono" && item.compraId !== null;
  const ehCredito = item.tipo === "entrada";
  const conteudo = (
    <>
      <span className="min-w-0">
        <span className="block truncate font-medium">{item.titulo ?? rotuloDaOrigem ?? nomeDaCategoria}</span>
        <span className={`block ${classes.textoPequenoSuave}`}>
          {formatarDataCurta({ data: item.competencia })}
          {textos.formato.separador}
          {nomeDaCategoria}
          {item.parcelaNumero !== null && item.parcelaTotal !== null && `${textos.formato.separador}${textos.cartoes.parcela(item.parcelaNumero, item.parcelaTotal)}`}
        </span>
      </span>
      <span className={`shrink-0 font-semibold ${ehCredito ? classes.valorDeEntrada : classes.valorDeSaida}`}>
        {ehCredito ? textos.formato.sinalDeEntrada : ""}
        {formatarCentavos(item.valorCentavos)}
      </span>
    </>
  );
  return (
    <li className={classes.itemDeLista}>
      {podeExcluir ? (
        <button type="button" onClick={() => setAberto(!aberto)} className="flex w-full items-center justify-between gap-3 p-4 text-left">
          {conteudo}
        </button>
      ) : (
        <div className="flex w-full items-center justify-between gap-3 p-4">{conteudo}</div>
      )}
      {aberto && podeExcluir && (
        <div className={`${classes.painelInterno} flex flex-col gap-2 text-sm`}>
          <p className={classes.textoPequenoSuave}>{textos.cartoes.confirmarExcluirCompra}</p>
          <button
            type="button"
            disabled={excluir.isPending}
            onClick={() =>
              item.compraId &&
              excluir.mutate({ cartaoId, compraId: item.compraId }, { onError: (erro) => mostrarAviso({ texto: erro.message }) })
            }
            className={`${classes.botaoPerigoSuave} self-start`}
          >
            {textos.cartoes.excluirCompra}
          </button>
        </div>
      )}
    </li>
  );
}

function Pagamentos({ cartaoId, mes, pagamentos }: { cartaoId: string; mes: string; pagamentos: DetalheDaFatura["pagamentos"] }) {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const estornar = useEstornarPagamentoDaFatura({ familiaId: familia.id });
  const hoje = obterHojeNoFuso({ fuso: familia.fuso });
  if (pagamentos.length === 0) return null;
  return (
    <section>
      <h2 className={classes.tituloDaSecao}>{textos.cartoes.pagamentos}</h2>
      <ul className="flex flex-col gap-2">
        {pagamentos.map((pagamento) => (
          <li key={pagamento.id} className={`${classes.itemDeLista} flex items-center justify-between gap-3 p-4`}>
            <span className="min-w-0">
              <span className={`block font-medium ${pagamento.estornado ? "text-texto-apagado line-through" : ""}`}>{formatarCentavos(pagamento.valorCentavos)}</span>
              <span className={`block ${classes.textoPequenoSuave}`}>
                {formatarDataCurta({ data: pagamento.data })}
                {pagamento.estornado && `${textos.formato.separador}${textos.cartoes.estornado}`}
              </span>
            </span>
            {!pagamento.estornado && familia.papel !== "leitor" && (
              <button
                type="button"
                disabled={estornar.isPending}
                onClick={() =>
                  estornar.mutate(
                    { cartaoId, mes, pagamentoId: pagamento.id, data: hoje },
                    {
                      onSuccess: () => mostrarAviso({ texto: textos.cartoes.pagamentoEstornado }),
                      onError: (erro) => mostrarAviso({ texto: erro.message }),
                    },
                  )
                }
                className={`${classes.botaoSecundario} text-sm`}
              >
                {textos.cartoes.estornar}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function FormularioDePagamento({
  cartao,
  mes,
  abertoCentavos,
  aoTerminar,
}: {
  cartao: DadosDoCartao;
  mes: string;
  abertoCentavos: number;
  aoTerminar: () => void;
}) {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const contas = useContas({ familiaId: familia.id });
  const pagar = usePagarFatura({ familiaId: familia.id });
  const [chaveDeIdempotencia] = useState(() => crypto.randomUUID());
  const [modo, setModo] = useState<ModoDePagamentoDaFatura>("total");
  const [valorCentavos, setValorCentavos] = useState(abertoCentavos);
  const [contaId, setContaId] = useState(cartao.contaId ?? "");
  const hoje = obterHojeNoFuso({ fuso: familia.fuso });
  const valorValido = valorCentavos > 0 && (modo === "total" || valorCentavos < abertoCentavos);
  const diferencaCentavos = modo === "total" ? valorCentavos - abertoCentavos : 0;

  useEffect(() => {
    if (modo === "total") setValorCentavos(abertoCentavos);
  }, [abertoCentavos, modo]);

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    pagar.mutate(
      { cartaoId: cartao.id, mes, dados: { valorCentavos, data: hoje, contaId: contaId || null, modo }, chaveDeIdempotencia },
      {
        onSuccess: (resultado) => {
          const texto =
            resultado.roladoCentavos > 0
              ? textos.cartoes.restanteRegistrado(formatarCentavos(resultado.roladoCentavos))
              : resultado.jurosCentavos > 0
                ? textos.cartoes.jurosRegistrados(formatarCentavos(resultado.jurosCentavos))
                : resultado.creditoCentavos > 0
                  ? textos.cartoes.creditoRegistrado(formatarCentavos(resultado.creditoCentavos))
                  : textos.cartoes.faturaPaga;
          mostrarAviso({ texto });
          aoTerminar();
        },
      },
    );
  }

  return (
    <form onSubmit={aoSalvar} className="flex flex-col gap-3 border-t border-borda pt-3">
      <div className={classes.segmentado}>
        {MODOS_DE_PAGAMENTO.map((opcao) => (
          <button
            key={opcao}
            type="button"
            onClick={() => setModo(opcao)}
            className={`${classes.opcaoDoSegmentado} ${modo === opcao ? classes.opcaoAtivaDoSegmentado : classes.opcaoInativaDoSegmentado}`}
          >
            {textos.cartoes.modos[opcao]}
          </button>
        ))}
      </div>
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.valorPago}
        <CampoDeValor centavos={valorCentavos} aoMudar={setValorCentavos} tamanho="normal" />
      </label>
      <p className={classes.textoPequenoSuave}>{modo === "total" ? textos.cartoes.explicacaoDoTotal : textos.cartoes.explicacaoDoParcial}</p>
      {diferencaCentavos > 0 && <p className={classes.situacaoAtencao}>{textos.cartoes.previaDeJuros(formatarCentavos(diferencaCentavos))}</p>}
      {diferencaCentavos < 0 && <p className={classes.situacaoAtencao}>{textos.cartoes.previaDeCredito(formatarCentavos(-diferencaCentavos))}</p>}
      <SeletorDeConta contas={contas.data ?? []} valor={contaId} aoMudar={setContaId} />
      {pagar.error && (
        <p role="alert" className={classes.alertaDeErro}>
          {pagar.error.message}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={pagar.isPending || !valorValido} className={`${classes.botaoPrimario} flex-1`}>
          {pagar.isPending ? textos.geral.salvando : textos.cartoes.pagarFatura}
        </button>
        <button type="button" onClick={aoTerminar} className={classes.botaoSecundario}>
          {textos.geral.cancelar}
        </button>
      </div>
    </form>
  );
}

function FormularioDeEdicao({ cartao, aoTerminar }: { cartao: DadosDoCartao; aoTerminar: () => void }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const contas = useContas({ familiaId: familia.id });
  const editar = useEditarCartao({ familiaId: familia.id });
  const [nome, setNome] = useState(cartao.nome);
  const [titular, setTitular] = useState(cartao.titular);
  const [limiteCentavos, setLimiteCentavos] = useState(cartao.limiteCentavos);
  const [contaId, setContaId] = useState(cartao.contaId ?? "");

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    editar.mutate(
      { cartaoId: cartao.id, alteracoes: { nome: nome.trim(), titular: titular.trim(), limiteCentavos, contaId: contaId || null } },
      { onSuccess: aoTerminar },
    );
  }

  return (
    <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-3`}>
      <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} required placeholder={textos.cartoes.nome} className={classes.campo} />
      <input
        value={titular}
        onChange={(evento) => setTitular(evento.target.value)}
        maxLength={60}
        required
        placeholder={textos.cartoes.titular}
        className={classes.campo}
      />
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.limite}
        <CampoDeValor centavos={limiteCentavos} aoMudar={setLimiteCentavos} tamanho="normal" />
      </label>
      <SeletorDeConta contas={contas.data ?? []} valor={contaId} aoMudar={setContaId} />
      {editar.error && (
        <p role="alert" className={classes.alertaDeErro}>
          {editar.error.message}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={editar.isPending || !nome.trim() || !titular.trim() || limiteCentavos <= 0} className={`${classes.botaoPrimario} flex-1`}>
          {editar.isPending ? textos.geral.salvando : textos.geral.salvar}
        </button>
        <button type="button" onClick={aoTerminar} className={classes.botaoSecundario}>
          {textos.geral.cancelar}
        </button>
      </div>
    </form>
  );
}
