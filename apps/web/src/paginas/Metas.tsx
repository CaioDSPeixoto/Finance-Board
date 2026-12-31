import { useAporteMensal } from "../componentes/AporteMensal";
import { celebrarAporte } from "../utilidades/celebrarAporte";
import { SimularObjetivo } from "../componentes/SimularObjetivo";
import { Link } from "react-router";
import { useValoresOcultos } from "../api/usuario";
import { deslocarMes as deslocarPrevisao } from "../utilidades/datas";
import { Conquistas } from "../componentes/Conquistas";
import { DicaDaCaju } from "../componentes/Caju";
import { pode, useFixos, usePainel } from "../api/financeiro";
import { useRef, useState, type FormEvent } from "react";
import { useContas, useCriarMeta, useEditarMeta, useEncerrarMeta, useMetas, usePagarLancamento, type Meta } from "../api/financeiro";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { CampoDeValor } from "../componentes/CampoDeValor";
import { Icone } from "../componentes/Icone";
import { JanelaDeConfirmacao } from "../componentes/JanelaDeConfirmacao";
import { SeletorDeConta, useContaPreferida } from "../componentes/SeletorDeConta";
import { BarraDeProgresso, EsqueletoDeLista, EstadoDeErro, IconeEmCirculo } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarNomeDoMes, obterHojeNoFuso, obterMesDaData } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { ValorProtegido } from "../componentes/ValorProtegido";

const PADRAO_DE_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

export function Metas() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const metas = useMetas({ familiaId: familia.id });
  const [formularioAberto, setFormularioAberto] = useState(false);
  const ocultos = useValoresOcultos();
  const podeEscrever = pode(familia, "metas");
  const botaoDeAdicionar = podeEscrever && (
    <button type="button" onClick={() => setFormularioAberto(true)} className={`${classes.botaoPrimario} text-sm`}>
      <Icone nome="mais" tamanho={18} />
      Nova meta
    </button>
  );
  return (
    <main className={classes.pagina}>
      <CabecalhoDeSubpagina titulo={textos.metas.titulo} acao={!formularioAberto && botaoDeAdicionar} />
      {!formularioAberto && metas.data && <DicaDaCaju metas={metas.data} />}
      {!ocultos && !formularioAberto && metas.data && <SimularObjetivo key={familia.id} metas={metas.data}/>}
      {!ocultos && !formularioAberto && <Link to="/conquistas" className={classes.linkDeAcao+" inline-flex items-center gap-2"}><Icone nome="trofeu" tamanho={18}/>Conquistas da Caju</Link>}
      {metas.data && !formularioAberto && <Conquistas key={familia.id} metas={metas.data} />}
      {formularioAberto && <FormularioDeMeta aoTerminar={() => setFormularioAberto(false)} />}
      {metas.isPending && <EsqueletoDeLista linhas={2} />}
      {metas.isError && <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(metas.error.message)} aoTentarDeNovo={() => void metas.refetch()} />}
      {metas.data && !formularioAberto && <Reserva key={familia.id} metas={metas.data}/>}
      <ul className="grid gap-3 md:grid-cols-2">
        {metas.data?.map((meta) => (
          <CartaoDaMeta key={meta.id} meta={meta} />
        ))}
      </ul>
    </main>
  );
}

const nomeReserva="Reserva de emergência";
export function Reserva({metas}:{metas:Meta[]}) {
  const {familia}=useFamiliaAtual();
  const fixos=useFixos({familiaId:familia.id});
  const plano=usePainel(familia.id,"plano",true);
  const [iniciar,abrir]=useState(false);
  const meta=metas.find(m=>m.situacao!=="encerrada" && (m.reservaEmergencia ?? /^reserva (de )?emerg[eê]ncia$/i.test(m.nome.trim())));
  if(fixos.error || plano.error) return <button className={classes.botaoSecundario}
    onClick={()=>{void fixos.refetch();void plano.refetch()}}>Recalcular reserva de emergência</button>;
  if(!fixos.data || !plano.data) return <p>Calculando reserva de emergência…</p>;
  const mensal=fixos.data.reduce((s,f)=>s+(f.situacao==="ativo" && f.tipo==="despesa"?f.valorCentavos:0),0)
    +plano.data.assinaturas.reduce((s,a)=>s+(a.pausada?0:a.valorCentavos),0);
  const alvo=mensal*6;
  if(meta) return alvo>0 && meta.valorAlvoCentavos!==alvo ? <p className={classes.ajudaDoCampo}>Seis meses de despesas fixas e assinaturas equivalem a <ValorProtegido>{formatarCentavos(alvo)}</ValorProtegido>. Você pode editar o alvo da reserva.</p> : null;
  return <section className={classes.cartaoDestaque+" grid gap-3"}>
    <h2 className="font-semibold">{nomeReserva}</h2>
    <p className="text-sm">Defina o alvo total e escolha quanto pretende guardar por mês.</p>
    {alvo>0?<><p>Alvo sugerido · <ValorProtegido>{formatarCentavos(alvo)}</ValorProtegido><br/>6 meses × <ValorProtegido>{formatarCentavos(mensal)}</ValorProtegido> de gastos fixos e assinaturas ativas</p>
      {pode(familia,"metas") && (iniciar?
        <FormularioDeMeta reserva={alvo} aoTerminar={()=>abrir(false)}/>:
        <button className={classes.botaoSecundario} onClick={()=>abrir(true)}>Planejar quanto guardar</button>)}
    </>:<>
      <Link className={classes.linkDeAcao} to="/fixos">Cadastre gastos fixos para calcular o alvo de seis meses</Link>
      {!meta && pode(familia,"metas") && (iniciar?<FormularioDeMeta reserva={0} aoTerminar={()=>abrir(false)}/>:<button className={classes.botaoSecundario} onClick={()=>abrir(true)}>Definir meu próprio alvo</button>)}
    </>}
  </section>;
}

