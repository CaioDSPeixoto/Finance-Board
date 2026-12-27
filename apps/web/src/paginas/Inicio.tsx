import { PrimeirosPassos } from "../componentes/PrimeirosPassos";
import { DicaDaCaju } from "../componentes/Caju";
import { Link } from "react-router";
import { useCategorias, useResumo, type Resumo } from "../api/financeiro";
import { useValoresOcultos, usePreferencias, useSalvarPreferencias } from "../api/usuario";
import { Icone, type NomeDoIcone } from "../componentes/Icone";
import { LinhaDeFatura } from "../componentes/LinhaDeFatura";
import { LinhaDeLancamento } from "../componentes/LinhaDeLancamento";
import { ValorProtegido } from "../componentes/ValorProtegido";
import { BarraDeProgresso, EsqueletoDeLista, EstadoDeErro, EstadoVazio, IconeEmCirculo, Secao, type TomVisual } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarNomeDoMes } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";

export function Inicio() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const ocultos = useValoresOcultos();
  const resumo = useResumo({ familiaId: familia.id });
  const categorias = useCategorias({ familiaId: familia.id });

  return (
    <main className={classes.pagina}>
      <header className="flex items-center justify-between gap-3">
        <h1 className={classes.tituloDaPagina}>{textos.inicio.titulo}</h1>
        <span data-guia="privacidade"><BotaoDeOcultarValores /></span>
      </header>
      {resumo.isPending && <EsqueletoDeLista linhas={4} />}
      {resumo.isError && <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(resumo.error.message)} aoTentarDeNovo={() => void resumo.refetch()} />}
      {resumo.data && !resumo.isError && (
        <>
          {!ocultos && resumo.data.contas.length === 1 && resumo.data.contas[0]?.padrao &&
            !resumo.data.mes.entradasCentavos && !resumo.data.mes.saidasCentavos &&
            !resumo.data.proximosVencimentos.length && !resumo.data.faturasAPagar.length &&
            <PrimeirosPassos key={familia.id} inicio />}
          <div className="grid gap-4 min-[1050px]:grid-cols-2">
            <Link data-guia="saldo" to="/contas" className={`${classes.cartaoDestaque} flex flex-col gap-4`}>
              <span className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-medium text-texto-suave">
                  <Icone nome="carteira" tamanho={18} />
                  {textos.operacoes.livre}
                </span>
                <span className="flex items-center gap-1 text-sm font-medium text-destaque-claro">
                  {textos.inicio.verContas}
                  <Icone nome="seguir" tamanho={16} />
                </span>
              </span>
              <span className={`block ${classes.valorGrande} ${resumo.data.saldoDisponivelCentavos < 0 ? classes.valorDeFalta : ""}`}>
                <ValorProtegido>{formatarCentavos(resumo.data.saldoDisponivelCentavos)}</ValorProtegido>
              </span>
              <span className={classes.textoSuave}>{textos.operacoes.reservado} <ValorProtegido>{formatarCentavos(resumo.data.saldoReservadoCentavos)}</ValorProtegido></span>
              <span className={classes.textoSuave}>{textos.contas.saldoTotal} <ValorProtegido>{formatarCentavos(resumo.data.saldoTotalCentavos)}</ValorProtegido></span>
              <span className={`mt-auto flex items-center justify-between gap-3 border-t border-borda pt-3 ${classes.textoSuave}`}>
                <span>{textos.inicio.saldoPrevisto}</span>
                <span className={`whitespace-nowrap font-semibold tabular-nums ${resumo.data.mes.saldoPrevistoNoFimDoMesCentavos < 0 ? classes.valorDeFalta : "text-texto"}`}>
                  <ValorProtegido>{formatarCentavos(resumo.data.mes.saldoPrevistoNoFimDoMesCentavos)}</ValorProtegido>
                </span>
              </span>
            </Link>
            <div className="empty:hidden min-[1050px]:order-last min-[1050px]:col-span-2"><DicaDaCaju resumo={resumo.data} /></div>
            <ResumoDoMes mes={resumo.data.mes} />
          </div>
          <section aria-label={textos.inicio.indicadores} className="grid gap-1 rounded-2xl max-sm:border max-sm:border-borda max-sm:bg-superficie max-sm:p-3 sm:grid-cols-3 md:gap-3">
            <Indicador
              icone="alerta"
              rotulo={textos.inicio.vencidos}
              valor={formatarCentavos(resumo.data.vencidos.totalCentavos)}
              detalhe={textos.inicio.quantidadeDeContas(resumo.data.vencidos.quantidade)}
              tom={resumo.data.vencidos.quantidade > 0 ? "perigo" : "neutro"}
            />
            <Indicador icone="saida" rotulo={textos.inicio.aPagarEm7Dias} valor={formatarCentavos(resumo.data.aPagarNosProximosDiasCentavos)} tom="aviso" />
            <Indicador icone="entrada" rotulo={textos.inicio.aReceberEm7Dias} valor={formatarCentavos(resumo.data.aReceberNosProximosDiasCentavos)} tom="sucesso" />
          </section>
          <div id="vencimentos" className="scroll-mt-20">
          <Secao
            titulo={textos.inicio.proximosVencimentos}
            acao={
              <Link to="/lancamentos" className={`${classes.linkDeAcao} -mt-3`}>
                {textos.inicio.verTodos}
              </Link>
            }
          >
            {resumo.data.proximosVencimentos.length === 0 && resumo.data.faturasAPagar.length === 0 ? (
              <EstadoVazio icone="confirmar" titulo={textos.inicio.nadaVencendo} texto={textos.inicio.nadaVencendoDetalhe} />
            ) : (
              <ul className="flex flex-col gap-2">
                {resumo.data.faturasAPagar.map((fatura) => (
                  <LinhaDeFatura key={fatura.id} fatura={fatura} />
                ))}
                {resumo.data.proximosVencimentos.map((lancamento) => (
                  <LinhaDeLancamento key={lancamento.id} lancamento={lancamento} categorias={categorias.data ?? []} />
                ))}
              </ul>
            )}
          </Secao>
          </div>
        </>
      )}
      <Link to="/planejamento" className={classes.botaoSecundario}><Icone nome="alta" />{textos.gestao.plano}</Link>
    </main>
  );
}

