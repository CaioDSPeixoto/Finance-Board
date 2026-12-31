import { createContext, useContext } from "react";
import type { Familia, Lancamento } from "../api/financeiro";

export type Aviso = { reacao?: "brilho" | "recibo" | "selo" | "muda"; texto: string; comValor?: boolean; aoDesfazer?: () => Promise<void> };

type ContextoDaFamilia = {
  familia: Familia;
  abrirRapido: (modelo?: Lancamento, mes?:string) => void;
  abrirLancamento: (renda?:"13º salário"|"PPR") => void;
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
