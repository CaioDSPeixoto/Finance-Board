import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { useVersaoDaFamilia, type Familia } from "../api/financeiro";
import { useUsuarioAtual } from "../api/usuario";
import { ProvedorDaFamilia, type Aviso } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { FolhaDeLancar } from "./FolhaDeLancar";
import { Icone, type NomeDoIcone } from "./Icone";
import { SinoDeNotificacoes } from "./Notificacoes";
import { ValorProtegido } from "./ValorProtegido";

const DURACAO_DO_AVISO_EM_MS = 5000;
const DURACAO_DA_TRANSICAO_DE_FAMILIA_EM_MS = 1300;
const ROTAS_DO_MENU = ["/menu", "/contas", "/fixos", "/metas", "/familia", "/familia/configurar", "/configuracoes", "/convidar", "/usuarios"] as const;
const ITENS_DA_NAVEGACAO = [
  { para: "/", icone: "inicio", chaveDoRotulo: "inicio", exato: true, rotasQueAtivam: [] },
  { para: "/lancamentos", icone: "lancamentos", chaveDoRotulo: "lancamentos", exato: false, rotasQueAtivam: [] },
  { para: "/cartoes", icone: "cartoes", chaveDoRotulo: "cartoes", exato: false, rotasQueAtivam: [] },
  { para: "/menu", icone: "menu", chaveDoRotulo: "menu", exato: false, rotasQueAtivam: ROTAS_DO_MENU },
] as const satisfies readonly { para: string; icone: NomeDoIcone; chaveDoRotulo: "inicio" | "lancamentos" | "cartoes" | "menu"; exato: boolean; rotasQueAtivam: readonly string[] }[];

