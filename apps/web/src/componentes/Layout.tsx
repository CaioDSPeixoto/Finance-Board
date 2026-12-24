import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet } from "react-router";
import { useVersaoDaFamilia, type Familia } from "../api/financeiro";
import { ProvedorDaFamilia, type Aviso } from "../contexto/familia";
import { FolhaDeLancar } from "./FolhaDeLancar";

const DURACAO_DO_AVISO_EM_MS = 5000;

export function Layout({ familia, escolherFamilia }: { familia: Familia; escolherFamilia: (familiaId: string) => void }) {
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
      setAviso({ texto: "Lançamento desfeito" });
    } catch {
      setAviso({ texto: "Não foi possível desfazer" });
    } finally {
      setDesfazendo(false);
    }
  }

  const classeDoLink = ({ isActive }: { isActive: boolean }) =>
    `flex flex-1 flex-col items-center py-3 text-xs ${isActive ? "text-sky-300" : "text-slate-400"}`;

  return (
    <ProvedorDaFamilia value={{ familia, mostrarAviso: setAviso, escolherFamilia }}>
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
        <div className="flex-1 pb-24">
          <Outlet />
        </div>

        {aviso && (
          <div role="status" className="fixed inset-x-0 bottom-24 z-20 mx-auto flex w-[92%] max-w-xl items-center justify-between gap-3 rounded-xl bg-slate-700 p-3 text-sm shadow-lg">
            <span>{aviso.texto}</span>
            {aviso.aoDesfazer && (
              <button type="button" disabled={desfazendo} onClick={desfazer} className="font-semibold text-sky-300 disabled:opacity-60">
                Desfazer
              </button>
            )}
          </div>
        )}

        <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-800 bg-slate-950/95 backdrop-blur">
          <div className="mx-auto flex max-w-xl items-center">
            <NavLink to="/" end className={classeDoLink}>
              Início
            </NavLink>
            <NavLink to="/contas" className={classeDoLink}>
              Contas
            </NavLink>
            {familia.papel !== "leitor" && (
            <button
              type="button"
              onClick={() => setFolhaAberta(true)}
              aria-label="Novo lançamento"
              className="-mt-6 mx-3 flex h-14 w-14 items-center justify-center rounded-full bg-sky-500 text-3xl font-bold text-slate-950 shadow-lg"
            >
              +
            </button>
            )}
            <NavLink to="/mais" className={classeDoLink}>
              Mais
            </NavLink>
          </div>
        </nav>

        {folhaAberta && <FolhaDeLancar aoFechar={() => setFolhaAberta(false)} />}
      </div>
    </ProvedorDaFamilia>
  );
}
