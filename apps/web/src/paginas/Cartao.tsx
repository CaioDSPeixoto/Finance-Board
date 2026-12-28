import { OpcoesCartao } from "../componentes/OpcoesCartao";
import { useValoresOcultos } from "../api/usuario";
import { RegistrarFatura } from "../componentes/RegistrarFatura";
import { GestaoDoCartao } from "../componentes/GestaoDoCartao";
import { DicaDaCaju } from "../componentes/Caju";
import { Parcelas } from "../componentes/AcoesDoLancamento";
import { pode, useOperar, useRegistrarCompra } from "../api/financeiro";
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
import { CartaoDePlastico, EscolhaDeEmissorEBandeira } from "../componentes/CartaoDePlastico";
import { Icone } from "../componentes/Icone";
import { SeletorDeConta } from "../componentes/SeletorDeConta";
import { EsqueletoDeLista, EstadoDeErro, EstadoVazio, IconeEmCirculo, Secao } from "../componentes/Visual";
import { ETIQUETA_DA_SITUACAO_DA_FATURA } from "../componentes/LinhaDeFatura";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import type { Bandeira, Emissor } from "../tema/marcasDeCartao";
import { obterMensagemDeErro, useTextos } from "../textos";
import { deslocarMes, formatarDataCurta, formatarNomeDoMes, obterHojeNoFuso } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { ValorProtegido } from "../componentes/ValorProtegido";

const MODOS_DE_PAGAMENTO: readonly ModoDePagamentoDaFatura[] = ["total", "antecipacao", "parcial"];

export function Cartao() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const { cartaoId = "" } = useParams();
  const [parametros, setParametros] = useSearchParams();
  const cartoes = useCartoes({ familiaId: familia.id, incluirArquivados:true });
  const [editando, setEditando] = useState(false);
  const cartao = cartoes.data?.find((item) => item.id === cartaoId);
  const mes = parametros.get("mes") ?? cartao?.faturaAPagar?.mes ?? cartao?.faturaAtual.mes ?? "";
  const podeEscrever = pode(familia, "editarCartoes");

  function irParaMes(deslocamento: number) {
    setParametros({ mes: deslocarMes({ mes, deslocamento }) }, { replace: true });
  }

  if (cartoes.isPending)
    return (
      <main className={classes.pagina}>
        <EsqueletoDeLista linhas={3} />
      </main>
    );
  if (cartoes.isError)
    return (
      <main className={classes.pagina}>
        <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(cartoes.error.message)} aoTentarDeNovo={() => void cartoes.refetch()} />
      </main>
    );
  if (!cartao)
    return (
      <main className={classes.pagina}>
        <EstadoDeErro mensagem={obterMensagemDeErro({ codigo: "cartao_nao_encontrado", mensagemDoServidor: undefined })} />
      </main>
    );

  return (
    <main className={classes.pagina}>
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/cartoes" aria-label={textos.geral.voltar} className={classes.botaoDeIcone}>
            <Icone nome="voltar" />
          </Link>
          <div className="min-w-0">
            <h1 className={`${classes.tituloDaPagina} truncate`}>{cartao.nome}</h1>
            <p className={classes.subtituloDaPagina}>{cartao.titular}</p>
          </div>
        </div>
        {!cartao.arquivado && podeEscrever && !editando && (
          <button type="button" onClick={() => setEditando(true)} className={`${classes.botaoSecundario} text-sm`}>
            <Icone nome="editar" tamanho={18} />
            <span className="sr-only sm:not-sr-only">{textos.cartoes.editarCartao}</span>
          </button>
        )}
      </header>
      {cartao.arquivado?<p className={classes.etiquetaAviso}>Arquivado · faturas disponíveis para consulta e pagamento</p>:<DicaDaCaju cartoes={[cartao]} />}
      {!editando && <OpcoesCartao key={cartao.id} cartao={cartao}/>}
      {editando ? (
        <FormularioDeEdicao cartao={cartao} aoTerminar={() => setEditando(false)} />
      ) : (
        <div className="flex flex-col gap-3">
          <CartaoDePlastico cartao={cartao} />
          <BarraDeLimite cartao={cartao} />
          {!cartao.arquivado && <GestaoDoCartao parcelasIniciais={parametros.get("modo")==="parcelas"} key={cartao.id} cartao={cartao} abrir={mes => setParametros({ mes })} />}
        </div>
      )}
      <div className={`${classes.cartaoFino} flex items-center justify-between gap-2`}>
        <button type="button" onClick={() => irParaMes(-1)} aria-label={textos.cartoes.faturaAnterior} className={classes.botaoDeIcone}>
          <Icone nome="voltar" />
        </button>
        <h2 className="text-center font-semibold">Fechamento em {formatarNomeDoMes({ mes })}</h2>
        <button type="button" onClick={() => irParaMes(1)} aria-label={textos.cartoes.proximaFatura} className={classes.botaoDeIcone}>
          <Icone nome="seguir" />
        </button>
      </div>
      <PainelDaFatura key={cartao.id + mes} cartao={cartao} mes={mes} />
    </main>
  );
}