function CartaoDaMeta({ meta }: { meta: Meta }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const [editando, setEditando] = useState(false);
  const [encerrando, setEncerrando] = useState(false);
  const encerrar = useEncerrarMeta({ familiaId: familia.id });
  const podeEscrever = pode(familia, "editarMetas");
  const etiqueta = meta.situacao === "concluida" ? classes.etiquetaSucesso : classes.etiquetaNeutra;
  const rotuloDaGuardado = textos.metas.guardadoDe({ guardado: formatarCentavos(meta.guardadoCentavos), alvo: formatarCentavos(meta.valorAlvoCentavos) });

  return (
    <li className={`${classes.cartao} flex flex-col gap-4`}>
      <div className="flex items-start gap-3">
        <IconeEmCirculo icone="meta" tom={meta.situacao === "concluida" ? "sucesso" : "destaque"} />
        <div className="min-w-0 flex-1">
          <p className="break-words font-semibold">{meta.nome}</p>
          <p className={classes.textoPequenoSuave}>{meta.prazoMes ? textos.metas.ate(formatarNomeDoMes({ mes: meta.prazoMes })) : "Sem prazo"}</p>
        </div>
        <span className={etiqueta}>{textos.metas.situacoes[meta.situacao]}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        <BarraDeProgresso parte={meta.guardadoCentavos} total={meta.valorAlvoCentavos} tom={meta.situacao === "concluida" ? "sucesso" : "destaque"} rotulo={rotuloDaGuardado} />
        <div className={`flex justify-between gap-2 ${classes.textoPequenoSuave}`}>
          <span className={classes.numero}><ValorProtegido>{rotuloDaGuardado}</ValorProtegido></span>
          {meta.faltaCentavos > 0 && <span className={classes.numero}><ValorProtegido>{textos.metas.faltam(formatarCentavos(meta.faltaCentavos))}</ValorProtegido></span>}
        </div>
      </div>
      {!!meta.prazoMes && meta.situacao === "ativa" && <PrevisaoDaMeta meta={meta} />}
      {meta.prazoVencido && <p className={`${classes.etiquetaAviso} self-start`}><ValorProtegido>{textos.metas.prazoVencido(formatarCentavos(meta.faltaCentavos))}</ValorProtegido></p>}
      {meta.situacao === "ativa" && meta.plano && <PlanoDoMes faltaTotal={meta.faltaCentavos} regra={meta.regraMensal} flexivel={!meta.prazoMes && !meta.reservaEmergencia && !meta.regraMensal} livre={!meta.prazoMes ? meta.faltaCentavos : undefined} plano={meta.plano} podeEscrever={pode(familia,"pagar")} />}
      {podeEscrever && meta.situacao !== "encerrada" && !editando && (
        <div className="flex gap-2 border-t border-borda pt-3">
          <button type="button" onClick={() => setEditando(true)} className={`${classes.botaoSecundario} flex-1 text-sm`}>
            <Icone nome="editar" tamanho={18} />
            {textos.metas.editar}
          </button>
          <button type="button" onClick={() => setEncerrando(true)} className={`${classes.botaoPerigoSuave} flex-1 text-sm`}>
            <Icone nome="fechar" tamanho={18} />
            {textos.metas.encerrar}
          </button>
        </div>
      )}
      {editando && <FormularioDeEdicaoDaMeta meta={meta} aoTerminar={() => setEditando(false)} />}
      {encerrando && (
        <JanelaDeConfirmacao
          titulo={textos.metas.encerrar}
          texto={textos.metas.confirmarEncerrar}
          rotuloDeConfirmar={textos.metas.encerrar}
          aoConfirmar={() => encerrar.mutate({ metaId: meta.id }, { onSuccess: () => setEncerrando(false) })}
          aoCancelar={() => {
            encerrar.reset();
            setEncerrando(false);
          }}
          ocupado={encerrar.isPending}
          podeConfirmar
          perigosa
          erro={encerrar.error?.message ?? null}
        />
      )}
    </li>
  );
}

