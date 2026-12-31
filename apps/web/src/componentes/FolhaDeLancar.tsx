import { celebrarAporte } from "../utilidades/celebrarAporte";
import { useValoresOcultos } from "../api/usuario";
import type { Lancamento as Modelo } from "../api/financeiro";
import { ConferirRepeticao } from "./AvisoDaCaju";
import { DataDaBaixa } from "./DataDaBaixa";
import { PreviaDeParcelas } from "./PreviaDeParcelas";
import { Link } from "react-router";
import { pode, useMetas, usePagarLancamento } from "../api/financeiro";
import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type SyntheticEvent } from "react";
import {
  useCartoes,
  useCategorias,
  useContas,
  useCriarFixo,
  useCriarLancamento,
  useEstornarUltimoPagamento,
  useExcluirCompra,
  useExcluirFixo,
  useExcluirLancamento,
  useRegistrarCompra,
  useSugestoesDeDescricao,
} from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { obterHojeNoFuso, obterMesDaData, somarDias } from "../utilidades/datas";
import { formatarCentavos, obterSimboloDaMoeda } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";
import { Icone } from "./Icone";
import { SeletorDeConta, useContaPreferida } from "./SeletorDeConta";

const QUANTIDADE_DE_CATEGORIAS_RAPIDAS = 6;
const PARCELAS_MAXIMAS_NO_CARTAO = 24;
const OPCOES_DE_PARCELAS = Array.from({ length: PARCELAS_MAXIMAS_NO_CARTAO }, (_, indice) => indice + 1);

