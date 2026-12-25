import type { Preferencias } from "../api/usuario";
import { aplicarCores, CORES_PADRAO } from "./cores";
import { aplicarReducaoDeAnimacoes, aplicarTamanhoDaFonte, montarCores } from "./temas";

export function aplicarPreferencias({ preferencias }: { preferencias: Preferencias }): void {
  aplicarCores({ cores: montarCores({ tema: preferencias.tema, corDeDestaque: preferencias.corDeDestaque }) });
  aplicarTamanhoDaFonte({ tamanhoDaFonte: preferencias.tamanhoDaFonte });
  aplicarReducaoDeAnimacoes({ reduzir: preferencias.reduzirAnimacoes });
  document.documentElement.style.colorScheme = preferencias.tema === "claro" ? "light" : "dark";
}

export function restaurarPreferenciasPadrao(): void {
  aplicarCores({ cores: CORES_PADRAO });
  document.documentElement.style.fontSize = "";
  document.documentElement.style.colorScheme = "";
  aplicarReducaoDeAnimacoes({ reduzir: false });
}
