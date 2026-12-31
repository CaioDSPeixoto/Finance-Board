import { CalendarioCartoes } from "../componentes/CalendarioCartoes";
import { TetoDoCartao } from "../componentes/Planejamento";
import { DicaDaCaju } from "../componentes/Caju";
import { pode, useOperar } from "../api/financeiro";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useCartoes, useContas, useCriarCartao, type Cartao } from "../api/financeiro";
import { BarraDeLimite } from "../componentes/BarraDeLimite";
import { CampoDeValor } from "../componentes/CampoDeValor";
import { CartaoDePlastico, EscolhaDeEmissorEBandeira } from "../componentes/CartaoDePlastico";
import { Icone } from "../componentes/Icone";
import { SeletorDeConta, useContaPreferida } from "../componentes/SeletorDeConta";
import { EsqueletoDeLista, EstadoDeErro, EstadoVazio } from "../componentes/Visual";
import { ETIQUETA_DA_SITUACAO_DA_FATURA } from "../componentes/LinhaDeFatura";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import type { Bandeira, Emissor } from "../tema/marcasDeCartao";
import { useTextos } from "../textos";
import { formatarDataCurta, obterHojeNoFuso } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { ValorProtegido } from "../componentes/ValorProtegido";

const DIA_DE_FECHAMENTO_SUGERIDO = 25;
const DIA_DE_VENCIMENTO_SUGERIDO = 5;

export function Cartoes() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const cartoes = useCartoes({ familiaId: familia.id, incluirArquivados:true });
  const ativos=cartoes.data?.filter(c=>!c.arquivado);
  const arquivados=cartoes.data?.filter(c=>c.arquivado)??[];
  const [formularioAberto, setFormularioAberto] = useState(false);
  const totais = (ativos ?? []).reduce((s,c)=>({
    limite:s.limite+c.limiteCentavos, usado:s.usado+c.usadoCentavos, livre:s.livre+c.disponivelCentavos
  }),{limite:0,usado:0,livre:0});
  const podeEscrever = pode(familia, "cartoes");
  return (
    <main className={classes.pagina}>
      <header data-guia="cartoes" className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={classes.tituloDaPagina}>{textos.cartoes.titulo}</h1>
        {podeEscrever && !formularioAberto && (
          <button type="button" onClick={() => setFormularioAberto(true)} className={`${classes.botaoPrimario} text-sm`}>
            <Icone nome="mais" tamanho={18} />
            Novo cartão
          </button>
        )}
      </header>
      {!!ativos?.length && <section className={classes.cartaoDestaque} aria-label="Limites dos cartões ativos">
        <h2 className="font-semibold">Cartões ativos · {ativos.length}</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3">
          {([["Limite total",totais.limite],["Utilizado",totais.usado],["Livre",totais.livre]] as const).map(([nome,valor])=>
            <div key={nome} className="flex justify-between sm:block"><dt>{nome}</dt>
              <dd className="font-bold tabular-nums"><ValorProtegido>{formatarCentavos(valor)}</ValorProtegido></dd></div>)}
        </dl>
      </section>}
      {!formularioAberto && !!ativos?.length && <CalendarioCartoes cartoes={ativos} hoje={obterHojeNoFuso({fuso:familia.fuso})}/>}
      {ativos && <DicaDaCaju cartoes={ativos} />}
      {!formularioAberto && <TetoDoCartao id={null}/>}
      {formularioAberto && <FormularioDeCartao aoTerminar={() => setFormularioAberto(false)} />}
      {cartoes.isPending && <EsqueletoDeLista linhas={2} />}
      {cartoes.isError && <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(cartoes.error.message)} aoTentarDeNovo={() => void cartoes.refetch()} />}
      {cartoes.data?.length === 0 && !formularioAberto && (
        <EstadoVazio
          icone="cartoes"
          titulo={textos.cartoes.nenhumAinda}
          texto={textos.cartoes.nenhumAindaDetalhe}
          acao={
            podeEscrever && (
              <button type="button" onClick={() => setFormularioAberto(true)} className={classes.botaoPrimario}>
                <Icone nome="mais" tamanho={18} />
                {textos.cartoes.adicionarCartao}
              </button>
            )
          }
        />
      )}
      <ul className="grid gap-3 md:grid-cols-2">
        {ativos?.map((cartao) => (
          <ItemDeCartao key={cartao.id} cartao={cartao} />
        ))}
      </ul>
      {!!arquivados.length && <details className={classes.cartao} open={arquivados.some(c=>c.usadoCentavos>0)}>
        <summary className="font-semibold cursor-pointer">Cartões arquivados · {arquivados.length}</summary>
        <p className={classes.textoPequenoSuave}>Fora do limite total. As faturas pendentes continuam no planejamento.</p>
        <ul className="grid gap-2 mt-3">{arquivados.map(c=><li key={c.id}>
          <Link className={classes.itemDeLista+" flex flex-wrap justify-between gap-2 p-3"} to={"/cartoes/"+c.id}>
            <b>{c.nome}</b><span>Utilizado · <ValorProtegido>{formatarCentavos(c.usadoCentavos)}</ValorProtegido></span>
            <span className={classes.linkDeAcao}>Ver cartão</span>
          </Link>
        </li>)}</ul>
      </details>}
      {familia.papel === "dono" && familia.otimizarFaturas && <Otimizar key={familia.id} />}
    </main>
  );
}

