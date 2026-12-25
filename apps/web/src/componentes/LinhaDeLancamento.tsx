import { AcoesDoLancamento } from "./AcoesDoLancamento";
import { pode } from "../api/financeiro";
import { useRef, useState } from "react";
import {
  useAdiarLancamento,
  useEstornarUltimoPagamento,
  useExcluirLancamento,
  usePagarLancamento,
  type Categoria,
  type Lancamento,
} from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos, type Textos } from "../textos";
import { formatarDataCurta, obterHojeNoFuso, somarDias } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";
import { Icone } from "./Icone";
import { IconeEmCirculo, type TomVisual } from "./Visual";
import { ValorProtegido } from "./ValorProtegido";

export function LinhaDeLancamento({ lancamento, categorias }: { lancamento: Lancamento; categorias: Categoria[] }) {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const pagar = usePagarLancamento({ familiaId: familia.id });
  const estornar = useEstornarUltimoPagamento({ familiaId: familia.id });
  const adiar = useAdiarLancamento({ familiaId: familia.id });
  const excluir = useExcluirLancamento({ familiaId: familia.id });
  const [aberta, setAberta] = useState(false);
  const chaveDoPagamento = useRef(crypto.randomUUID());
  const podeEscrever = pode(familia, "pagar", "editar", "estornar", "editarMetas");
  const [confirmandoValor, setConfirmandoValor] = useState(false);
  const [valorReal, setValorReal] = useState(lancamento.valorCentavos);
  const hoje = obterHojeNoFuso({ fuso: familia.fuso });
  const [novoVencimento, setNovoVencimento] = useState(somarDias({ data: hoje, dias: 1 }));
  const nomeDaCategoria = categorias.find((categoria) => categoria.id === lancamento.categoriaId)?.nome ?? textos.geral.semCategoria;
  const ehEntrada = lancamento.tipo === "entrada";
  const ehMeta = lancamento.metaId !== null;
  const [guardando, setGuardando] = useState(false);
  const [valorGuardado, setValorGuardado] = useState(lancamento.abertoCentavos);
  const situacao = obterSituacao({ lancamento, hoje, textos });
  const ocupado = pagar.isPending || estornar.isPending || adiar.isPending || excluir.isPending;

  async function executar(acao: () => Promise<unknown>) {
    try {
      await acao();
      setAberta(false);
    } catch (erro) {
      mostrarAviso({ texto: erro instanceof Error ? erro.message : textos.geral.naoFoiPossivelConcluir });
    }
  }

  function guardarNaMeta() {
    if (!guardando) {
      setValorGuardado(lancamento.abertoCentavos);
      setGuardando(true);
      return;
    }
    void executar(async () => {
      await pagar.mutateAsync({ lancamentoId: lancamento.id, data: hoje, valorCentavos: valorGuardado, chaveDeIdempotencia: chaveDoPagamento.current });
      chaveDoPagamento.current = crypto.randomUUID();
      setGuardando(false);
    });
  }

  function aoTocarEmPagar() {
    if (lancamento.valorEstimado && !confirmandoValor) {
      setValorReal(lancamento.valorCentavos);
      setConfirmandoValor(true);
      return;
    }
    void executar(async () => {
      await pagar.mutateAsync({
        lancamentoId: lancamento.id,
        data: hoje,
        valorReal: confirmandoValor ? valorReal : undefined,
        chaveDeIdempotencia: chaveDoPagamento.current,
      });
      chaveDoPagamento.current = crypto.randomUUID();
      setConfirmandoValor(false);
    });
  }

  const rotuloDoPagar = confirmandoValor
    ? (ehEntrada ? textos.linha.receberValor : textos.linha.pagarValor)(formatarCentavos(valorReal))
    : ehEntrada
      ? textos.linha.receber
      : textos.linha.pagar;

  return (
    <li className={`${classes.itemDeLista} ${ehMeta ? `lancamento-de-meta ${lancamento.quitado ? "" : "lancamento-de-meta-em-aberto"}` : ""}`}>
      <button
        type="button"
        onClick={() => setAberta((valor) => !valor)}
        aria-expanded={aberta}
        className={`${classes.linhaClicavel} rounded-2xl`}
      >
        <IconeEmCirculo icone={ehMeta ? "meta" : ehEntrada ? "entrada" : "saida"} tom={ehMeta && !lancamento.quitado ? "destaque" : situacao.tom} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{lancamento.titulo ?? nomeDaCategoria}</span>
          <span className={`block ${classes.textoPequenoSuave}`}>
            {formatarDataCurta({ data: lancamento.vencimento })}
            {textos.formato.separador}
            {nomeDaCategoria}
            {ehMeta && `${textos.formato.separador}${textos.linha.meta}`}
            {lancamento.fixoId && `${textos.formato.separador}${textos.linha.fixa}`}
            {lancamento.valorEstimado && `${textos.formato.separador}${textos.linha.valorAproximado}`}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block font-semibold ${ehEntrada ? classes.valorDeEntrada : classes.valorDeSaida}`}>
            {ehEntrada ? textos.formato.sinalDeEntrada : textos.formato.sinalDeSaida} <ValorProtegido>{formatarCentavos(lancamento.valorCentavos)}</ValorProtegido>
          </span>
          <span className={`mt-1 ${situacao.classe}`}><ValorProtegido>{situacao.texto}</ValorProtegido></span>
        </span>
      </button>
      {aberta && podeEscrever && (
        <div className={`flex flex-wrap items-center gap-2 ${classes.painelInterno}`}>
          {!ehMeta && !lancamento.noCreditoCentavos && <AcoesDoLancamento key={lancamento.id + "-" + lancamento.pagoCentavos} item={lancamento} categorias={categorias} fechar={() => setAberta(false)} />}
          {lancamento.noCreditoCentavos > 0 && <span className={classes.textoSuave}>{textos.operacoes.pagoCredito}</span>}
          {pode(familia,"pagar") && !lancamento.quitado && confirmandoValor && (
            <span className="flex w-full items-center gap-2">
              <span className={classes.textoSuave}>{textos.linha.valorReal}</span>
              <span className="flex-1">
                <CampoDeValor centavos={valorReal} aoMudar={setValorReal} tamanho="normal" />
              </span>
            </span>
          )}
          {pode(familia,"pagar") && !lancamento.quitado && ehMeta && guardando && (
            <span className="flex w-full items-center gap-2">
              <span className={classes.textoSuave}>{textos.metas.quantoGuardou}</span>
              <span className="flex-1">
                <CampoDeValor centavos={valorGuardado} aoMudar={setValorGuardado} tamanho="normal" />
              </span>
            </span>
          )}
          {pode(familia,"pagar") && !lancamento.quitado && ehMeta && (
            <button
              type="button"
              disabled={ocupado || (guardando && (valorGuardado <= 0 || valorGuardado > lancamento.abertoCentavos))}
              onClick={guardarNaMeta}
              className={`${classes.botaoPrimario} text-sm`}
            >
              <Icone nome="confirmar" tamanho={18} />
              <ValorProtegido>{guardando ? textos.metas.guardarValor(formatarCentavos(valorGuardado)) : textos.metas.guardar}</ValorProtegido>
            </button>
          )}
          {guardando && (
            <button type="button" onClick={() => setGuardando(false)} className={`${classes.botaoSecundario} text-sm`}>
              {textos.geral.cancelar}
            </button>
          )}
          {pode(familia,"pagar") && !lancamento.quitado && !ehMeta && (
            <button
              type="button"
              disabled={ocupado || (confirmandoValor && valorReal <= 0)}
              onClick={aoTocarEmPagar}
              className={`${classes.botaoPrimario} text-sm`}
            >
              <Icone nome="confirmar" tamanho={18} />
              <ValorProtegido>{rotuloDoPagar}</ValorProtegido>
            </button>
          )}
          {confirmandoValor && (
            <button type="button" onClick={() => setConfirmandoValor(false)} className={`${classes.botaoSecundario} text-sm`}>
              {textos.geral.cancelar}
            </button>
          )}
          {pode(familia,"estornar") && !lancamento.noCreditoCentavos && lancamento.pagoCentavos > 0 && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() =>
                executar(async () => {
                  await estornar.mutateAsync({ lancamentoId: lancamento.id, data: hoje });
                  chaveDoPagamento.current = crypto.randomUUID();
                })
              }
              className={`${classes.botaoSecundario} text-sm`}
            >
              <Icone nome="estornar" tamanho={18} />
              {textos.linha.estornar}
            </button>
          )}
          {pode(familia,"editar") && !lancamento.quitado && !ehMeta && (
            <span className="flex items-center gap-2">
              <input
                type="date"
                value={novoVencimento}
                onChange={(evento) => setNovoVencimento(evento.target.value)}
                aria-label={textos.linha.novoVencimento}
                className={classes.campoCompacto}
              />
              <button
                type="button"
                disabled={ocupado || !novoVencimento}
                onClick={() => executar(() => adiar.mutateAsync({ lancamentoId: lancamento.id, vencimento: novoVencimento }))}
                className={`${classes.botaoSecundario} text-sm`}
              >
                <Icone nome="calendario" tamanho={18} />
                {textos.linha.adiar}
              </button>
            </span>
          )}
          {(ehMeta ? pode(familia,"editarMetas") : familia.papel === "dono") && lancamento.pagoCentavos === 0 && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => executar(() => excluir.mutateAsync({ lancamentoId: lancamento.id }))}
              className={`${ehMeta ? classes.botaoSecundario : classes.botaoPerigoSuave} text-sm`}
            >
              <Icone nome={ehMeta ? "seguir" : "lixeira"} tamanho={18} />
              {ehMeta ? textos.metas.pularEsteMes : textos.geral.excluir}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function obterSituacao({ lancamento, hoje, textos }: { lancamento: Lancamento; hoje: string; textos: Textos }): { texto: string; classe: string; tom: TomVisual } {
  if (lancamento.quitado) return { texto: lancamento.tipo === "entrada" ? textos.linha.recebido : textos.linha.pago, classe: classes.etiquetaSucesso, tom: "sucesso" };
  if (lancamento.pagoCentavos > 0) return { texto: textos.linha.parcial(formatarCentavos(lancamento.abertoCentavos)), classe: classes.etiquetaAviso, tom: "aviso" };
  if (lancamento.vencimento < hoje) return { texto: textos.linha.vencido, classe: classes.etiquetaPerigo, tom: "perigo" };
  if (lancamento.vencimento === hoje) return { texto: textos.linha.venceHoje, classe: classes.etiquetaAviso, tom: "aviso" };
  return { texto: textos.linha.emAberto, classe: classes.etiquetaNeutra, tom: lancamento.tipo === "entrada" ? "sucesso" : "neutro" };
}
