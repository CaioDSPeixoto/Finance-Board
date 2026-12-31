import { useQueryClient } from "@tanstack/react-query";
import type { Meta as MetaAporte } from "../api/financeiro";
import { celebrarAporte } from "../utilidades/celebrarAporte";
import { Repetir } from "./Atalhos";
import { DataDaBaixa } from "./DataDaBaixa";
import { SeletorDeConta } from "./SeletorDeConta";
import { useValoresOcultos } from "../api/usuario";
import { AcoesDoLancamento } from "./AcoesDoLancamento";
import { pode } from "../api/financeiro";
import { useRef, useState } from "react";
import {
  useContas, useAdiarLancamento,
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
  const cache=useQueryClient();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const pagar = usePagarLancamento({ familiaId: familia.id });
  const estornar = useEstornarUltimoPagamento({ familiaId: familia.id });
  const adiar = useAdiarLancamento({ familiaId: familia.id });
  const excluir = useExcluirLancamento({ familiaId: familia.id });
  const [aberta, setAberta] = useState(false);
  const chaveDoPagamento = useRef(crypto.randomUUID());
  const podeEscrever = pode(familia, "lancar", "pagar", "editar", "estornar", "editarMetas");
  const [confirmandoValor, setConfirmandoValor] = useState(false);
  const [valorReal, setValorReal] = useState(lancamento.valorCentavos);
  const hoje = obterHojeNoFuso({ fuso: familia.fuso });
  const privado=useValoresOcultos();
  const contas=useContas({familiaId:familia.id,enabled:confirmandoValor});
  const [data,definirData]=useState(hoje);
  const [conta,escolher]=useState(lancamento.contaId??"");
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
      if ((await acao()) === false) return;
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
      const meta=cache.getQueryData<MetaAporte[]>(["familia",familia.id,"metas"])?.find(m=>m.id===lancamento.metaId);
      await pagar.mutateAsync({ lancamentoId: lancamento.id, data: hoje, valorCentavos: valorGuardado, chaveDeIdempotencia: chaveDoPagamento.current });
      chaveDoPagamento.current = crypto.randomUUID();
      setGuardando(false);
      mostrarAviso(meta?celebrarAporte(meta.faltaCentavos,valorGuardado,lancamento.pagoCentavos):{texto:"Aporte registrado.",reacao:"muda"});
    });
  }

  function aoTocarEmPagar() {
    if (!confirmandoValor) {
      definirData(lancamento.vencimento<=hoje?lancamento.vencimento:hoje);
      escolher(lancamento.contaId??"");
      setValorReal(lancamento.valorCentavos);
      setConfirmandoValor(true);
      return;
    }
    void executar(async () => {
      await pagar.mutateAsync({
        lancamentoId: lancamento.id,
        data, contaId:conta||null,
        valorReal: lancamento.valorEstimado ? valorReal : undefined,
        chaveDeIdempotencia: chaveDoPagamento.current,
      });
      chaveDoPagamento.current = crypto.randomUUID();
      setConfirmandoValor(false);
    });
  }

  const rotuloDoPagar=confirmandoValor?"Confirmar registro":ehEntrada?"Registrar recebimento":"Registrar pagamento";

  return (
    <li className={`${classes.itemDeLista} ${ehMeta ? `lancamento-de-meta ${lancamento.quitado ? "" : "lancamento-de-meta-em-aberto"}` : ""}`}>
      <button
        type="button"
        onClick={() => {setAberta(!aberta);setConfirmandoValor(false);setGuardando(false)}}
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
            {ehMeta && `${textos.formato.separador}${lancamento.quitado?textos.linha.meta:"meta opcional"}`}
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
          {!confirmandoValor && !ehMeta && !lancamento.noCreditoCentavos && pode(familia,"lancar") && <Repetir item={lancamento}/>}
          {!confirmandoValor && !ehMeta && !lancamento.noCreditoCentavos && <AcoesDoLancamento key={lancamento.id + "-" + lancamento.pagoCentavos} item={lancamento} categorias={categorias} fechar={() => setAberta(false)} />}
          {lancamento.noCreditoCentavos > 0 && <span className={classes.textoSuave}>{textos.operacoes.pagoCredito}</span>}
          {pode(familia,"pagar") && !lancamento.quitado && confirmandoValor && lancamento.valorEstimado && (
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
              disabled={ocupado || privado || (guardando && (valorGuardado <= 0 || valorGuardado > lancamento.abertoCentavos))}
              onClick={guardarNaMeta}
              className={`${classes.botaoPrimario} text-sm`}
            >
              <Icone nome="confirmar" tamanho={18} />
              {guardando?"Confirmar reserva":textos.metas.guardar}
            </button>
          )}
          {guardando && (
            <button type="button" onClick={() => setGuardando(false)} className={`${classes.botaoSecundario} text-sm`}>
              {textos.geral.cancelar}
            </button>
          )}
          {confirmandoValor && <div className="grid w-full min-w-0 gap-2">
            <strong>{familia.nome} · <ValorProtegido>{formatarCentavos(lancamento.valorEstimado?valorReal-lancamento.pagoCentavos:lancamento.abertoCentavos)}</ValorProtegido></strong>
            <DataDaBaixa entrada={ehEntrada} data={data} mudar={definirData}/>
            {contas.error?<p role="alert">{contas.error.message}</p>:<SeletorDeConta contas={contas.data??[]} valor={conta} aoMudar={escolher}/>}
            <p className={classes.ajudaDoCampo}>{privado?"Mostre os valores para confirmar.":"O registro só altera o saldo no aplicativo."}</p>
          </div>}
          {pode(familia,"pagar") && !lancamento.quitado && !ehMeta && (
            <button
              type="button"
              disabled={ocupado || (confirmandoValor && (privado || !data || data>hoje || !contas.data || valorReal <= 0))}
              onClick={aoTocarEmPagar}
              className={`${classes.botaoPrimario} text-sm`}
            >
              <Icone nome="confirmar" tamanho={18} />
              {rotuloDoPagar}
            </button>
          )}
          {confirmandoValor && (
            <button type="button" onClick={() => setConfirmandoValor(false)} className={`${classes.botaoSecundario} text-sm`}>
              {textos.geral.cancelar}
            </button>
          )}
          {!confirmandoValor && pode(familia,"estornar") && !lancamento.noCreditoCentavos && lancamento.pagoCentavos > 0 && (
            <button
              type="button"
              disabled={ocupado || privado}
              onClick={() =>
                executar(async () => {
                  if (!await estornar.mutateAsync({ lancamentoId: lancamento.id, data: hoje, confirmar:true })) return false;
                  chaveDoPagamento.current = crypto.randomUUID();
                })
              }
              className={`${classes.botaoSecundario} text-sm`}
            >
              <Icone nome="estornar" tamanho={18} />
              {ehEntrada?"Desfazer recebimento":textos.linha.estornar}
            </button>
          )}
          {!confirmandoValor && pode(familia,"editar") && !lancamento.quitado && !ehMeta && (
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
          {!confirmandoValor && (ehMeta ? pode(familia,"editarMetas") : familia.papel === "dono") && lancamento.pagoCentavos === 0 && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => {if(window.confirm(lancamento.fixoId || ehMeta?"Pular apenas este mês? Esta ocorrência não vai para a lixeira.":"Mover o lançamento para a lixeira?")) void executar(() => excluir.mutateAsync({ lancamentoId: lancamento.id }))}}
              className={`${ehMeta ? classes.botaoSecundario : classes.botaoPerigoSuave} text-sm`}
            >
              <Icone nome={ehMeta ? "seguir" : "lixeira"} tamanho={18} />
              {ehMeta || lancamento.fixoId ? textos.metas.pularEsteMes : textos.geral.excluir}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function obterSituacao({ lancamento, hoje, textos }: { lancamento: Lancamento; hoje: string; textos: Textos }): { texto: string; classe: string; tom: TomVisual } {
  if (lancamento.quitado) return { texto: lancamento.metaId ? "Guardado" : lancamento.tipo === "entrada" ? textos.linha.recebido : textos.linha.pago, classe: classes.etiquetaSucesso, tom: "sucesso" };
  if (lancamento.pagoCentavos > 0) return { texto: textos.linha.parcial(formatarCentavos(lancamento.abertoCentavos)), classe: classes.etiquetaAviso, tom: "aviso" };
  if (lancamento.vencimento < hoje) return { texto: textos.linha.vencido, classe: classes.etiquetaPerigo, tom: "perigo" };
  if (lancamento.vencimento === hoje) return { texto: textos.linha.venceHoje, classe: classes.etiquetaAviso, tom: "aviso" };
  return { texto: textos.linha.emAberto, classe: classes.etiquetaNeutra, tom: lancamento.tipo === "entrada" ? "sucesso" : "neutro" };
}