function PainelDaFatura({ cartao, mes }: { cartao: DadosDoCartao; mes: string }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const detalhe = useFatura({ familiaId: familia.id, cartaoId: cartao.id, mes });
  const categorias = useCategorias({ familiaId: familia.id });
  const [busca] = useSearchParams();
  const [pagando, setPagando] = useState(busca.get("pagar") === "1");
  const [registrando, setRegistrando] = useState(false);
  if (detalhe.isPending) return <EsqueletoDeLista linhas={3} />;
  if (detalhe.isError) return <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(detalhe.error.message)} aoTentarDeNovo={() => void detalhe.refetch()} />;
  const { fatura, itens } = detalhe.data;
  const podePagar = pode(familia, "faturas") && fatura.abertoCentavos > 0;
  return (
    <>
      <section className={`${classes.cartaoDestaque} flex flex-col gap-3`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className={classes.textoSuave}>{fatura.abertoCentavos > 0 ? textos.cartoes.emAberto : textos.cartoes.total}</p>
            <p className={classes.valorGrande}><ValorProtegido>{formatarCentavos(fatura.abertoCentavos > 0 ? fatura.abertoCentavos : fatura.totalCentavos)}</ValorProtegido></p>
          </div>
          <span className={`text-right ${classes.textoPequenoSuave}`}>
            <span className="block">{textos.cartoes.fechaEm(formatarDataCurta({ data: fatura.fechamento }))}</span>
            <span className="block">{textos.cartoes.venceEm(formatarDataCurta({ data: fatura.vencimento }))}</span>
            <span className={`mt-1 ${ETIQUETA_DA_SITUACAO_DA_FATURA[fatura.situacao]}`}>{textos.cartoes.situacao[fatura.situacao]}</span>
          </span>
        </div>
        {fatura.pagoCentavos > 0 && (
          <p className={classes.textoPequenoSuave}>
            {textos.cartoes.total} <ValorProtegido>{formatarCentavos(fatura.totalCentavos)}</ValorProtegido>
            {textos.formato.separador}
            {textos.cartoes.pago} <ValorProtegido>{formatarCentavos(fatura.pagoCentavos)}</ValorProtegido>
          </p>
        )}
        {fatura.roladoCentavos > 0 && <p className={classes.textoPequenoSuave}><ValorProtegido>{textos.cartoes.restanteLevado(formatarCentavos(fatura.roladoCentavos))}</ValorProtegido></p>}
        {!cartao.arquivado && (!pagando || !podePagar) && <RegistrarFatura cartao={cartao} fatura={fatura} aoAbrir={setRegistrando} />}
        {podePagar && !pagando && !registrando && (
          <button type="button" onClick={() => setPagando(true)} className={`${classes.botaoPrimario} h-12`}>
            <Icone nome="confirmar" />
            {textos.cartoes.pagarFatura}
          </button>
        )}
        {podePagar && pagando && <FormularioDePagamento cartao={cartao} mes={mes} abertoCentavos={fatura.abertoCentavos} aoTerminar={() => setPagando(false)} />}
      </section>
      <CategoriasDaFatura itens={itens} categorias={categorias.data??[]} total={fatura.totalCentavos}/>
      <Conferencia cartao={cartao} mes={mes} total={fatura.totalCentavos} />
      <Secao titulo={textos.cartoes.compras}>
        {itens.length === 0 ? (
          <EstadoVazio icone="vazio" titulo={textos.cartoes.nenhumaCompra} />
        ) : (
          <ul className="flex flex-col gap-2">
            {itens.map((item) => (
              <ItemDeCompra key={item.id} item={item} cartaoId={cartao.id} categorias={categorias.data ?? []} />
            ))}
          </ul>
        )}
      </Secao>
      <Pagamentos cartaoId={cartao.id} mes={mes} pagamentos={detalhe.data.pagamentos} />
    </>
  );
}