export function Layout({ familia, escolherFamilia }: { familia: Familia; escolherFamilia: (familiaId: string) => void }) {
  const textos = useTextos();
  const clienteDeConsultas = useQueryClient();
  const versao = useVersaoDaFamilia({ familiaId: familia.id });
  const usuario = useUsuarioAtual();
  const versaoAnterior = useRef<number | undefined>(undefined);
  const [folhaAberta, setFolhaAberta] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [desfazendo, setDesfazendo] = useState(false);
  const [familiaEmTransicao, setFamiliaEmTransicao] = useState<string | null>(null);
  const familiaAnterior = useRef(familia.id);

  useEffect(() => {
    if (familiaAnterior.current === familia.id) return;
    familiaAnterior.current = familia.id;
    window.scrollTo({ top: 0 });
    if (document.documentElement.classList.contains("reduzir-animacoes") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setFamiliaEmTransicao(familia.nome);
    const temporizador = window.setTimeout(() => setFamiliaEmTransicao(null), DURACAO_DA_TRANSICAO_DE_FAMILIA_EM_MS);
    return () => window.clearTimeout(temporizador);
  }, [familia.id, familia.nome]);

  useEffect(() => {
    if (versao.data === undefined) return;
    if (versaoAnterior.current !== undefined && versaoAnterior.current !== versao.data) {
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
    <ProvedorDaFamilia value={{ familia, mostrarAviso: setAviso, escolherFamilia }}>
      <div className="min-h-dvh md:flex">
        <aside className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:gap-6 md:border-r md:border-borda md:bg-fundo-profundo md:p-4">
          <div className="flex items-center gap-3 px-2 pt-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-destaque text-texto-sobre-destaque">
              <Icone nome="carteira" />
            </span>
            <span className="min-w-0">
              <span className="block font-bold">{textos.geral.nomeDoApp}</span>
              <span className={`block truncate ${classes.textoPequenoSuave}`}>{familia.nome}</span>
            </span>
          </div>
          {familia.papel !== "leitor" && (
            <button type="button" onClick={() => setFolhaAberta(true)} className={`${classes.botaoPrimario} h-12`}>
              <Icone nome="mais" />
              {textos.navegacao.novoLancamento}
            </button>
          )}
          <nav aria-label={textos.navegacao.principal} className="flex flex-col gap-1">
            {ITENS_DA_NAVEGACAO.map((item) => (
              <ItemDaNavegacao key={item.para} {...item} rotulo={textos.navegacao[item.chaveDoRotulo]} formato="lateral" />
            ))}
          </nav>
        </aside>
        <div className="mx-auto w-full max-w-xl flex-1 pb-[calc(9.5rem+env(safe-area-inset-bottom))] md:max-w-3xl md:pb-12">
          <div className="sticky top-0 z-10 flex h-14 items-center justify-between gap-3 border-b border-borda bg-fundo/90 px-4 backdrop-blur md:px-8">
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-destaque text-texto-sobre-destaque md:hidden">
                <Icone nome="carteira" tamanho={18} />
              </span>
              <span className="truncate text-sm font-semibold">{familia.nome}</span>
            </span>
            <SinoDeNotificacoes />
          </div>
          {usuario.data && usuario.data.responsavelDaRecuperacao === null && (
            <Link to="/configuracoes" className={`mx-4 mt-3 flex items-center gap-2 md:mx-8 ${classes.alertaDeAtencao}`}>
              <Icone nome="alerta" tamanho={18} />
              <span className="flex-1">{textos.recuperacao.lembrete}</span>
              <Icone nome="seguir" tamanho={18} />
            </Link>
          )}
          <div key={familia.id} className="animate-[entrada-da-tela_450ms_ease-out]">
            <Outlet />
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
            <span>{aviso.comValor ? <ValorProtegido>{aviso.texto}</ValorProtegido> : aviso.texto}</span>
            {aviso.aoDesfazer && (
              <button type="button" disabled={desfazendo} onClick={desfazer} className={classes.linkDeAcao}>
                <Icone nome="estornar" tamanho={16} />
                {textos.geral.desfazer}
              </button>
            )}
          </div>
        )}
        {familia.papel !== "leitor" && (
          <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-xl justify-end px-4 md:hidden">
            <button
              type="button"
              onClick={() => setFolhaAberta(true)}
              className="pointer-events-auto flex h-14 items-center gap-2 rounded-full bg-destaque pl-4 pr-5 text-base font-semibold text-texto-sobre-destaque shadow-lg shadow-fundo-profundo/60"
            >
              <Icone nome="mais" tamanho={24} />
              {textos.navegacao.lancar}
            </button>
          </div>
        )}
        <nav
          aria-label={textos.navegacao.principal}
          className="fixed inset-x-0 bottom-0 z-10 border-t border-borda bg-fundo-profundo/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        >
          <div className="mx-auto flex max-w-xl">
            {ITENS_DA_NAVEGACAO.map((item) => (
              <ItemDaNavegacao key={item.para} {...item} rotulo={textos.navegacao[item.chaveDoRotulo]} formato="inferior" />
            ))}
          </div>
        </nav>
        {folhaAberta && <FolhaDeLancar aoFechar={() => setFolhaAberta(false)} />}
      </div>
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
  const ativoPorRota = rotasQueAtivam.includes(pathname);
  if (formato === "lateral") {
    return (
      <NavLink
        to={para}
        end={exato}
        aria-current={ativoPorRota ? "page" : undefined}
        className={({ isActive }) =>
          `flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium ${isActive || ativoPorRota ? "bg-destaque-fundo text-destaque-claro" : "text-texto-suave hover:bg-superficie hover:text-texto"}`
        }
      >
        <Icone nome={icone} />
        {rotulo}
      </NavLink>
    );
  }
  return (
    <NavLink
      to={para}
      end={exato}
      aria-current={ativoPorRota ? "page" : undefined}
      className={({ isActive }) => `flex flex-1 flex-col items-center gap-1 pb-2 pt-2 text-xs font-medium ${isActive || ativoPorRota ? "text-destaque-claro" : "text-texto-suave"}`}
    >
      {({ isActive }) => (
        <>
          <span className={`flex h-8 w-14 items-center justify-center rounded-full ${isActive || ativoPorRota ? "bg-destaque-fundo" : ""}`}>
            <Icone nome={icone} />
          </span>
          {rotulo}
        </>
      )}
    </NavLink>
  );
}
