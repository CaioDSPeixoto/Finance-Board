import { createContext, useContext } from "react";
import type { Familia } from "../api/financeiro";

export type Aviso = { reacao?: "recibo" | "selo" | "muda"; texto: string; comValor?: boolean; aoDesfazer?: () => Promise<void> };

type ContextoDaFamilia = {
  familia: Familia;
  abrirLancamento: () => void;
  mostrarAviso: (aviso: Aviso) => void;
  escolherFamilia: (familiaId: string, destino?: "/comecar") => void;
};

const Contexto = createContext<ContextoDaFamilia | null>(null);

export const ProvedorDaFamilia = Contexto.Provider;

export function useFamiliaAtual(): ContextoDaFamilia {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useFamiliaAtual precisa estar dentro de ProvedorDaFamilia");
  return valor;
}
