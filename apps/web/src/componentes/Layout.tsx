import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { useVersaoDaFamilia, type Familia } from "../api/financeiro";
import { ProvedorDaFamilia, type Aviso } from "../contexto/familia";
import { useTextos } from "../textos";
import { FolhaDeLancar } from "./FolhaDeLancar";
import { Icone, type NomeDoIcone } from "./Icone";

const DURACAO_DO_AVISO_EM_MS = 5000;
const ROTAS_DO_MENU = ["/menu", "/contas", "/fixos", "/familia", "/familia/configurar"];

export function Layout({ familia, escolherFamilia }: { familia: Familia; escolherFamilia: (familiaId: string) => void }) {
  const textos = useTextos();
  const clienteDeConsultas = useQueryClient();
  const versao = useVersaoDaFamilia({ familiaId: familia.id });
  const versaoAnterior = useRef<number | undefined>(undefined);
  const [folhaAberta, setFolhaAberta] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [desfazendo, setDesfazendo] = useState(false);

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
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
        <div className="flex-1 pb-[calc(9.5rem+env(safe-area-inset-bottom))]">
          <Outlet />
        </div>
        {aviso && (
          <div
            role="status"
            className="fixed inset-x-0 bottom-[calc(9rem+env(safe-area-inset-bottom))] z-20 mx-auto flex w-[92%] max-w-xl items-center justify-between gap-3 rounded-2xl bg-superficie-alta p-3 text-sm shadow-lg"
          >
            <span>{aviso.texto}</span>
            {aviso.aoDesfazer && (
              <button type="button" disabled={desfazendo} onClick={desfazer} className="px-2 font-semibold text-destaque-claro disabled:opacity-60">
                {textos.geral.desfazer}
              </button>
            )}
          </div>
        )}
        {familia.papel !== "leitor" && (
          <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-xl justify-end px-4">
            <button
              type="button"
              onClick={() => setFolhaAberta(true)}
              aria-label={textos.navegacao.novoLancamento}
              className="pointer-events-auto flex h-14 items-center gap-2 rounded-full bg-destaque pl-4 pr-5 text-base font-semibold text-texto-sobre-destaque shadow-lg shadow-fundo-profundo/60"
            >
              <Icone nome="mais" tamanho={24} />
              {textos.navegacao.lancar}
            </button>
          </div>
        )}
        <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-borda bg-fundo-profundo/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <div className="mx-auto flex max-w-xl">
            <ItemDaNavegacao para="/" icone="inicio" rotulo={textos.navegacao.inicio} exato />
            <ItemDaNavegacao para="/lancamentos" icone="lancamentos" rotulo={textos.navegacao.lancamentos} />
            <ItemDaNavegacao para="/cartoes" icone="cartoes" rotulo={textos.navegacao.cartoes} />
            <ItemDaNavegacao para="/menu" icone="menu" rotulo={textos.navegacao.menu} rotasQueAtivam={ROTAS_DO_MENU} />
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
  exato = false,
  rotasQueAtivam = [],
}: {
  para: string;
  icone: NomeDoIcone;
  rotulo: string;
  exato?: boolean;
  rotasQueAtivam?: string[];
}) {
  const { pathname } = useLocation();
  const ativoPorRota = rotasQueAtivam.includes(pathname);
  return (
    <NavLink
      to={para}
      end={exato}
      className={({ isActive }) => `flex flex-1 flex-col items-center gap-1 pb-2 pt-2 text-xs font-medium ${isActive || ativoPorRota ? "text-destaque-claro" : "text-texto-suave"}`}
    >
      {({ isActive }) => (
        <>
          <span className={`flex h-8 w-14 items-center justify-center rounded-full ${isActive || ativoPorRota ? "bg-superficie" : ""}`}>
            <Icone nome={icone} />
          </span>
          {rotulo}
        </>
      )}
    </NavLink>
  );
}