function CategoriasDaFatura({itens,categorias,total}:{itens:ItemDaFatura[];categorias:Categoria[];total:number}) {
  const ocultos=useValoresOcultos();
  if(ocultos || !itens.length) return null;
  const grupos=new Map<string,number>();
  let creditos=0;
  for(const item of itens) {
    if(item.tipo==="entrada"){creditos+=item.valorCentavos;continue}
    const nome=item.origem==="restanteDaFatura"?"Saldo anterior":item.origem==="jurosDaFatura"?"Juros e taxas":
      categorias.find(c=>c.id===item.categoriaId)?.nome??"Sem categoria";
    grupos.set(nome,(grupos.get(nome)??0)+item.valorCentavos);
  }
  const bruto=[...grupos.values()].reduce((a,b)=>a+b,0);
  if(!bruto) return null;
  const base=total>0?total:bruto;
  return <section className={classes.cartao+" grid gap-3"}>
    <h2 className="font-semibold">Fatura por categoria</h2>
    {[...grupos].sort((a,b)=>b[1]-a[1]).map(([nome,valor])=>
      <div key={nome} className="grid gap-1 text-sm">
        <div className="flex flex-wrap justify-between gap-1"><span className="break-all">{nome}</span>
          <b>{formatarCentavos(valor)} · {(valor/base).toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1})}</b>
        </div>
        <div aria-hidden className="h-2 rounded-full bg-superficie-alta">
          <div className="h-full rounded-full bg-destaque" style={{width:100*valor/Math.max(bruto,base)+"%"}}/>
        </div>
      </div>)}
    {creditos>0 && <p className={classes.textoPequenoSuave}>Créditos · {formatarCentavos(creditos)}. {total>0?
      "As barras comparam gastos brutos. Os percentuais usam a fatura líquida e podem somar mais de 100%.":
      "Fatura sem saldo devedor. Percentuais sobre gastos brutos."}</p>}
  </section>;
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
      <IconeEmCirculo icone={ehCredito ? "entrada" : item.origem === "jurosDaFatura" ? "alerta" : "saida"} tom={ehCredito ? "sucesso" : item.origem === "jurosDaFatura" ? "perigo" : "neutro"} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium"><ValorProtegido>{item.titulo ?? rotuloDaOrigem ?? nomeDaCategoria}</ValorProtegido></span>
        <span className={`block ${classes.textoPequenoSuave}`}>
          {formatarDataCurta({ data: item.competencia })}
          {textos.formato.separador}
          {nomeDaCategoria}
          {item.parcelaNumero !== null && item.parcelaTotal !== null && `${textos.formato.separador}${textos.cartoes.parcela(item.parcelaNumero, item.parcelaTotal)}`}
        </span>
      </span>
      <span className={`shrink-0 font-semibold ${ehCredito ? classes.valorDeEntrada : classes.valorDeSaida}`}>
        {ehCredito ? textos.formato.sinalDeEntrada : ""}
        <ValorProtegido>{formatarCentavos(item.valorCentavos)}</ValorProtegido>
      </span>
    </>
  );
  return (
    <li className={classes.itemDeLista}>
      {podeExcluir ? (
        <button type="button" onClick={() => setAberto(!aberto)} aria-expanded={aberto} className={`${classes.linhaClicavel} rounded-2xl`}>
          {conteudo}
        </button>
      ) : (
        <div className="flex w-full items-center gap-3 p-4">{conteudo}</div>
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
            <Icone nome="lixeira" tamanho={18} />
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
              <span className={`block font-medium ${pagamento.estornado ? "text-texto-apagado line-through" : ""}`}><ValorProtegido>{formatarCentavos(pagamento.valorCentavos)}</ValorProtegido></span>
              <span className={`block ${classes.textoPequenoSuave}`}>
                {formatarDataCurta({ data: pagamento.data })}
                {pagamento.estornado && `${textos.formato.separador}${textos.cartoes.estornado}`}
              </span>
            </span>
            {!pagamento.estornado && pode(familia, "estornarFatura") && (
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
                <Icone nome="estornar" tamanho={18} />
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
  const perguntaSeLiberaLimite = diferencaCentavos > 0 && cartao.limiteJaUsadoCentavos > 0;
  const [excedenteLiberaLimite, setExcedenteLiberaLimite] = useState(true);
  const liberadoCentavos = perguntaSeLiberaLimite && excedenteLiberaLimite ? Math.min(diferencaCentavos, cartao.limiteJaUsadoCentavos) : 0;
  const jurosPrevistosCentavos = Math.max(0, diferencaCentavos - liberadoCentavos);

  useEffect(() => {
    if (modo === "total") setValorCentavos(abertoCentavos);
  }, [abertoCentavos, modo]);

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    pagar.mutate(
      { cartaoId: cartao.id, mes, dados: { abertoEsperadoCentavos: abertoCentavos, valorCentavos, data: hoje, contaId: contaId || null, modo, excedenteLiberaLimite: perguntaSeLiberaLimite && excedenteLiberaLimite }, chaveDeIdempotencia },
      {
        onSuccess: (resultado) => {
          const texto = modo==="antecipacao"
            ? "Antecipação registrada. Restam "+formatarCentavos(resultado.fatura.abertoCentavos)+" nesta fatura."
            : resultado.liberadoCentavos > 0
              ? textos.cartoes.limiteLiberado(formatarCentavos(resultado.liberadoCentavos))
              : resultado.roladoCentavos > 0
              ? textos.cartoes.restanteRegistrado(formatarCentavos(resultado.roladoCentavos))
              : resultado.jurosCentavos > 0
                ? textos.cartoes.jurosRegistrados(formatarCentavos(resultado.jurosCentavos))
                : resultado.creditoCentavos > 0
                  ? textos.cartoes.creditoRegistrado(formatarCentavos(resultado.creditoCentavos))
                  : textos.cartoes.faturaPaga;
          mostrarAviso({ reacao: "selo", texto, comValor: texto !== textos.cartoes.faturaPaga });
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
            onClick={() => { if (modo!==opcao) { setModo(opcao); setValorCentavos(opcao==="total"?abertoCentavos:0); } }}
            aria-pressed={modo === opcao}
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
      <p className={classes.textoPequenoSuave}>{modo === "total" ? textos.cartoes.explicacaoDoTotal : modo==="antecipacao" ? "Libera o limite pago e mantém o restante nesta fatura." : textos.cartoes.explicacaoDoParcial}</p>
      {modo==="antecipacao" && valorValido && <p>Restará nesta fatura · <ValorProtegido>{formatarCentavos(abertoCentavos-valorCentavos)}</ValorProtegido></p>}
      {perguntaSeLiberaLimite && (
        <fieldset className={`${classes.cartaoCompacto} flex flex-col gap-2`}>
          <legend className={`mb-1 ${classes.rotuloDeCampo}`}>
            <ValorProtegido>{textos.cartoes.perguntaDoExcedente(formatarCentavos(diferencaCentavos))}</ValorProtegido>
          </legend>
          <label className="flex items-center gap-3">
            <input type="radio" name="excedente" checked={excedenteLiberaLimite} onChange={() => setExcedenteLiberaLimite(true)} />
            <ValorProtegido>{textos.cartoes.excedenteLiberaLimite(formatarCentavos(cartao.limiteJaUsadoCentavos))}</ValorProtegido>
          </label>
          <label className="flex items-center gap-3">
            <input type="radio" name="excedente" checked={!excedenteLiberaLimite} onChange={() => setExcedenteLiberaLimite(false)} />
            {textos.cartoes.excedenteEhJuros}
          </label>
        </fieldset>
      )}
      {liberadoCentavos > 0 && <p className={classes.situacaoAtencao}><ValorProtegido>{textos.cartoes.previaDeLimiteLiberado(formatarCentavos(liberadoCentavos))}</ValorProtegido></p>}
      {jurosPrevistosCentavos > 0 && <p className={classes.situacaoAtencao}><ValorProtegido>{textos.cartoes.previaDeJuros(formatarCentavos(jurosPrevistosCentavos))}</ValorProtegido></p>}
      {diferencaCentavos < 0 && <p className={classes.situacaoAtencao}><ValorProtegido>{textos.cartoes.previaDeCredito(formatarCentavos(-diferencaCentavos))}</ValorProtegido></p>}
      <SeletorDeConta contas={contas.data ?? []} valor={contaId} aoMudar={setContaId} />
      {pagar.error && <EstadoDeErro mensagem={pagar.error.message} />}
      <div className="flex gap-2">
        <button type="submit" disabled={pagar.isPending || !valorValido} className={`${classes.botaoPrimario} flex-1`}>
          {pagar.isPending ? textos.geral.salvando : modo==="antecipacao" ? "Registrar antecipação" : textos.cartoes.pagarFatura}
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
  const [emissor, setEmissor] = useState<Emissor>(cartao.emissor);
  const [bandeira, setBandeira] = useState<Bandeira>(cartao.bandeira);
  const [limiteCentavos, setLimiteCentavos] = useState(cartao.limiteCentavos);
  const [limiteJaUsadoCentavos, setLimiteJaUsadoCentavos] = useState(cartao.limiteJaUsadoCentavos);
  const [contaId, setContaId] = useState(cartao.contaId ?? "");

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    editar.mutate(
      {
        cartaoId: cartao.id,
        alteracoes: {
          nome: nome.trim(),
          titular: titular.trim(),
          emissor,
          bandeira,
          limiteCentavos,
          ...(limiteJaUsadoCentavos === cartao.limiteJaUsadoCentavos ? {} : { limiteJaUsadoCentavos }),
          contaId: contaId || null,
        },
      },
      { onSuccess: aoTerminar },
    );
  }

  return (
    <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-4`}>
      <CartaoDePlastico cartao={{ nome: nome.trim() || cartao.nome, titular: titular.trim(), emissor, bandeira }} />
      <EscolhaDeEmissorEBandeira emissor={emissor} bandeira={bandeira} aoMudarEmissor={setEmissor} aoMudarBandeira={setBandeira} />
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.rotuloDoNome}
        <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} required className={classes.campo} />
      </label>
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.rotuloDoTitular}
        <input
          value={titular}
          onChange={(evento) => setTitular(evento.target.value)}
          maxLength={60}
          required
          placeholder={textos.cartoes.exemploDoTitular}
          className={classes.campo}
        />
      </label>
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.limite}
        <CampoDeValor centavos={limiteCentavos} aoMudar={setLimiteCentavos} tamanho="normal" />
      </label>
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.limiteJaUsado}
        <CampoDeValor centavos={limiteJaUsadoCentavos} aoMudar={setLimiteJaUsadoCentavos} tamanho="normal" />
      </label>
      <p className={`-mt-2 ${classes.ajudaDoCampo}`}>{textos.cartoes.explicacaoDoLimiteJaUsado}</p>
      <SeletorDeConta contas={contas.data ?? []} valor={contaId} aoMudar={setContaId} />
      {editar.error && <EstadoDeErro mensagem={editar.error.message} />}
      <div className="flex gap-2">
        <button type="submit" disabled={editar.isPending || !nome.trim() || !titular.trim() || limiteCentavos <= 0 || limiteJaUsadoCentavos > limiteCentavos} className={`${classes.botaoPrimario} flex-1`}>
          {editar.isPending ? textos.geral.salvando : textos.geral.salvar}
        </button>
        <button type="button" onClick={aoTerminar} className={classes.botaoSecundario}>
          {textos.geral.cancelar}
        </button>
      </div>
    </form>
  );
}

function Conferencia({ cartao, mes, total }: { cartao: DadosDoCartao; mes: string; total: number }) {
  const textos = useTextos();
  const t = textos.operacoes;
  const { familia, mostrarAviso } = useFamiliaAtual();
  const conferir = useOperar(familia.id);
  const [banco, setBanco] = useState(0);
  const [valorCentavos, setValor] = useState(0);
  const [parcelas, setParcelas] = useState(1);
  const [chave, setChave] = useState(() => crypto.randomUUID());
  const compra = useRegistrarCompra({ familiaId: familia.id });
  function registrar() {
    compra.mutate({ cartaoId: cartao.id, chaveDeIdempotencia: chave,
      dados: { saldoAnteriorMes: mes, titulo: t.anterior, valorCentavos, parcelas, data: obterHojeNoFuso({ fuso: familia.fuso }) }
    }, { onSuccess() {
      setChave(crypto.randomUUID());
      setValor(0);
      setParcelas(1);
      mostrarAviso({ texto: t.confirmado });
    } });
  }
  return <>
    <details className={classes.cartao}>
      <summary>{t.conferir}</summary>
      <label>{t.banco}<CampoDeValor tamanho="normal" centavos={banco} aoMudar={setBanco} /></label>
      <p>{t.diferenca} <ValorProtegido>{formatarCentavos(banco - total)}</ValorProtegido></p>
      {pode(familia,"conferir") && <button className={classes.botaoSecundario} disabled={conferir.isPending}
        onClick={() => conferir.mutate({ acao:"conferir", cartaoId:cartao.id, mes, esperado:total, valorCentavos:banco }, {onSuccess:() => mostrarAviso({reacao:"recibo", texto:textos.gestao.salvo})})}>{textos.gestao.conferir}</button>}
      {conferir.error && <p role="alert">{conferir.error.message}</p>}
    </details>
    {cartao.limiteJaUsadoCentavos > 0 && pode(familia, "comprar") && pode(familia, "editarCartoes") &&
      <details className={classes.cartao}>
        <summary>Distribuir saldo anterior em parcelas</summary>
        <div className="grid gap-3">
          <p>{t.anteriorInfo} <ValorProtegido>{formatarCentavos(cartao.limiteJaUsadoCentavos)}</ValorProtegido></p>
          <label>{t.valor}<CampoDeValor tamanho="normal" centavos={valorCentavos} aoMudar={setValor} /></label>
          <Parcelas valor={parcelas} mudar={setParcelas} />
          {compra.error && <p role="alert">{compra.error.message}</p>}
          <button className={classes.botaoPrimario} disabled={compra.isPending || valorCentavos < parcelas || valorCentavos > cartao.limiteJaUsadoCentavos}
            onClick={registrar}>{textos.geral.salvar}</button>
        </div>
      </details>}
  </>;
}
