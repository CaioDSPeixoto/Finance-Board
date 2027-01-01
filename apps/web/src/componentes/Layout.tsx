import { Fala, IconeCaju } from "../componentes/Radical";
import { obterHojeNoFuso } from "../utilidades/datas";
import { useIsMutating } from "@tanstack/react-query";
import type { Lancamento } from "../api/financeiro";
import { Atualizacao } from "./Atualizacao";
import { EstadoDaRede } from "./EstadoDaRede";
import { marcador } from "../versao";
import { Anuncio } from "../paginas/Novidades";
import { PasseioDaCaju } from "./GuiaDaCaju";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";
import { useFrequenciaDaCaju } from "./PreferenciasDaCaju";
import { DicaDaCaju, RostoDaCaju } from "./Caju";
import { pode } from "../api/financeiro";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { useVersaoDaFamilia, type Familia } from "../api/financeiro";
import { useUsuarioAtual, useValoresOcultos } from "../api/usuario";
import { ProvedorDaFamilia, type Aviso } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { FolhaDeLancar } from "./FolhaDeLancar";
import { Icone, type NomeDoIcone } from "./Icone";
import { SinoDeNotificacoes } from "./Notificacoes";
import { ValorProtegido } from "./ValorProtegido";

const DURACAO_DO_AVISO_EM_MS = 5000;
const DURACAO_DA_TRANSICAO_DE_FAMILIA_EM_MS = 1300;
const ROTAS_DO_MENU = ["/novidades", "/comecar", "/financas", "/conquistas", "/importar", "/menu", "/cartoes", "/contas", "/fixos", "/metas", "/familia", "/familia/configurar", "/convidar", "/usuarios"] as const;
const ITENS_DA_NAVEGACAO = [
  { para: "/", icone: "inicio", chaveDoRotulo: "inicio", exato: true, rotasQueAtivam: [] },
  { para: "/lancamentos", icone: "lancamentos", chaveDoRotulo: "lancamentos", exato: false, rotasQueAtivam: [] },
  { para: "/planejamento", icone: "alta", chaveDoRotulo: "planejamento", exato: false, rotasQueAtivam: [] },
  { para: "/menu", icone: "menu", chaveDoRotulo: "menu", exato: false, rotasQueAtivam: ROTAS_DO_MENU },
] as const satisfies readonly { para: string; icone: NomeDoIcone; chaveDoRotulo: "inicio" | "lancamentos" | "planejamento" | "menu"; exato: boolean; rotasQueAtivam: readonly string[] }[];

