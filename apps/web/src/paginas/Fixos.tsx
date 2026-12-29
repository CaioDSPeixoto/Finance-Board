import { AvisoDaCaju } from "../componentes/AvisoDaCaju";
import { pode } from "../api/financeiro";
import { useRef, useState, type FormEvent } from "react";
import {
  useCategorias,
  useContas,
  useCriarFixo,
  useEditarFixo,
  useExcluirFixo,
  useFixos,
  useMudarSituacaoDoFixo,
  type Categoria,
  type Fixo,
} from "../api/financeiro";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { CampoDeValor } from "../componentes/CampoDeValor";
import { Icone } from "../componentes/Icone";
import { SeletorDeConta, useContaPreferida } from "../componentes/SeletorDeConta";
import { EsqueletoDeLista, EstadoDeErro, EstadoVazio, IconeEmCirculo, Secao } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { deslocarMes, formatarNomeDoMes, obterHojeNoFuso, obterMesDaData } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { ValorProtegido } from "../componentes/ValorProtegido";

const PADRAO_DE_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

export function Fixos() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const fixos = useFixos({ familiaId: familia.id });
  const categorias = useCategorias({ familiaId: familia.id });
  const [formularioAberto, setFormularioAberto] = useState(false);
  const podeEscrever = pode(familia, "fixos");
  const lista = fixos.data ?? [];
  const ativos = lista.filter((fixo) => fixo.situacao === "ativo");
  const totalQueSai = ativos.filter((fixo) => fixo.tipo === "despesa").reduce((total, fixo) => total + fixo.valorCentavos, 0);
  const totalQueEntra = ativos.filter((fixo) => fixo.tipo === "entrada").reduce((total, fixo) => total + fixo.valorCentavos, 0);

  return (
    <main className={classes.pagina}>
      <CabecalhoDeSubpagina
        titulo={textos.fixos.titulo}
        acao={
          podeEscrever &&
          !formularioAberto && (
            <button type="button" onClick={() => setFormularioAberto(true)} className={`${classes.botaoPrimario} text-sm`}>
              <Icone nome="mais" tamanho={18} />
              Novo mensal
            </button>
          )
        }
      />

      {fixos.data && (
        <section className="grid grid-cols-2 gap-3">
          <div className={`${classes.cartao} flex flex-col gap-2`}>
            <IconeEmCirculo icone="saida" tom="aviso" tamanho="pequeno" />
            <p className={classes.textoPequenoSuave}>{textos.fixos.saiTodoMes}</p>
            <p className={`${classes.valorMedio} ${classes.valorDeSaida}`}><ValorProtegido>{formatarCentavos(totalQueSai)}</ValorProtegido></p>
          </div>
          <div className={`${classes.cartao} flex flex-col gap-2`}>
            <IconeEmCirculo icone="entrada" tom="sucesso" tamanho="pequeno" />
            <p className={classes.textoPequenoSuave}>{textos.fixos.entraTodoMes}</p>
            <p className={`${classes.valorMedio} ${classes.valorDeEntrada}`}><ValorProtegido>{formatarCentavos(totalQueEntra)}</ValorProtegido></p>
          </div>
        </section>
      )}

      {formularioAberto && <FormularioDeFixo aoTerminar={() => setFormularioAberto(false)} />}

      {fixos.isPending && <EsqueletoDeLista />}
      {fixos.isError && <EstadoDeErro mensagem={textos.fixos.naoFoiPossivelCarregar(fixos.error.message)} aoTentarDeNovo={() => void fixos.refetch()} />}
      {fixos.data && lista.length === 0 && !formularioAberto && (
        <EstadoVazio
          icone="fixos"
          titulo={textos.fixos.nenhumaAinda}
          texto={textos.fixos.nenhumaAindaDetalhe}
          acao={
            podeEscrever && (
              <button type="button" onClick={() => setFormularioAberto(true)} className={classes.botaoPrimario}>
                <Icone nome="mais" tamanho={18} />
                Novo mensal
              </button>
            )
          }
        />
      )}

      <ListaDeFixos titulo={textos.fixos.gastosFixos} fixos={lista.filter((fixo) => fixo.tipo === "despesa")} categorias={categorias.data ?? []} />
      <ListaDeFixos titulo={textos.fixos.entradasFixas} fixos={lista.filter((fixo) => fixo.tipo === "entrada")} categorias={categorias.data ?? []} />
    </main>
  );
}