export function FolhaDeLancar({ aoFechar,renda,rapido,modelo,mes,aporte=false }: { aporte?:boolean; mes?:string; rapido?:boolean; modelo?:Modelo; renda?:"13º salário"|"PPR";aoFechar: () => void }) {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const categorias = useCategorias({ familiaId: familia.id });
  const sugestoes = useSugestoesDeDescricao({ familiaId: familia.id });
  const contas = useContas({ familiaId: familia.id });
  const cartoes = useCartoes({ familiaId: familia.id });
  const registrarCompra = useRegistrarCompra({ familiaId: familia.id });
  const excluirCompra = useExcluirCompra({ familiaId: familia.id });
  const criar = useCriarLancamento({ familiaId: familia.id });
  const criarFixo = useCriarFixo({ familiaId: familia.id });
  const excluirFixo = useExcluirFixo({ familiaId: familia.id });
  const estornar = useEstornarUltimoPagamento({ familiaId: familia.id });
  const excluir = useExcluirLancamento({ familiaId: familia.id });
  const hoje = obterHojeNoFuso({ fuso: familia.fuso });
  const chaveDaCriacao = useRef<{ assinatura: string; chave: string } | null>(null);
  const soCartao=!pode(familia,"lancar","fixos") && pode(familia,"comprar");
  const fixoObrigatorio=!pode(familia,"lancar") && pode(familia,"fixos");
  const ocultos=useValoresOcultos();
  const protegido=ocultos && !!modelo;
  const permiteAporte=!modelo && !renda && (!mes || mes===hoje.slice(0,7)) && pode(familia,"pagar");
  const [guardar,selecionarAporte]=useState(aporte);
  const metas=useMetas({familiaId:familia.id,enabled:guardar && permiteAporte && !ocultos});
  const pagamento=usePagarLancamento({familiaId:familia.id});
  const [metaId,escolherMeta]=useState("");
  const opcoes=(metas.data??[]).filter(m=>m.situacao==="ativa" && m.faltaCentavos>0 &&
    m.plano?.mes===hoje.slice(0,7) && m.plano.lancamentoId &&
    (!m.prazoMes || m.plano.sugestaoCentavos>m.plano.guardadoNoMesCentavos));
  const destino=opcoes.find(m=>m.id===metaId);
  const limite=destino?.prazoMes && destino.plano?Math.min(destino.faltaCentavos,
    destino.plano.sugestaoCentavos-destino.plano.guardadoNoMesCentavos):destino?.faltaCentavos??0;
  const origem=useContaPreferida(familia.id,contas.data,destino?.contaOrigemId??undefined);
  const tentativa=useRef<{dados:string;chave:string}|null>(null);
  const [simples, simplificar] = useState(!!rapido && !mes);
  const [tipo, setTipo] = useState<"despesa" | "entrada">(modelo?.tipo ?? (renda?"entrada":"despesa"));
  const [centavos, setCentavos] = useState(modelo?.valorCentavos ?? 0);
  const [titulo, setTitulo] = useState<string>(modelo?.titulo ?? renda ?? "");
  const [categoriaId, setCategoriaId] = useState<string | undefined>(renda?(renda==="PPR"?"extras":"salario"):modelo?.categoriaId ?? undefined);
  const {contaId,setContaId,lembrar,pronta}=useContaPreferida(familia.id,contas.data,modelo ? modelo.contaId ?? "" : undefined);
  const [escolhido, setCartaoId] = useState("");
  const cartaoId=escolhido || (soCartao?cartoes.data?.[0]?.id??"":"");
  const [parcelas, setParcelas] = useState(1);
  const [vencimento, setVencimento] = useState(mes ? mes+"-01" : hoje);
  const [outraData, setOutraData] = useState(!!mes);
  const [recebidoEm, definirRecebimento] = useState("");
  const [jaPago, setJaPago] = useState(false);
  const [repeteTodoMes, setRepeteTodoMes] = useState(fixoObrigatorio);
  const [valorEstimado, setValorEstimado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const categoriasDoTipo = (categorias.data ?? [])
    .filter((categoria) => categoria.tipo === tipo && !categoria.sistema)
    .sort((a, b) => b.usosRecentes - a.usosRecentes || a.nome.localeCompare(b.nome, textos.formato.localidade));
  const sugestoesDoTipo = (sugestoes.data ?? []).filter((sugestao) => sugestao.tipo === tipo);
  const ocupado = pagamento.isPending || criar.isPending || criarFixo.isPending || registrarCompra.isPending;
  const autorizado = pode(familia, tipo === "despesa" && cartaoId ? "comprar" : repeteTodoMes ? "fixos" : "lancar");
  const noCartao = tipo === "despesa" && cartaoId !== "";
  const podeSalvar=!protegido && autorizado && (noCartao || pronta) && (!jaPago || (!!recebidoEm && recebidoEm<=hoje));
  const cartaoEscolhido = cartoes.data?.find((cartao) => cartao.id === cartaoId);
  const faltaNomeDoFixo = repeteTodoMes && !noCartao && !titulo.trim();
  const diaDoVencimento = Number(vencimento.slice(8));
  const janela = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const origem = document.activeElement;
    const elemento = janela.current;
    elemento?.showModal();
    if (rapido && !aporte && !protegido) elemento?.querySelector<HTMLInputElement>('input[inputmode="decimal"]')?.focus();
    const rolagemAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = rolagemAnterior;
      elemento?.close();
      if (origem instanceof HTMLElement && origem.isConnected) origem.focus({preventScroll:true});
    };
  }, []);

  function aoApertarEsc(evento: SyntheticEvent) {
    evento.preventDefault();
    aoFechar();
  }

  function aoClicarNoFundo(evento: MouseEvent<HTMLDialogElement>) {
    if (evento.target === janela.current) aoFechar();
  }

  function trocarTipo(novoTipo: "despesa" | "entrada") {
    if (novoTipo === tipo) return;
    setTipo(novoTipo);
    definirRecebimento("");
    setJaPago(false);
    setCategoriaId(undefined);
    if (novoTipo === "entrada") {setCartaoId("");setRepeteTodoMes(fixoObrigatorio)}
  }

  function mudarDescricao(novaDescricao: string) {
    setTitulo(novaDescricao);
    const { localidade } = textos.formato;
    const sugestao = sugestoesDoTipo.find((item) => item.titulo.toLocaleLowerCase(localidade) === novaDescricao.trim().toLocaleLowerCase(localidade));
    if (sugestao && categoriaId === undefined) setCategoriaId(sugestao.categoriaId);
  }

  function trocarFormaDePagamento(novoCartaoId: string) {
    setCartaoId(novoCartaoId);
    setJaPago(false);
    setRepeteTodoMes(!novoCartaoId && fixoObrigatorio);
    setParcelas(1);
    if (novoCartaoId && vencimento > hoje) {
      setVencimento(hoje);
      setOutraData(false);
    }
  }

  function obterChaveDaCriacao({ dados }: { dados: object }): string {
    const assinatura = JSON.stringify(dados);
    if (chaveDaCriacao.current?.assinatura !== assinatura) chaveDaCriacao.current = { assinatura, chave: crypto.randomUUID() };
    return chaveDaCriacao.current.chave;
  }

  async function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    if(guardar){
      const lancamentoId=destino?.plano?.lancamentoId;
      if(!permiteAporte || ocultos || ocupado || !lancamentoId || !origem.pronta || centavos<=0 || centavos>limite) return;
      const dados=JSON.stringify([lancamentoId,hoje,centavos,origem.contaId]);
      if(tentativa.current?.dados!==dados) tentativa.current={dados,chave:crypto.randomUUID()};
      pagamento.mutate({lancamentoId,data:hoje,valorCentavos:centavos,contaId:origem.contaId||null,
        chaveDeIdempotencia:tentativa.current.chave},{onSuccess:()=>{
          mostrarAviso(celebrarAporte(destino.faltaCentavos,centavos,destino.plano?.guardadoNoMesCentavos??0));
          aoFechar();
        }});
      return;
    }
    if (!podeSalvar || ocupado || centavos <= 0 || faltaNomeDoFixo) return;
    setErro(null);
    try {
      if (noCartao) {
        await salvarCompra();
        return;
      }
      if (repeteTodoMes) {
        await salvarComoFixo();
        return;
      }
      const dados = {
        tipo,
        pagamentoEm: jaPago ? recebidoEm : undefined,
        titulo: titulo.trim() || undefined,
        valorCentavos: centavos,
        vencimento,
        categoriaId,
        contaId: contaId || undefined,
      };
      const lancamento = await criar.mutateAsync({ dados, chaveDeIdempotencia: obterChaveDaCriacao({ dados }) });
      lembrar();
      mostrarAviso({
        reacao: "recibo",
        texto: (tipo === "entrada" ? textos.folha.entradaLancada : textos.folha.gastoLancado)(formatarCentavos(centavos)),
        comValor: true,
        aoDesfazer:
          familia.papel === "dono"
            ? async () => {
                if (jaPago) await estornar.mutateAsync({ lancamentoId: lancamento.id, data: recebidoEm });
                await excluir.mutateAsync({ lancamentoId: lancamento.id });
              }
            : undefined,
      });
      aoFechar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : textos.folha.naoFoiPossivelLancar);
    }
  }

  async function salvarCompra() {
    const dados = { titulo: titulo.trim() || undefined, valorCentavos: centavos, data: vencimento, parcelas, categoriaId };
    const { itens } = await registrarCompra.mutateAsync({ cartaoId, dados, chaveDeIdempotencia: obterChaveDaCriacao({ dados: { ...dados, cartaoId } }) });
    const compraId = itens[0]?.compraId;
    mostrarAviso({
      reacao: "recibo",
      texto: textos.folha.compraLancada(formatarCentavos(centavos), cartaoEscolhido?.nome ?? ""),
      comValor: true,
      aoDesfazer: familia.papel === "dono" && compraId ? () => excluirCompra.mutateAsync({ cartaoId, compraId }) : undefined,
    });
    aoFechar();
  }

  async function salvarComoFixo() {
    const dados = {
      tipo,
      titulo: titulo.trim(),
      valorCentavos: centavos,
      valorEstimado,
      categoriaId,
      contaId: contaId || undefined,
      diaDoVencimento,
      primeiroMes: obterMesDaData({ data: vencimento }),
    };
    const fixo = await criarFixo.mutateAsync({ dados, chaveDeIdempotencia: obterChaveDaCriacao({ dados }) });
    lembrar();
    mostrarAviso({
      reacao: "recibo",
      texto: (tipo === "entrada" ? textos.folha.entradaFixaCadastrada : textos.folha.contaFixaCadastrada)(diaDoVencimento),
      aoDesfazer: familia.papel === "dono" ? () => excluirFixo.mutateAsync({ fixoId: fixo.id }) : undefined,
    });
    aoFechar();
  }

  const opcoesDeData = [
    { rotulo: textos.folha.hoje, data: hoje },
    noCartao
      ? { rotulo: textos.folha.ontem, data: somarDias({ data: hoje, dias: -1 }) }
      : { rotulo: textos.folha.amanha, data: somarDias({ data: hoje, dias: 1 }) },
  ];
  const rotuloDoSalvar = ocupado ? textos.geral.salvando : noCartao ? textos.compra :
    repeteTodoMes ? (tipo === "entrada" ? "Criar renda mensal" : "Criar gasto mensal") :
    tipo === "entrada" ? (jaPago ? "Registrar recebimento" : "Salvar entrada a receber") :
    jaPago ? "Registrar gasto pago" : "Salvar gasto a pagar";

  return (
    <dialog
      ref={janela}
      aria-label={guardar ? "Guardar na meta" : simples ? modelo ? "Repetir hoje" : "Lançamento rápido" : textos.navegacao.novoLancamento}
      onCancel={aoApertarEsc}
      onClick={aoClicarNoFundo}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border border-borda bg-fundo p-0 text-texto backdrop:bg-sobreposicao md:m-auto md:max-w-xl md:rounded-3xl"
    >
      <form
        onSubmit={aoSalvar}
        className="flex flex-col gap-4 p-4 pb-[calc(2rem+env(safe-area-inset-bottom))] md:p-6"
      >
        <div className="mx-auto h-1.5 w-12 rounded-full bg-superficie-alta md:hidden" />
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 break-words"><h2 className="text-lg font-bold">{guardar ? "Guardar na meta" : simples ? modelo ? "Repetir hoje" : "Lançamento rápido" : textos.navegacao.novoLancamento}</h2><p className="text-sm">Família · {familia.nome} · #{familia.id.slice(-4)}</p></div>
          <button type="button" onClick={aoFechar} aria-label={textos.geral.fechar} className={classes.botaoDeIcone}>
            <Icone nome="fechar" />
          </button>
        </div>
        <fieldset disabled={ocupado} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
          <div className={classes.segmentado}>
            {(["despesa", "entrada"] as const).filter(o=>!soCartao || o==="despesa").map((opcao) => (
              <button
                key={opcao}
                type="button"
                onClick={() => {selecionarAporte(false);trocarTipo(opcao)}}
                aria-pressed={!guardar && tipo === opcao}
                className={`${classes.opcaoDoSegmentado} flex min-w-0 items-center justify-center gap-1 max-[360px]:flex-col ${opcao === "despesa" ? (!guardar && tipo === opcao ? "bg-perigo-fundo text-perigo ring-1 ring-perigo" : "text-perigo") : (!guardar && tipo === opcao ? "bg-destaque-fundo text-destaque-claro ring-1 ring-destaque" : "text-destaque-claro")}`}
              >
                <Icone nome={opcao === "despesa" ? "queda" : "alta"} />
                {opcao === "despesa" ? textos.geral.gasto : textos.geral.entrada}
              </button>
            ))}
            {permiteAporte && <button type="button" aria-pressed={guardar} onClick={()=>selecionarAporte(true)}
              className={classes.opcaoDoSegmentado+" min-h-11 text-destaque-claro "+(guardar?"bg-destaque-fundo ring-1 ring-destaque":"")}>Guardei</button>}
          </div>
          {guardar ? <>{ocultos?<p>Mostre os valores no Início para guardar dinheiro.</p>:
            metas.isPending?<p role="status">Buscando metas…</p>:metas.error?<button type="button" onClick={()=>void metas.refetch()}>Recarregar metas</button>:<>
            {opcoes.length>0?<label className={classes.rotuloDeCampo}>Meta ou reserva de emergência
              <select className={classes.selecao+" w-full"} value={metaId} onChange={e=>{escolherMeta(e.target.value);pagamento.reset()}}>
                <option value="">Escolha onde guardar</option>
                {opcoes.map(m=><option key={m.id} value={m.id}>{m.nome}</option>)}
              </select>
            </label>:<p>Nenhuma meta disponível para receber aportes neste mês.</p>}
            {destino && <>
              <label>Quanto você guardou hoje?
                <CampoDeValor centavos={centavos} aoMudar={n=>{setCentavos(n);pagamento.reset()}} tamanho="normal"/>
              </label>
              <p className={classes.ajudaDoCampo}>Até {formatarCentavos(limite)} {destino.prazoMes?"neste mês":"para concluir a meta"}. O valor sai da conta e fica reservado.</p>
              {centavos>limite && <p role="alert">O valor ultrapassa o que falta guardar.</p>}
              {contas.error?<button type="button" onClick={()=>void contas.refetch()}>Recarregar contas</button>:
                <SeletorDeConta contas={contas.data??[]} valor={origem.contaId} aoMudar={origem.setContaId} rotulo="Conta de origem"/>}
              {pagamento.error && <p role="alert">{pagamento.error.message}</p>}
              <button className={classes.botaoPrimario} type="submit" disabled={!origem.pronta || !!contas.error || centavos<=0 || centavos>limite}>
                {pagamento.isPending?"Guardando…":"Confirmar aporte"}
              </button>
            </>}
            <Link to="/metas" onClick={aoFechar} className={classes.linkDeAcao}>Ver metas e configurar reserva</Link>
          </>}</> : <>
          {!simples && tipo==="entrada" && pode(familia,"lancar") && <div className="flex flex-wrap gap-2">
            {["13º salário","13º · 1ª parcela","13º · 2ª parcela","PPR","Férias"].map(nome=>
              <button type="button" key={nome} aria-pressed={titulo===nome}
                className={"rounded-full border border-borda px-3 py-2 text-sm "+(titulo===nome?"bg-destaque-fundo text-destaque-claro":"")}
                onClick={()=>{
                  setTitulo(nome); setCategoriaId(nome==="PPR" || nome==="Férias"?"extras":"salario");
                  setRepeteTodoMes(false); setValorEstimado(false); setJaPago(false); definirRecebimento("");
                }}>{nome}</button>)}
            {titulo==="Férias" && <small>Informe apenas o adicional líquido se o salário já estiver previsto.</small>}
            {titulo==="PPR" && <small className="w-full">Participação nos lucros e resultados</small>}
          </div>}
          <div className={`${classes.cartao} flex items-baseline gap-2`}>
            <span className="text-xl text-texto-suave">{obterSimboloDaMoeda()}</span>
            <CampoDeValor centavos={centavos} aoMudar={setCentavos} tamanho="grande" />
          </div>
          {simples ? <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Hoje · {categoriasDoTipo.find(c=>c.id===categoriaId)?.nome ?? "Sem categoria"}</span>
            <button type="button" className={classes.botaoSecundario} onClick={()=>simplificar(false)}>Categoria, cartão e data</button>
          </div> : <>
          <div className="flex flex-wrap gap-2">
            {categoriasDoTipo.slice(0, QUANTIDADE_DE_CATEGORIAS_RAPIDAS).map((categoria) => (
              <button
                key={categoria.id}
                type="button"
                onClick={() => setCategoriaId(categoriaId === categoria.id ? undefined : categoria.id)}
                aria-pressed={categoriaId === categoria.id}
                className={`${classes.chip} ${categoriaId === categoria.id ? classes.chipAtivo : classes.chipInativo}`}
              >
                {categoria.nome}
              </button>
            ))}
            {categoriasDoTipo.length > QUANTIDADE_DE_CATEGORIAS_RAPIDAS && (
              <select
                aria-label={textos.folha.maisCategorias}
                value={categoriasDoTipo.slice(0, QUANTIDADE_DE_CATEGORIAS_RAPIDAS).some((categoria) => categoria.id === categoriaId) ? "" : (categoriaId ?? "")}
                onChange={(evento) => setCategoriaId(evento.target.value || undefined)}
                className={`${classes.chipDeSelecao} ${classes.chipInativo}`}
              >
                <option value="">{textos.folha.maisCategorias}</option>
                {categoriasDoTipo.slice(QUANTIDADE_DE_CATEGORIAS_RAPIDAS).map((categoria) => (
                  <option key={categoria.id} value={categoria.id}>
                    {categoria.nome}
                  </option>
                ))}
              </select>
            )}
          </div>
          {tipo === "despesa" && pode(familia, "comprar", "faturas") && (cartoes.data?.length ?? 0) > 0 && (
            <div className="flex items-end gap-2">
              <label className={`${classes.rotuloDeCampo} min-w-0 flex-1`}>
                {textos.folha.pagarCom}
                <select
                  value={cartaoId}
                  onChange={(evento) => trocarFormaDePagamento(evento.target.value)}
                  className={`${classes.selecao} w-full`}
                >
                  {!soCartao && <option value="">{textos.folha.contaOuDinheiro}</option>}
                  {cartoes.data?.map((cartao) => (
                    <option key={cartao.id} value={cartao.id}>
                      {cartao.nome}
                    </option>
                  ))}
                </select>
              </label>
              {noCartao && (
                <label className={classes.rotuloDeCampo}>
                  {textos.folha.parcelas}
                  <select
                    value={parcelas}
                    onChange={(evento) => setParcelas(Number(evento.target.value))}
                    className={classes.selecao}
                  >
                    {OPCOES_DE_PARCELAS.map((quantidade) => (
                      <option key={quantidade} value={quantidade}>
                        {textos.folha.rotuloDaParcela(quantidade)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {opcoesDeData.map((opcao) => (
              <button
                key={opcao.rotulo}
                type="button"
                onClick={() => {
                  setVencimento(opcao.data);
                  setOutraData(false);
                }}
                aria-pressed={!outraData && vencimento === opcao.data}
                className={`${classes.chip} ${!outraData && vencimento === opcao.data ? classes.chipAtivo : classes.chipInativo}`}
              >
                {opcao.rotulo}
              </button>
            ))}
            <button type="button" onClick={() => setOutraData(true)} aria-pressed={outraData} className={`${classes.chip} ${outraData ? classes.chipAtivo : classes.chipInativo}`}>
              {textos.folha.outraData}
            </button>
            {outraData && (
              <input
                type="date"
                value={vencimento}
                onChange={(evento) => setVencimento(evento.target.value)}
                aria-label={noCartao ? textos.folha.dataDaCompra : textos.folha.vencimento}
                className={classes.campoCompacto}
              />
            )}
          </div>
          </>}
          <label className={classes.rotuloDeCampo}>
            {repeteTodoMes && !noCartao ? textos.folha.nomeDaContaFixa : textos.folha.descricaoOpcional}
            <input
              value={titulo}
              onChange={(evento) => mudarDescricao(evento.target.value)}
              maxLength={120}
              list="sugestoes-de-descricao"
              autoComplete="off"
              className={classes.campo}
            />
            <datalist id="sugestoes-de-descricao">
              {sugestoesDoTipo.map((sugestao) => (
                <option key={sugestao.titulo} value={sugestao.titulo} />
              ))}
            </datalist>
          </label>
          {!repeteTodoMes && <ConferirRepeticao tipo={tipo} titulo={titulo} data={vencimento} valor={centavos} cartao={cartaoEscolhido} parcelas={parcelas}/>}
          {noCartao && cartaoEscolhido && (
            <div className={classes.painelInterno}>
              {pode(familia,"comprar") && <PreviaDeParcelas cartao={cartaoEscolhido} valor={centavos} parcelas={parcelas} data={vencimento} />}
              {pode(familia,"comprar") && <p className={classes.textoSuave}>{textos.efeitoCompra}</p>}
              {pode(familia,"faturas") && <>
                <Link className={classes.linkDeAcao} to={"/cartoes/" + cartaoId + "?pagar=1"} onClick={aoFechar}>{textos.cartoes.pagarFatura}</Link>
                <p className={classes.textoPequenoSuave}>{textos.efeitoFatura}</p>
              </>}
            </div>
          )}
          {!noCartao && !soCartao && (
            <>
              <SeletorDeConta contas={contas.data ?? []} valor={contaId} aoMudar={setContaId} />
              {!simples && <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  disabled={fixoObrigatorio || !pode(familia,"fixos")} checked={repeteTodoMes}
                  onChange={(evento) => {
                    setRepeteTodoMes(evento.target.checked);
                    setJaPago(false);
                  }}
                />
                {repeteTodoMes ? textos.folha.repeteTodoDia(diaDoVencimento) : textos.folha.repeteTodoMes}
              </label>}
              {repeteTodoMes ? (
                <label className="flex items-center gap-3">
                  <input type="checkbox" checked={valorEstimado} onChange={(evento) => setValorEstimado(evento.target.checked)} />
                  {textos.folha.valorMudaTodoMes}
                </label>
              ) : (
                <label className="flex min-h-11 items-center gap-3">
                  <input type="checkbox" disabled={!pode(familia,"pagar")} checked={jaPago} onChange={(evento) => {setJaPago(evento.target.checked); definirRecebimento(vencimento && vencimento<=hoje?vencimento:hoje)}} />
                  {tipo === "entrada" ? textos.folha.jaRecebi : textos.folha.jaPaguei}
                </label>
              )}
              {!repeteTodoMes && !pode(familia,"pagar") && <p className={classes.ajudaDoCampo}>Outro membro com permissão poderá confirmar o pagamento ou recebimento.</p>}
              {!simples && jaPago && !repeteTodoMes && <DataDaBaixa entrada={tipo==="entrada"} data={recebidoEm} mudar={definirRecebimento}/>}
            </>
          )}
          </>}
        </fieldset>
        {!guardar && <>
        {protegido && <p role="alert">Mostre os valores no Início antes de repetir.</p>}
        {erro && (
          <p role="alert" className={classes.alertaDeErro}>
            {erro}
          </p>
        )}
        {faltaNomeDoFixo && <p role="status" className={classes.textoSuave}>Dê um nome ao lançamento mensal.</p>}
        {soCartao && cartoes.data?.length===0 && <p role="status">Peça ao dono da família para cadastrar um cartão.</p>}
        {!autorizado && !soCartao && <p role="status" className={classes.textoSuave}>Sua permissão permite registrar {pode(familia,"comprar") ? "compras no cartão" : "lançamentos mensais"}. Confira a forma de pagamento e a repetição.</p>}
        <button type="submit" disabled={!podeSalvar || ocupado || centavos <= 0 || faltaNomeDoFixo} className={classes.botaoPrimario+" min-h-14 text-base"}>
          {ocupado ? <span aria-hidden="true" className="carregando-acao"/> : <Icone nome="confirmar" />}
          {rotuloDoSalvar}
        </button>
        </>}
      </form>
    </dialog>
  );
}