export function Layout({ familia, escolherFamilia }: { familia: Familia; escolherFamilia: (familiaId: string, destino?: "/comecar") => void }) {
  const textos = useTextos();
  const modoCaju = useFrequenciaDaCaju();
  const privado = useValoresOcultos();
  const clienteDeConsultas = useQueryClient();
  const { pathname, state, search } = useLocation();
  // O sino consome o parâmetro logo após montar. Preserve a prioridade do push.
  const [veioPorAviso]=useState(()=>new URLSearchParams(search).get("avisos")==="1");
  useLayoutEffect(() => {
    window.scrollTo({top:0,left:0,behavior:"instant"});
  }, [pathname]);
  const [,atualizarMarcador]=useState(false);
  const mostrarLancamento = ["/lancamentos", "/planejamento"].includes(pathname)
    && pode(familia, "lancar", "comprar", "fixos");
  const versao = useVersaoDaFamilia({ familiaId: familia.id });
  const usuario = useUsuarioAtual();
  const salvando = useIsMutating()>0;
  const visita = useRef("");
  useEffect(()=>{
    if (!usuario.data) return;
    const chave = "usos:"+usuario.data.uid+":"+familia.id+":"+pathname;
    if (visita.current===chave) return;
    visita.current=chave;
    if (!["/cartoes","/contas","/fixos","/metas","/financas"].includes(pathname)) return;
    try {localStorage.setItem(chave,String(Number(localStorage.getItem(chave))+1))} catch { /* opcional */ }
  },[usuario.data,familia.id,pathname]);
  // A virada do dia muda vencimentos e projeções mesmo sem gravações na família.
  useEffect(()=>{
    const dataLocal=()=>obterHojeNoFuso({fuso:familia.fuso});
    let dia=dataLocal();
    function conferirDia(){
      if(document.hidden) return;
      const novo=dataLocal();
      if(novo===dia) return;
      dia=novo;
      void clienteDeConsultas.invalidateQueries({queryKey:["familia",familia.id],predicate:q=>
        ["resumo","plano","lancamentos","cartoes","faturas","fatura","metas","analise","notificacoes"].includes(String(q.queryKey[2]))});
    }
    const intervalo=window.setInterval(conferirDia,60000);
    document.addEventListener("visibilitychange",conferirDia);
    return ()=>{window.clearInterval(intervalo);document.removeEventListener("visibilitychange",conferirDia)};
  },[familia.id,familia.fuso,clienteDeConsultas]);
  const versaoAnterior = useRef<number | undefined>(undefined);
  const [rapido, iniciar] = useState<{familiaId:string; modelo?:Lancamento; mes?:string}>();
  const [renda, definirRenda]=useState<"13º salário"|"PPR">();
  const [folhaAberta, setFolhaAberta] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [desfazendo, setDesfazendo] = useState(false);
  const [familiaEmTransicao, setFamiliaEmTransicao] = useState<string | null>(null);
  const familiaAnterior = useRef(familia.id);

  useEffect(() => {
    if (familiaAnterior.current === familia.id) return;
    familiaAnterior.current = familia.id;
    versaoAnterior.current = undefined;
    iniciar(undefined);setFolhaAberta(false);definirRenda(undefined);
    setAviso(null);
    window.scrollTo({ top: 0 });
    if (document.documentElement.classList.contains("reduzir-animacoes") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setFamiliaEmTransicao(familia.nome);
    const temporizador = window.setTimeout(() => setFamiliaEmTransicao(null), DURACAO_DA_TRANSICAO_DE_FAMILIA_EM_MS);
    return () => window.clearTimeout(temporizador);
  }, [familia.id, familia.nome]);

  useEffect(() => {
    if (versao.data === undefined) return;
    if (versaoAnterior.current !== undefined && versaoAnterior.current !== versao.data) {
      clienteDeConsultas.invalidateQueries({ queryKey: ["familias"] });
      clienteDeConsultas.invalidateQueries({ queryKey: ["familia", familia.id] });
    }
    versaoAnterior.current = versao.data;
  }, [versao.data, familia.id, clienteDeConsultas]);

  useEffect(() => {
    if (!aviso) return;
    const temporizador = window.setTimeout(() => setAviso(null), DURACAO_DO_AVISO_EM_MS);
    return () => window.clearTimeout(temporizador);
  }, [aviso]);

  async function desfazer() {
    if (!aviso?.aoDesfazer) return;
    setDesfazendo(true);
    try {
      await aviso.aoDesfazer();
      setAviso({ texto: textos.folha.lancamentoDesfeito });
    } catch {
      setAviso({ texto: textos.folha.naoFoiPossivelDesfazer });
    } finally {
      setDesfazendo(false);
    }
  }

  return (
    <ProvedorDaFamilia value={{ familia, abrirRapido: (modelo,mes) => {iniciar({familiaId:familia.id,modelo,mes});setFolhaAberta(true)}, abrirLancamento: valor=>{definirRenda(valor); setFolhaAberta(true)}, mostrarAviso: setAviso, escolherFamilia }}>
      {salvando && <div role="status" className="processando-caju pointer-events-none fixed inset-x-0 top-0 z-[100] h-1 overflow-hidden bg-superficie"><span className="sr-only">Salvando alterações…</span></div>}
      <PasseioDaCaju key={familia.id}>
      <div className="min-h-dvh md:flex">
        <aside className="hidden md:overflow-y-auto md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:gap-6 md:border-r md:border-borda md:bg-fundo-profundo md:p-4">
          <div className="flex items-center gap-3 px-2 pt-2">
            <RostoDaCaju />
            <span className="min-w-0">
              <span className="block text-lg font-extrabold tracking-tight">{textos.geral.nomeDoApp}</span>
              <AtalhoFamilia nome={familia.nome} />
            </span>
          </div>
          {mostrarLancamento && (
            <button type="button" data-guia="lancar" onClick={() => setFolhaAberta(true)} className={`${classes.botaoPrimario} h-12`}>
              <Icone nome="mais" />
              {textos.navegacao.novoLancamento}
            </button>
          )}
          <nav aria-label={textos.navegacao.principal} className="flex flex-col gap-1">
            {ITENS_DA_NAVEGACAO.map((item) => (
              <ItemDaNavegacao key={item.para} {...item} rotulo={textos.navegacao[item.chaveDoRotulo]} formato="lateral" />
            ))}
            <NavLink to="/configuracoes" className={({isActive})=>"flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold "+(isActive?"bg-destaque-fundo text-destaque-claro":"hover:underline")}>
              <Icone nome="configuracoes" />Configurações
            </NavLink>
          </nav>
        </aside>
        <div className="mx-auto min-w-0 w-full max-w-xl flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] md:max-w-3xl md:pb-12">
          <div className="cabecalho-caju sticky top-0 z-10 flex min-h-14 items-center justify-between gap-2 border-b border-borda bg-fundo/90 px-4 backdrop-blur md:px-8">
            <span className="flex min-w-0 items-center gap-2">
              <span className="relative shrink-0"><span id="cantinho-caju" className="peer block empty:hidden" /><IconeCaju classe="hidden h-9 w-9 max-md:peer-empty:block" /></span>
              <AtalhoFamilia nome={familia.nome} celular />
            </span>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {mostrarLancamento && (
                <button type="button" data-guia="lancar" onClick={() => setFolhaAberta(true)} className="flex min-h-11 max-w-[36vw] items-center gap-1 rounded-full bg-destaque px-2 text-sm font-bold text-texto-sobre-destaque md:hidden">
                  <Icone nome="mais" tamanho={18} />
                  {textos.navegacao.lancar}
                </button>
              )}
              <SinoDeNotificacoes />
            </div>
          </div>
          <EstadoDaRede familiaId={familia.id} privado={privado} />
          <div id="espaco-dica-caju" className="flow-root scroll-mt-14 empty:hidden" />
          {pathname !== "/comecar" && usuario.data && usuario.data.responsavelDaRecuperacao === null && (
            <Link to="/configuracoes" className={`mx-4 mt-3 flex items-center gap-2 md:mx-8 ${classes.alertaDeAtencao}`}>
              <Icone nome="alerta" tamanho={18} />
              <span className="flex-1">{textos.recuperacao.lembrete}</span>
              <Icone nome="seguir" tamanho={18} />
            </Link>
          )}
          <div key={familia.id} className="min-w-0">
            {["/", "/menu", "/novidades"].includes(pathname) && !folhaAberta && <Atualizacao />}
            {!veioPorAviso && !["/comecar","/novidades"].includes(pathname) && !folhaAberta && usuario.data && <Anuncio key={usuario.data.uid} uid={usuario.data.uid} aoFechar={()=>atualizarMarcador(true)} />}
            {pathname !== "/novidades" && pathname !== "/comecar" && pathname !== "/planejamento" && pathname !== "/" && pathname !== "/metas" && !pathname.startsWith("/cartoes") && <div className="mx-4 mt-4 empty:hidden md:mx-8"><DicaDaCaju /></div>}
            {state?.resumoInicial && <Link className={classes.botaoSecundario} to="/comecar">← Voltar ao resumo</Link>}
            <div key={pathname} className="transicao-caju"><Outlet /></div>
          </div>
        </div>
        {familiaEmTransicao && (
          <div
            role="status"
            aria-live="assertive"
            className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 overflow-hidden bg-fundo p-6 text-center animate-[transicao-de-familia_1300ms_cubic-bezier(0.65,0,0.35,1)_forwards]"
          >
            <span aria-hidden className="absolute h-[140vmax] w-[140vmax] rounded-full bg-destaque/10 blur-3xl animate-[brilho-da-familia_1300ms_ease-out_forwards]" />
            <span className="relative flex h-24 w-24 items-center justify-center">
              <span aria-hidden className="absolute inset-0 rounded-3xl border-2 border-destaque animate-[onda-da-familia_900ms_ease-out_200ms_both]" />
              <span aria-hidden className="absolute inset-0 rounded-3xl border-2 border-destaque animate-[onda-da-familia_900ms_ease-out_420ms_both]" />
              <span className="relative flex h-24 w-24 items-center justify-center rounded-3xl bg-destaque text-texto-sobre-destaque shadow-xl shadow-destaque/40 animate-[icone-da-familia_700ms_cubic-bezier(0.34,1.56,0.64,1)_both]">
                <Icone nome="familia" tamanho={44} />
              </span>
            </span>
            <span className="relative flex flex-col gap-1">
              <span className={`${classes.textoSuave} animate-[nome-da-familia_500ms_ease-out_250ms_both]`}>{textos.familia.entrandoEm}</span>
              <span className="text-3xl font-bold tracking-tight animate-[nome-da-familia_550ms_ease-out_380ms_both]">{familiaEmTransicao}</span>
            </span>
            <span aria-hidden className="relative h-1 w-40 overflow-hidden rounded-full bg-superficie-alta">
              <span className="block h-full w-full origin-left rounded-full bg-destaque animate-[barra-da-familia_1000ms_ease-in-out_150ms_both]" />
            </span>
          </div>
        )}
        {aviso && (
          <div
            role="status"
            className="fixed inset-x-0 bottom-[calc(9rem+env(safe-area-inset-bottom))] z-20 mx-auto flex w-[92%] max-w-xl items-center justify-between gap-3 rounded-2xl border border-borda bg-superficie-alta p-3 text-sm shadow-lg md:bottom-6 md:left-64"
          >
            {aviso.reacao && !privado && modoCaju === "sempre" && <ExpressaoDaCaju pequena tipo={aviso.reacao} />}
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{aviso.reacao && !privado && modoCaju==="sempre" && <Fala key={aviso.texto} tom={aviso.reacao==="selo" || aviso.reacao==="brilho"?"conquista":"feito"}/>}{aviso.comValor ? <ValorProtegido>{aviso.texto}</ValorProtegido> : aviso.texto}</span>
            {aviso.aoDesfazer && (
              <button type="button" disabled={desfazendo} onClick={desfazer} className={classes.linkDeAcao}>
                <Icone nome="estornar" tamanho={16} />
                {textos.geral.desfazer}
              </button>
            )}
          </div>
        )}
        <nav
          aria-label={textos.navegacao.principal}
          className="navegacao-caju fixed inset-x-0 bottom-0 z-10 border-t border-borda bg-fundo-profundo/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        >
          <div className="mx-auto flex max-w-xl">
            {ITENS_DA_NAVEGACAO.map((item) => (
              <ItemDaNavegacao key={item.para} {...item} rotulo={textos.navegacao[item.chaveDoRotulo]} formato="inferior" />
            ))}
          </div>
        </nav>
        {folhaAberta && (!rapido || rapido.familiaId===familia.id) && <FolhaDeLancar mes={rapido?.mes} rapido={!!rapido} modelo={rapido?.modelo} key={familia.id} renda={renda} aoFechar={() => {iniciar(undefined);definirRenda(undefined);setFolhaAberta(false)}} />}
      </div>
      </PasseioDaCaju>
    </ProvedorDaFamilia>
  );
}

function ItemDaNavegacao({
  para,
  icone,
  rotulo,
  exato,
  rotasQueAtivam,
  formato,
}: {
  para: string;
  icone: NomeDoIcone;
  rotulo: string;
  exato: boolean;
  rotasQueAtivam: readonly string[];
  formato: "inferior" | "lateral";
}) {
  const { pathname } = useLocation();
  const uid = useUsuarioAtual().data?.uid;
  const novo = para === "/menu" && uid && pathname !== "/novidades" && !marcador(uid,"lida");
  const ativoPorRota = rotasQueAtivam.includes(pathname) || (para === "/menu" && pathname.startsWith("/cartoes/"));
  if (formato === "lateral") {
    return (
      <NavLink
        to={para}
        end={exato}
        aria-current={ativoPorRota ? "page" : undefined}
        className={({ isActive }) =>
          `flex min-h-12 items-center gap-3 rounded-2xl px-4 font-extrabold ${isActive || ativoPorRota ? "bg-destaque-fundo text-destaque-claro" : "text-texto-suave hover:bg-superficie hover:text-texto"}`
        }
      >
        <Icone nome={icone} />
        {rotulo}{novo && <span className="text-destaque-claro" aria-label="Novidades disponíveis"> ●</span>}
      </NavLink>
    );
  }
  return (
    <NavLink
      to={para}
      end={exato}
      aria-current={ativoPorRota ? "page" : undefined}
      className={({ isActive }) => `flex flex-1 flex-col items-center gap-1 pb-2 pt-2 text-xs font-extrabold ${isActive || ativoPorRota ? "text-destaque-claro" : "text-texto-suave"}`}
    >
      {({ isActive }) => (
        <>
          <span className={`flex h-8 w-14 items-center justify-center rounded-full ${isActive || ativoPorRota ? "bg-destaque-fundo" : ""}`}>
            <Icone nome={icone} />
          </span>
          {rotulo}{novo && <span className="text-destaque-claro" aria-label="Novidades disponíveis"> ●</span>}
        </>
      )}
    </NavLink>
  );
}

function AtalhoFamilia({nome, celular=false}:{nome:string;celular?:boolean}) {
  return <Link to="/familia" title="Trocar ou configurar família" aria-label={"Trocar ou configurar família · "+nome}
    className={"flex min-w-0 items-center gap-1 text-sm font-semibold hover:underline "+(celular?"min-h-11 md:hidden":"min-h-11 text-destaque-claro")}>
    <span className="line-clamp-2 break-words">{nome}</span>
    <span className="shrink-0"><Icone nome="trocarFamilia" tamanho={16}/></span>
    {!celular && <span className="text-xs">Trocar</span>}
  </Link>;
}