function ListaDeFixos({ titulo, fixos, categorias }: { titulo: string; fixos: Fixo[]; categorias: Categoria[] }) {
  if (fixos.length === 0) return null;
  return (
    <Secao titulo={titulo}>
      <ul className="flex flex-col gap-2">
        {fixos.map((fixo) => (
          <ItemDeFixo key={fixo.id} fixo={fixo} categorias={categorias} />
        ))}
      </ul>
    </Secao>
  );
}

function ItemDeFixo({ fixo, categorias }: { fixo: Fixo; categorias: Categoria[] }) {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const editar = useEditarFixo({ familiaId: familia.id });
  const mudarSituacao = useMudarSituacaoDoFixo({ familiaId: familia.id });
  const excluir = useExcluirFixo({ familiaId: familia.id });
  const [aberto, setAberto] = useState(false);
  const [confirmando, setConfirmando] = useState<"encerrar" | "excluir" | null>(null);
  const [valorCentavos, setValorCentavos] = useState(fixo.valorCentavos);
  const [dia, setDia] = useState(fixo.diaDoVencimento);
  const mesAtual = obterMesDaData({ data: obterHojeNoFuso({ fuso: familia.fuso }) });
  const nomeDaCategoria = categorias.find((categoria) => categoria.id === fixo.categoriaId)?.nome ?? textos.geral.semCategoria;
  const rotuloDaSituacao = textos.fixos.situacao[fixo.situacao];
  const ocupado = editar.isPending || mudarSituacao.isPending || excluir.isPending;
  const encerrado = fixo.situacao === "encerrado";
  const encerraEm = fixo.ultimoMes && !encerrado ? fixo.ultimoMes : null;
  const mudouAlgo = valorCentavos !== fixo.valorCentavos || dia !== fixo.diaDoVencimento;
  const podeEscrever = pode(familia, "editarFixos");

  function aoFalhar(erro: Error) {
    mostrarAviso({ texto: erro.message });
  }

  function alternarDetalhes() {
    if (!aberto) {
      setValorCentavos(fixo.valorCentavos);
      setDia(fixo.diaDoVencimento);
    }
    setConfirmando(null);
    setAberto(!aberto);
  }

  function salvarAlteracoes() {
    editar.mutate(
      {
        fixoId: fixo.id,
        alteracoes: {
          ...(valorCentavos !== fixo.valorCentavos ? { valorCentavos } : {}),
          ...(dia !== fixo.diaDoVencimento ? { diaDoVencimento: dia } : {}),
        },
      },
      { onSuccess: () => setAberto(false), onError: aoFalhar },
    );
  }

  return (
    <li className={classes.itemDeLista}>
      <button type="button" onClick={alternarDetalhes} aria-expanded={aberto} className={`${classes.linhaClicavel} rounded-2xl`}>
        <IconeEmCirculo icone={fixo.tipo === "entrada" ? "entrada" : "saida"} tom={fixo.situacao !== "ativo" ? "neutro" : fixo.tipo === "entrada" ? "sucesso" : "aviso"} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{fixo.titulo}</span>
          <span className={`block ${classes.textoPequenoSuave}`}>
            {textos.fixos.todoDia(fixo.diaDoVencimento)}
            {textos.formato.separador}
            {nomeDaCategoria}
            {rotuloDaSituacao && `${textos.formato.separador}${rotuloDaSituacao}`}
            {encerraEm && `${textos.formato.separador}${textos.fixos.encerraEm(formatarNomeDoMes({ mes: encerraEm }))}`}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block font-semibold ${fixo.situacao === "ativo" ? "" : "text-texto-apagado"}`}><ValorProtegido>{formatarCentavos(fixo.valorCentavos)}</ValorProtegido></span>
          {fixo.valorEstimado && <span className={`block ${classes.textoPequenoSuave}`}>{textos.fixos.valorAproximado}</span>}
        </span>
      </button>
      {aberto && podeEscrever && encerrado && (
        <div className={`${classes.painelInterno} flex flex-wrap gap-2 text-sm`}>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => mudarSituacao.mutate({ fixoId: fixo.id, acao: "reabertura" }, { onError: aoFalhar })}
            className={classes.botaoPrimario}
          >
            {textos.fixos.reabrir}
          </button>
        </div>
      )}
      {aberto && podeEscrever && !encerrado && (
        <div className={`${classes.painelInterno} flex flex-col gap-3 text-sm`}>
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <CampoDeValor centavos={valorCentavos} aoMudar={setValorCentavos} tamanho="normal" />
            </div>
            <label className="flex items-center gap-1">
              {textos.fixos.dia}
              <input
                type="number"
                min={1}
                max={31}
                value={dia || ""}
                onChange={(evento) => setDia(Number(evento.target.value))}
                className={`${classes.campoCompacto} w-16`}
              />
            </label>
          </div>
          <p className={classes.textoPequenoSuave}>{textos.fixos.mudancaValeDaquiEmDiante}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={ocupado || !mudouAlgo || valorCentavos <= 0 || dia < 1 || dia > 31}
              onClick={salvarAlteracoes}
              className={classes.botaoPrimario}
            >
              {textos.geral.salvar}
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => mudarSituacao.mutate({ fixoId: fixo.id, acao: fixo.situacao === "pausado" ? "retomada" : "pausa" }, { onError: aoFalhar })}
              className={classes.botaoSecundario}
            >
              {fixo.situacao === "pausado" ? textos.fixos.retomar : textos.fixos.pausar}
            </button>
          </div>
          {confirmando === null ? (
            <div className="flex flex-wrap gap-2 border-t border-borda pt-3">
              {encerraEm ? (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => mudarSituacao.mutate({ fixoId: fixo.id, acao: "reabertura" }, { onError: aoFalhar })}
                  className={`${classes.botaoSecundario} text-destaque-claro`}
                >
                  {textos.fixos.desfazerEncerramento}
                </button>
              ) : (
                <button type="button" disabled={ocupado} onClick={() => setConfirmando("encerrar")} className={classes.botaoPerigoSuave}>
                  {textos.fixos.encerrarDepoisDesteMes}
                </button>
              )}
              {familia.papel === "dono" && (
                <button type="button" disabled={ocupado} onClick={() => setConfirmando("excluir")} className={classes.botaoPerigoSuave}>
                  {textos.geral.excluir}
                </button>
              )}
            </div>
          ) : (
            <div className={classes.caixaDeConfirmacao}>
              <p>{confirmando === "encerrar" ? textos.fixos.confirmarEncerrar : textos.fixos.confirmarExcluir}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() =>
                    confirmando === "encerrar"
                      ? mudarSituacao.mutate({ fixoId: fixo.id, acao: "encerramento", ultimoMes: mesAtual }, { onError: aoFalhar, onSuccess: () => setConfirmando(null) })
                      : excluir.mutate({ fixoId: fixo.id }, { onError: aoFalhar })
                  }
                  className={`${classes.botaoPerigo} flex-1`}
                >
                  {confirmando === "encerrar" ? textos.fixos.encerrar : textos.geral.excluir}
                </button>
                <button type="button" onClick={() => setConfirmando(null)} className={`${classes.botaoSecundario} flex-1`}>
                  {textos.geral.voltar}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export function FormularioDeFixo({ aoTerminar, aoSalvarComSucesso = aoTerminar, tipoInicial }: { aoTerminar: () => void; aoSalvarComSucesso?: () => void; tipoInicial?: "entrada" | "despesa" }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const categorias = useCategorias({ familiaId: familia.id });
  const contas = useContas({ familiaId: familia.id });
  const criar = useCriarFixo({ familiaId: familia.id });
  const mesAtual = obterMesDaData({ data: obterHojeNoFuso({ fuso: familia.fuso }) });
  const chaveDaCriacao = useRef<{ assinatura: string; chave: string } | null>(null);
  const [tipo, setTipo] = useState<"despesa" | "entrada">(tipoInicial ?? "despesa");
  const [titulo, setTitulo] = useState("");
  const [valorCentavos, setValorCentavos] = useState(0);
  const [valorEstimado, setValorEstimado] = useState(false);
  const [categoriaId, setCategoriaId] = useState("");
  const {contaId,setContaId,lembrar,pronta}=useContaPreferida(familia.id,contas.data);
  const [dia, setDia] = useState(10);
  const [resposta, responder] = useState("");
  const futuro = (familia.inicioAcompanhamento?.slice(0,7) ?? "") > mesAtual;
  const [primeiroMes, setPrimeiroMes] = useState(futuro ? familia.inicioAcompanhamento!.slice(0,7) : mesAtual);
  const faltaResposta=!!tipoInicial && primeiroMes===mesAtual && !resposta;
  const categoriasDoTipo = (categorias.data ?? []).filter((categoria) => categoria.tipo === tipo && !categoria.sistema);

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    if(!pronta || faltaResposta) return;
    const dados = {
      tipo,
      titulo: titulo.trim(),
      valorCentavos,
      valorEstimado,
      categoriaId: categoriaId || undefined,
      contaId: contaId || undefined,
      diaDoVencimento: dia,
      primeiroMes,
    };
    const assinatura = JSON.stringify(dados);
    if (chaveDaCriacao.current?.assinatura !== assinatura) chaveDaCriacao.current = { assinatura, chave: crypto.randomUUID() };
    criar.mutate({ dados, chaveDeIdempotencia: chaveDaCriacao.current.chave }, { onSuccess: ()=>{lembrar();aoSalvarComSucesso()} });
  }

  return (
    <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-4`}>
      {!tipoInicial && <div className={classes.segmentado}>
        {(["despesa", "entrada"] as const).map((opcao) => (
          <button
            key={opcao}
            type="button"
            onClick={() => {
              if (tipo !== opcao) responder("");
              setTipo(opcao);
              setCategoriaId("");
            }}
            aria-pressed={tipo === opcao}
                className={`${classes.opcaoDoSegmentado} ${tipo === opcao ? classes.opcaoAtivaDoSegmentado : classes.opcaoInativaDoSegmentado}`}
          >
            {opcao === "despesa" ? textos.geral.gasto : textos.geral.entrada}
          </button>
        ))}
      </div>}
      {tipoInicial && <div className="flex flex-wrap gap-2">
        {(tipo==="entrada"?["Salário","Benefícios","Aposentadoria"]:["Aluguel","Energia","Água","Internet","Celular","Financiamento"]).map(nome=>
          <button type="button" key={nome} className={classes.botaoSecundario} aria-pressed={titulo===nome} onClick={()=>{
            setTitulo(nome);
            setCategoriaId(categoriasDoTipo.find(c=>c.nome===nome || (tipo==="despesa" && nome!=="Financiamento" && c.nome==="Contas da casa"))?.id ?? "");
          }}>{nome}</button>)}
      </div>}
      <label className={classes.rotuloDeCampo}>
        {tipo==="entrada"?"Nome da renda":"Nome da despesa"}
        <input
          value={titulo}
          onChange={(evento) => setTitulo(evento.target.value)}
          maxLength={120}
          required
          placeholder={tipo === "despesa" ? textos.fixos.nomeDoGasto : textos.fixos.nomeDaEntrada}
          className={classes.campo}
        />
      </label>
      <label className={classes.rotuloDeCampo}>
        {textos.fixos.valor}
        <CampoDeValor centavos={valorCentavos} aoMudar={setValorCentavos} tamanho="normal" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={valorEstimado} onChange={(evento) => setValorEstimado(evento.target.checked)} />
        {tipo==="entrada"?"O valor varia a cada recebimento":textos.folha.valorMudaTodoMes}
      </label>
      <label className={classes.rotuloDeCampo}>
        {textos.fixos.categoria}
        <select value={categoriaId} onChange={(evento) => setCategoriaId(evento.target.value)} className={`${classes.selecao} w-full`}>
          <option value="">{textos.geral.semCategoria}</option>
          {categoriasDoTipo.map((categoria) => (
            <option key={categoria.id} value={categoria.id}>
              {categoria.nome}
            </option>
          ))}
        </select>
      </label>
      {!futuro && (primeiroMes===mesAtual || resposta==="sim") && <fieldset className="grid gap-2 text-sm">
        <legend className="font-semibold">{tipo==="entrada"?"Já recebeu este mês e incluiu no saldo?":"Já pagou a conta deste mês?"}</legend>
        <label><input type="radio" name="situacao" checked={resposta==="sim"} onChange={()=>{responder("sim");setPrimeiroMes(deslocarMes({mes:mesAtual,deslocamento:1}))}}/> Sim, começar no próximo mês</label>
        <label><input type="radio" name="situacao" checked={resposta==="nao"} onChange={()=>{responder("nao");setPrimeiroMes(mesAtual)}}/> Não, incluir este mês</label>
        {resposta==="nao" && dia>0 && dia<Number(obterHojeNoFuso({fuso:familia.fuso}).slice(-2)) && <AvisoDaCaju>O dia já passou. Este lançamento ficará em atraso.</AvisoDaCaju>}
      </fieldset>}
      <SeletorDeConta contas={contas.data ?? []} valor={contaId} aoMudar={setContaId} />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          {tipo==="entrada"?"Recebo no dia":textos.fixos.venceTodoDia}
          <input
            type="number"
            required min={1}
            max={31}
            value={dia || ""}
            onChange={(evento) => setDia(Number(evento.target.value))}
            className={`${classes.campoCompacto} w-16`}
          />
        </label>
        <label className="flex items-center gap-2">
          {textos.fixos.aPartirDe}
          <input
            type="month" min={futuro ? familia.inicioAcompanhamento?.slice(0,7) : undefined} required
            placeholder={textos.fixos.formatoDoMes}
            value={primeiroMes}
            onChange={(evento) => {responder(""); setPrimeiroMes(evento.target.value)}}
            className={classes.campoCompacto}
          />
        </label>
      </div>
      {PADRAO_DE_MES.test(primeiroMes) && dia>=1 && dia<=31 && <p role="status" className={classes.ajudaDoCampo}>
        {tipo==="entrada"?"Primeiro recebimento":"Primeiro vencimento"} · {Math.min(dia,new Date(Number(primeiroMes.slice(0,4)),Number(primeiroMes.slice(5)),0).getDate())}/{primeiroMes.slice(5)}/{primeiroMes.slice(0,4)}
      </p>}
      {criar.error && <EstadoDeErro mensagem={criar.error.message} />}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={faltaResposta || !pronta || criar.isPending || !titulo.trim() || valorCentavos <= 0 || dia < 1 || dia > 31 || !PADRAO_DE_MES.test(primeiroMes)}
          className={`${classes.botaoPrimario} flex-1`}
        >
          {criar.isPending ? textos.geral.salvando : tipo === "entrada" ? "Criar renda mensal" : "Criar gasto mensal"}
        </button>
        <button type="button" onClick={aoTerminar} className={classes.botaoSecundario}>
          {textos.geral.cancelar}
        </button>
      </div>
    </form>
  );
}
