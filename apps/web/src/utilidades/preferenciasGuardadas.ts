import type { Preferencias } from "../api/usuario";
import { DESTAQUES, TAMANHOS_DA_FONTE, TEMAS } from "../tema/temas";

const CHAVE_DAS_PREFERENCIAS = "preferencias";

export function lerPreferenciasGuardadas(): Preferencias | null {
  try {
    const guardadas = localStorage.getItem(CHAVE_DAS_PREFERENCIAS);
    if (!guardadas) return null;
    const lidas = JSON.parse(guardadas) as Partial<Preferencias>;
    return ehPreferenciaValida(lidas) ? lidas : null;
  } catch {
    return null;
  }
}

export function guardarPreferencias({ preferencias }: { preferencias: Preferencias }): void {
  localStorage.setItem(CHAVE_DAS_PREFERENCIAS, JSON.stringify(preferencias));
}

export function apagarPreferenciasGuardadas(): void {
  localStorage.removeItem(CHAVE_DAS_PREFERENCIAS);
}

function ehPreferenciaValida(lidas: Partial<Preferencias>): lidas is Preferencias {
  return (
    TEMAS.includes(lidas.tema as Preferencias["tema"]) &&
    DESTAQUES.includes(lidas.corDeDestaque as Preferencias["corDeDestaque"]) &&
    TAMANHOS_DA_FONTE.includes(lidas.tamanhoDaFonte as Preferencias["tamanhoDaFonte"]) &&
    typeof lidas.ocultarValores === "boolean" &&
    typeof lidas.reduzirAnimacoes === "boolean"
  );
}