function ItemDeCartao({ cartao }: { cartao: Cartao }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const fatura = cartao.faturaAPagar ?? cartao.faturaAtual;
  const rotulo = cartao.faturaAPagar ? textos.cartoes.faturaAPagar : textos.cartoes.faturaAtual;
  return (
    <li>
      <Link to={`/cartoes/${cartao.id}?mes=${fatura.mes}`} className={`${classes.itemDeLista} flex flex-col gap-4 p-3`}>
        <CartaoDePlastico cartao={cartao}>
          <span className="flex items-end justify-between gap-3">
            <span>
              <span className="block text-xs opacity-80">{rotulo}</span>
              <span className={`block ${classes.valorMedio}`}><ValorProtegido>{formatarCentavos(fatura.abertoCentavos > 0 ? fatura.abertoCentavos : fatura.totalCentavos)}</ValorProtegido></span>
            </span>
            <span className="flex flex-col items-end gap-1 text-xs">
              <span className="opacity-80">{textos.cartoes.venceEm(formatarDataCurta({ data: fatura.vencimento }))}</span>
              <span className={ETIQUETA_DA_SITUACAO_DA_FATURA[fatura.situacao]}>{textos.cartoes.situacao[fatura.situacao]}</span>
            </span>
          </span>
        </CartaoDePlastico>
        <span className="flex items-center gap-3 px-1">
          <span className="min-w-0 flex-1">
            <BarraDeLimite cartao={cartao} />
          </span>
          <span className="text-texto-apagado">
            <Icone nome="seguir" tamanho={18} />
          </span>
        </span>
      </Link>
      {pode(familia,"faturas") && fatura.abertoCentavos > 0 && (
        <Link className={classes.botaoSecundario + " mt-2 w-full"} to={"/cartoes/" + cartao.id + "?pagar=1&mes=" + fatura.mes}>
          {textos.cartoes.pagarFatura}
        </Link>
      )}
    </li>
  );
}