function PlanoDoMes({ regra, faltaTotal, plano, podeEscrever, livre,flexivel }: { regra?:Meta["regraMensal"];faltaTotal:number;flexivel?:boolean;livre?:number; plano: NonNullable<Meta["plano"]>; podeEscrever: boolean }) {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const pagar = usePagarLancamento({ familiaId: familia.id });
  const chaveDoPagamento = useRef(crypto.randomUUID());
  const faltaNoMes = Math.max(0, plano.sugestaoCentavos - plano.guardadoNoMesCentavos);
  const [guardando, setGuardando] = useState(false);
  const [valorCentavos, setValorCentavos] = useState(faltaNoMes);
  const hoje = obterHojeNoFuso({ fuso: familia.fuso });

  function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (!plano.lancamentoId) return;
    pagar.mutate(
      { lancamentoId: plano.lancamentoId, data: hoje, valorCentavos, chaveDeIdempotencia: chaveDoPagamento.current },
      {
        onSuccess: () => {
          chaveDoPagamento.current = crypto.randomUUID();
          mostrarAviso(celebrarAporte(faltaTotal,valorCentavos,plano.guardadoNoMesCentavos));
          setGuardando(false);
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-destaque-fundo p-3">
      {flexivel?<p>Aporte livre. Guarde quanto puder, quando quiser.</p>:<>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium">{regra?regra.pontosBase?(regra.pontosBase/100).toLocaleString("pt-BR")+"% das entradas escolhidas":"Valor mensal":livre!==undefined ? "Referência · 10% do salário" : "Alvo deste mês"}</span>
        <span className={`${classes.valorMedio}`}><ValorProtegido>{formatarCentavos(plano.sugestaoCentavos)}</ValorProtegido></span>
      </div>
      <p className={classes.textoPequenoSuave}>{regra?"Sugestão opcional. Guarde o que couber hoje.":livre!==undefined ? (plano.baseCentavos ? "Tente guardar pelo menos 10% por mês. Pode ser aos poucos, sem compromisso fixo." : "Registre uma entrada na categoria Salário para calcular os 10%. Você já pode guardar qualquer valor.") : textos.metas.motivos[plano.motivo]}</p></>}
      {livre===undefined && faltaNoMes > 0 && <p className="text-sm">Após as contas pendentes e as metas por prazo, a sugestão adicional é de <ValorProtegido>{formatarCentavos(plano.recomendadoCentavos ?? faltaNoMes)}</ValorProtegido>. Confira o saldo antes de guardar.</p>}
      {plano.guardadoNoMesCentavos > 0 && <p className={`${classes.etiquetaSucesso} self-start`}><ValorProtegido>{textos.metas.jaGuardadoNoMes(formatarCentavos(plano.guardadoNoMesCentavos))}</ValorProtegido></p>}
      {podeEscrever && plano.lancamentoId && (livre??faltaNoMes) > 0 && !guardando && (
        <button
          type="button"
          onClick={() => {
            setValorCentavos(plano.recomendadoCentavos ?? faltaNoMes);
            setGuardando(true);
          }}
          className={classes.botaoPrimario}
        >
          <Icone nome="confirmar" tamanho={18} />
          {textos.metas.guardar}
        </button>
      )}
      {guardando && (
        <form onSubmit={guardar} className="flex flex-col gap-3">
          <label className={classes.rotuloDeCampo}>
            {textos.metas.quantoGuardou}
            <CampoDeValor centavos={valorCentavos} aoMudar={setValorCentavos} tamanho="normal" />
          </label>
          {pagar.error && <EstadoDeErro mensagem={pagar.error.message} />}
          <div className="flex gap-2">
            <button type="submit" disabled={pagar.isPending || valorCentavos <= 0 || valorCentavos > (livre??faltaNoMes)} className={`${classes.botaoPrimario} flex-1`}>
              <ValorProtegido>{pagar.isPending ? textos.geral.salvando : textos.metas.guardarValor(formatarCentavos(valorCentavos))}</ValorProtegido>
            </button>
            <button type="button" onClick={() => setGuardando(false)} className={classes.botaoSecundario}>
              {textos.geral.cancelar}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function FormularioDeMeta({ reserva, aoTerminar, aoSalvarComSucesso = aoTerminar }: { reserva?:number; aoTerminar: () => void; aoSalvarComSucesso?: () => void }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const contas = useContas({ familiaId: familia.id });
  const aporte=useAporteMensal(reserva!==undefined);
  const criar = useCriarMeta({ familiaId: familia.id });
  const mesAtual = obterMesDaData({ data: obterHojeNoFuso({ fuso: familia.fuso }) });
  const [nome, setNome] = useState(reserva!==undefined?nomeReserva:"");
  const [valorAlvoCentavos, setValorAlvoCentavos] = useState(reserva??0);
  const [prazoMes, setPrazoMes] = useState(reserva!==undefined?"":deslocarPrevisao({mes:mesAtual,deslocamento:12}));
  const [jaGuardadoCentavos, setJaGuardadoCentavos] = useState(0);
  const {contaId:contaOrigemId,setContaId:setContaOrigemId,pronta}=useContaPreferida(familia.id,contas.data);
  const [origem,definirOrigem]=useState("");
  const separarDoSaldo=jaGuardadoCentavos>0 && origem==="saldo";
  const pendente=!pronta || (jaGuardadoCentavos>0 && !origem) || (separarDoSaldo && !pode(familia,"transferir"));
  const contasDeOrigem = (contas.data ?? []).filter((conta) => conta.tipo !== "reserva");

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    if(pendente) return;
    criar.mutate({ regraMensal:prazoMes?null:aporte.regra, separarDoSaldo, reservaEmergencia:reserva!==undefined, nome: nome.trim(), valorAlvoCentavos, prazoMes:reserva===undefined?prazoMes||null:undefined, jaGuardadoCentavos, contaOrigemId: contaOrigemId || undefined }, { onSuccess: aoSalvarComSucesso });
  }

  return (
    <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-4`}>
      <h2 className="font-semibold">{textos.metas.novaMeta}</h2>
      <label className={classes.rotuloDeCampo}>
        {textos.metas.nome}
        <input readOnly={reserva!==undefined} value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} required placeholder={textos.metas.exemploDoNome} className={classes.campo} />
      </label>
      <label className={classes.rotuloDeCampo}>
        {textos.metas.valorAlvo}
        <CampoDeValor centavos={valorAlvoCentavos} aoMudar={setValorAlvoCentavos} tamanho="normal" />
      </label>
      {reserva===undefined && <label className={classes.rotuloDeCampo}>
        <span><input type="checkbox" checked={!prazoMes} onChange={e=>setPrazoMes(e.target.checked?"":deslocarPrevisao({mes:mesAtual,deslocamento:12}))}/> Sem prazo · valor ou porcentagem mensal</span>
      </label>}
      {!prazoMes && aporte.campo}
      {!!prazoMes && reserva===undefined && <label className={classes.rotuloDeCampo}>
        {textos.metas.prazo}
        <input type="month" min={mesAtual} value={prazoMes} onChange={(evento) => setPrazoMes(evento.target.value)} className={classes.campo} />
      </label>}
      <label className={classes.rotuloDeCampo}>
        {textos.metas.jaGuardado}
        <CampoDeValor centavos={jaGuardadoCentavos} aoMudar={setJaGuardadoCentavos} tamanho="normal" />
      </label>
      {jaGuardadoCentavos>0 && <fieldset className="grid gap-2 text-sm">
        <legend>Esse dinheiro já está no saldo de uma conta cadastrada?</legend>
        <label><input type="radio" name="origem" checked={origem==="saldo"} onChange={()=>definirOrigem("saldo")}/> Sim, separar da conta abaixo sem aumentar o total</label>
        <label><input type="radio" name="origem" checked={origem==="fora"} onChange={()=>definirOrigem("fora")}/> Não, somar ao patrimônio</label>
        {separarDoSaldo && !pode(familia,"transferir") && <p role="alert">Peça a quem pode transferir para separar esse dinheiro.</p>}
      </fieldset>}
      <SeletorDeConta contas={contasDeOrigem} valor={contaOrigemId} aoMudar={setContaOrigemId} rotulo={textos.metas.contaDeOrigem} />
      {criar.error && <EstadoDeErro mensagem={criar.error.message} />}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pendente || criar.isPending || (!prazoMes && !aporte.valido) || !nome.trim() || valorAlvoCentavos <= 0 || (reserva===undefined && !!prazoMes && (!PADRAO_DE_MES.test(prazoMes) || prazoMes < mesAtual))}
          className={`${classes.botaoPrimario} flex-1`}
        >
          {criar.isPending ? textos.geral.salvando : textos.metas.criarMeta}
        </button>
        <button type="button" onClick={aoTerminar} className={classes.botaoSecundario}>
          {textos.geral.cancelar}
        </button>
      </div>
    </form>
  );
}

function FormularioDeEdicaoDaMeta({ meta, aoTerminar }: { meta: Meta; aoTerminar: () => void }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const aporte=useAporteMensal(!!meta.reservaEmergencia,meta.regraMensal);
  const editar = useEditarMeta({ familiaId: familia.id });
  const mesAtual = obterMesDaData({ data: obterHojeNoFuso({ fuso: familia.fuso }) });
  const [nome, setNome] = useState(meta.nome);
  const [valorAlvoCentavos, setValorAlvoCentavos] = useState(meta.valorAlvoCentavos);
  const [prazoMes, setPrazoMes] = useState(!meta.prazoMes ? "" : meta.prazoMes < mesAtual ? mesAtual : meta.prazoMes);

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    editar.mutate({ metaId: meta.id, alteracoes: { regraMensal:prazoMes?null:aporte.regra, nome: nome.trim(), valorAlvoCentavos, prazoMes:meta.reservaEmergencia?undefined:prazoMes||null } }, { onSuccess: aoTerminar });
  }

  return (
    <form onSubmit={aoSalvar} className="flex flex-col gap-4 border-t border-borda pt-3">
      <label className={classes.rotuloDeCampo}>
        {textos.metas.nome}
        <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} required className={classes.campo} />
      </label>
      <label className={classes.rotuloDeCampo}>
        {textos.metas.valorAlvo}
        <CampoDeValor centavos={valorAlvoCentavos} aoMudar={setValorAlvoCentavos} tamanho="normal" />
      </label>
      {!meta.reservaEmergencia && <label className={classes.rotuloDeCampo}>
        <span><input type="checkbox" checked={!prazoMes} onChange={e=>setPrazoMes(e.target.checked?"":deslocarPrevisao({mes:mesAtual,deslocamento:12}))}/> Sem prazo · valor ou porcentagem mensal</span>
      </label>}
      {!prazoMes && aporte.campo}
      {!!prazoMes && <label className={classes.rotuloDeCampo}>
        {textos.metas.prazo}
        <input type="month" min={mesAtual} value={prazoMes} onChange={(evento) => setPrazoMes(evento.target.value)} className={classes.campo} />
      </label>}
      {editar.error && <EstadoDeErro mensagem={editar.error.message} />}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={editar.isPending || (!prazoMes && !aporte.valido) || !nome.trim() || valorAlvoCentavos <= 0 || (!meta.reservaEmergencia && !!prazoMes && (!PADRAO_DE_MES.test(prazoMes) || prazoMes < mesAtual))}
          className={`${classes.botaoPrimario} flex-1`}
        >
          {editar.isPending ? textos.geral.salvando : textos.metas.salvar}
        </button>
        <button type="button" onClick={aoTerminar} className={classes.botaoSecundario}>
          {textos.geral.cancelar}
        </button>
      </div>
    </form>
  );
}

function PrevisaoDaMeta({meta}:{meta:Meta}) {
  const {familia}=useFamiliaAtual();
  const mes = obterHojeNoFuso({fuso:familia.fuso}).slice(0,7);
  const inicio = deslocarPrevisao({mes,deslocamento:-3});
  const anteriores = meta.aportesPorVencimento.filter(a=>a.mes>=inicio && a.mes<mes);
  if(anteriores.length<2 || meta.faltaCentavos<=0) return null;
  const media = anteriores.reduce((s,a)=>s+a.pagoCentavos,0)/anteriores.length;
  if(media<=0)return null;
  const meses = Math.ceil(meta.faltaCentavos/media);
  if(meses>120)return null;
  const previsao = deslocarPrevisao({mes,deslocamento:meses});
  return <details className={classes.textoPequenoSuave}>
    <summary className="cursor-pointer py-3">Previsão da Caju</summary>
    <ValorProtegido>Com a média de {formatarCentavos(Math.round(media))} dos {anteriores.length} meses anteriores registrados, você pode concluir em {formatarNomeDoMes({mes:previsao})}. A estimativa começa no próximo mês e pressupõe aportes regulares, sem resgates.</ValorProtegido>
  </details>;
}