function BotaoDeOcultarValores() {
  const textos = useTextos();
  const preferencias = usePreferencias({ ativo: true });
  const salvar = useSalvarPreferencias();
  const ocultos = preferencias.data?.ocultarValores ?? false;
  return (
    <button
      type="button"
      aria-pressed={ocultos}
      aria-label={ocultos ? textos.configuracoes.mostrarValores : textos.configuracoes.ocultarValores}
      disabled={!preferencias.data}
      onClick={() => salvar.mutate({ ocultarValores: !ocultos })}
      className={classes.botaoDeIcone}
    >
      <Icone nome={ocultos ? "olhoFechado" : "olho"} />
    </button>
  );
}

function ResumoDoMes({ mes }: { mes: Resumo["mes"] }) {
  const textos = useTextos();
  const sobra = mes.resultadoCentavos >= 0;
  return (
    <Link to="/lancamentos" className={`${classes.cartao} flex flex-col gap-4`}>
      <span className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Icone nome="grafico" tamanho={18} />
          <span className="first-letter:uppercase">{textos.inicio.resumoDoMes(formatarNomeDoMes({ mes: mes.mes }))}</span>
        </span>
        <Icone nome="seguir" tamanho={16} />
      </span>
      <LinhaDoResumo
        icone="entrada"
        tom="sucesso"
        rotulo={textos.inicio.entradas}
        valor={mes.entradasCentavos}
        parte={mes.recebidoCentavos}
        detalhe={textos.inicio.recebido(formatarCentavos(mes.recebidoCentavos))}
      />
      <LinhaDoResumo
        icone="saida"
        tom="perigo"
        rotulo={textos.inicio.saidas}
        valor={mes.saidasCentavos}
        parte={mes.pagoCentavos}
        detalhe={textos.inicio.pago(formatarCentavos(mes.pagoCentavos))}
      />
      {mes.assinaturasCentavos > 0 && <p className={classes.textoPequenoSuave}>Saídas incluem <ValorProtegido>{formatarCentavos(mes.assinaturasCentavos)}</ValorProtegido> em assinaturas previstas.</p>}
      {mes.paraGuardarCentavos > 0 && (
        <LinhaDoResumo
          icone="meta"
          tom="destaque"
          rotulo={textos.metas.paraGuardarNoMes}
          valor={mes.paraGuardarCentavos}
          parte={mes.guardadoCentavos}
          detalhe={textos.metas.guardadoNoResumo(formatarCentavos(mes.guardadoCentavos))}
        />
      )}
      <span className="flex items-center justify-between gap-3 border-t border-borda pt-3">
        <span className={classes.textoSuave}>{sobra ? textos.inicio.sobraDoMes : textos.inicio.faltaNoMes}</span>
        <span className={`font-bold tabular-nums ${sobra ? classes.valorDeSobra : classes.valorDeFalta}`}><ValorProtegido>{formatarCentavos(Math.abs(mes.resultadoCentavos))}</ValorProtegido></span>
      </span>
    </Link>
  );
}

function LinhaDoResumo({
  icone,
  tom,
  rotulo,
  valor,
  parte,
  detalhe,
}: {
  icone: NomeDoIcone;
  tom: TomVisual;
  rotulo: string;
  valor: number;
  parte: number;
  detalhe: string;
}) {
  return (
    <span className="flex items-center gap-3">
      <IconeEmCirculo icone={icone} tom={tom} tamanho="pequeno" />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-medium">{rotulo}</span>
          <span className="font-semibold tabular-nums"><ValorProtegido>{formatarCentavos(valor)}</ValorProtegido></span>
        </span>
        <BarraDeProgresso parte={parte} total={valor} tom={tom} rotulo={detalhe} />
        <span className={classes.textoPequenoSuave}><ValorProtegido>{detalhe}</ValorProtegido></span>
      </span>
    </span>
  );
}

function Indicador({ icone, rotulo, valor, detalhe, tom }: { icone: NomeDoIcone; rotulo: string; valor: string; detalhe?: string; tom: TomVisual }) {
  return (
    <div className={`${classes.cartaoCompacto} max-sm:border-0 max-sm:p-0 max-sm:shadow-none max-sm:[&>span]:hidden flex min-w-0 items-center gap-3 sm:flex-col sm:items-start sm:gap-2 ${tom === "perigo" ? "border-perigo/50" : ""}`}>
      <IconeEmCirculo icone={icone} tom={tom} tamanho="pequeno" />
      <div className="flex min-w-0 flex-1 items-baseline justify-between gap-2 sm:flex-col sm:items-start sm:gap-1">
        <p className="text-sm leading-tight text-texto-suave sm:text-xs">{rotulo}</p>
        <p className="min-w-0 break-words text-right font-bold tabular-nums sm:text-left"><ValorProtegido>{valor}</ValorProtegido></p>
        {detalhe && <p className={`${classes.textoPequenoSuave} hidden sm:block`}>{detalhe}</p>}
      </div>
    </div>
  );
}