export function FormularioDeCartao({ aoCartao, aoTerminar, aoSalvarComSucesso = aoTerminar }: { aoTerminar: () => void; aoSalvarComSucesso?: () => void; aoCartao?:(cartao:Cartao)=>void }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const contas = useContas({ familiaId: familia.id });
  const [passo, mudarPasso] = useState(1);
  const criar = useCriarCartao({ familiaId: familia.id });
  const [nome, setNome] = useState("");
  const [titular, setTitular] = useState("");
  const [emissor, setEmissor] = useState<Emissor>("nubank");
  const [bandeira, setBandeira] = useState<Bandeira>("mastercard");
  const nomeSugerido = emissor === "outro" ? "" : textos.cartoes.emissores[emissor];
  const [modoTeto, definirModo] = useState("");
  const [percentual, definirPercentual] = useState(50);
  const [fixo, definirFixo] = useState(0);
  const [limiteCentavos, setLimiteCentavos] = useState(0);
  const [disponivelInformado, setDisponivelInformado] = useState<number | null>(null);
  const teto = modoTeto==="percentual" ? Math.round(limiteCentavos*percentual/100) : fixo;
  const tetoInvalido = !!modoTeto && (teto<=0 || (modoTeto==="percentual" && (percentual>100 || percentual<1)));
  const disponivelCentavos = disponivelInformado ?? limiteCentavos;
  const [diaDeFechamento, setDiaDeFechamento] = useState(DIA_DE_FECHAMENTO_SUGERIDO);
  const [diaDeVencimento, setDiaDeVencimento] = useState(DIA_DE_VENCIMENTO_SUGERIDO);
  const {contaId,setContaId,pronta} = useContaPreferida(familia.id,contas.data);
  const diasValidos = [diaDeFechamento, diaDeVencimento].every((dia) => dia >= 1 && dia <= 31);
  const invalido = passo === 1 ? !(nome.trim() || nomeSugerido) || !titular.trim()
    : passo === 2 ? tetoInvalido || limiteCentavos <= 0 || disponivelCentavos > limiteCentavos
    : !diasValidos || !pronta;

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    if (invalido || criar.isPending) return;
    if (passo < 3) return mudarPasso(passo + 1);
    criar.mutate(
      {
        nome: nome.trim() || nomeSugerido,
        titular: titular.trim(),
        emissor,
        bandeira,
        limiteCentavos,
        tetoMensalCentavos:modoTeto?teto:undefined,
        limiteJaUsadoCentavos: limiteCentavos - disponivelCentavos,
        diaDeFechamento,
        diaDeVencimento,
        contaId: contaId || undefined,
      },
      { onSuccess: aoCartao ?? aoSalvarComSucesso },
    );
  }

  return (
    <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-4`}>
      <h2 className="font-semibold">{textos.cartoes.novoCartao}</h2>
      <p aria-live="polite">Cartão · {passo}/3 · {["Dados do cartão","Limites","Datas da fatura"][passo-1]}</p>
      {passo===1 && <>
      <CartaoDePlastico cartao={{ nome: nome.trim() || nomeSugerido || textos.cartoes.novoCartao, titular: titular.trim(), emissor, bandeira }} />
      <EscolhaDeEmissorEBandeira emissor={emissor} bandeira={bandeira} aoMudarEmissor={setEmissor} aoMudarBandeira={setBandeira} />
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.rotuloDoNome}
        <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} placeholder={nomeSugerido} className={classes.campo} />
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
      </>}
      {passo===2 && <>
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.limite}
        <CampoDeValor rotulo={textos.cartoes.limite} centavos={limiteCentavos} aoMudar={setLimiteCentavos} tamanho="normal" />
      </label>
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.disponivelHoje}
        <CampoDeValor rotulo={textos.cartoes.disponivelHoje} centavos={disponivelCentavos} aoMudar={setDisponivelInformado} tamanho="normal" />
      </label>
      <p className={`-mt-2 ${classes.ajudaDoCampo}`}>Informe quanto ainda pode usar. A diferença entra como limite usado, sem gerar uma fatura automaticamente.</p>
      {limiteCentavos>disponivelCentavos && <p>Já utilizado · <ValorProtegido>{formatarCentavos(limiteCentavos-disponivelCentavos)}</ValorProtegido></p>}
      {pode(familia,"tetos") && <div className="grid gap-2">
        <label className={classes.rotuloDeCampo}>Teto mensal de gastos (opcional)
          <select className={classes.selecao} value={modoTeto} onChange={e=>definirModo(e.target.value)}>
            <option value="">Sem teto</option><option value="percentual">Porcentagem do limite</option><option value="valor">Valor em reais</option>
          </select>
        </label>
        {modoTeto==="percentual" && <label>Porcentagem do limite (%)<input type="number" min="1" max="100" className={classes.campo} value={percentual||""} onChange={e=>definirPercentual(Number(e.target.value))}/></label>}
        {modoTeto==="valor" && <label>Teto em reais<CampoDeValor rotulo="Teto em reais" tamanho="normal" centavos={fixo} aoMudar={definirFixo}/></label>}
        {modoTeto && <p className={classes.ajudaDoCampo}>Teto de <ValorProtegido>{formatarCentavos(teto)}</ValorProtegido> por mês. Aviso ao atingir 80%. O valor fica fixo até você editar e não altera o limite do banco.</p>}
      </div>}
      {disponivelCentavos > limiteCentavos && <EstadoDeErro mensagem={textos.cartoes.disponivelAcimaDoLimite} />}
      </>}
      {passo===3 && <>
      <div className="flex flex-wrap gap-3 text-sm">
        <CampoDeDia rotulo={textos.cartoes.diaDeFechamento} valor={diaDeFechamento} aoMudar={setDiaDeFechamento} />
        <CampoDeDia rotulo={textos.cartoes.diaDeVencimento} valor={diaDeVencimento} aoMudar={setDiaDeVencimento} />
      </div>
      {!diasValidos && <p role="status">Preencha os dois dias com números de 1 a 31.</p>}
      <p className={classes.ajudaDoCampo}>{textos.cartoes.explicacaoDosDias}</p>
      <SeletorDeConta contas={contas.data ?? []} valor={contaId} aoMudar={setContaId} />
      </>}
      {criar.error && <EstadoDeErro mensagem={criar.error.message} />}
      <div className="flex flex-wrap gap-2">
        {passo>1 && <button type="button" disabled={criar.isPending} onClick={()=>mudarPasso(passo-1)} className={classes.linkDeAcao}>Voltar</button>}
        <button type="submit" disabled={invalido || criar.isPending} className={classes.botaoPrimario+" flex-1"}>
          {passo<3 ? "Avançar" : criar.isPending ? textos.geral.salvando : textos.cartoes.adicionarCartao}
        </button>
        <button type="button" onClick={aoTerminar} className={classes.botaoSecundario}>
          {textos.geral.cancelar}
        </button>
      </div>
    </form>
  );
}

function CampoDeDia({ rotulo, valor, aoMudar }: { rotulo: string; valor: number; aoMudar: (dia: number) => void }) {
  return (
    <label className="flex items-center gap-2">
      {rotulo}
      <input aria-label={rotulo} inputMode="numeric" maxLength={2} required value={valor || ""} onChange={e => {
        if (/^\d{0,2}$/.test(e.target.value)) aoMudar(Number(e.target.value));
      }} className={classes.campoCompacto+" w-16"} />
    </label>
  );
}

function Otimizar() {
  const { familia } = useFamiliaAtual();
  const op = useOperar(familia.id);
  return <details className={classes.cartao}>
    <summary className="cursor-pointer">Otimizar consultas de faturas</summary>
    <p className="py-2 text-sm">Só para o dono. Cada etapa lê até 101 faturas e atualiza o índice de até 100, sem alterar saldos. A consulta anterior fica ativa até a conclusão.</p>
    {op.error && <p role="alert">{op.error.message}</p>}
    {op.data?.id === "concluido" ? <p role="status">Otimização concluída.</p> :
      <button disabled={op.isPending} className={classes.botaoSecundario} onClick={() => op.mutate({acao:"indexarFaturas"})}>
        {op.isPending ? "Atualizando…" : op.data ? "Continuar otimização" : "Atualizar índice"}
      </button>}
  </details>;
}
