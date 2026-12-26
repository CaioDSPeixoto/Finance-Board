import type { Preferencias } from "../api/usuario";
import { aplicarCores, CORES_PADRAO } from "./cores";
import { aplicarReducaoDeAnimacoes, aplicarTamanhoDaFonte, modoDoTema, montarCores } from "./temas";

export function aplicarPreferencias({ preferencias }: { preferencias: Preferencias }): void {
  aplicarCores({ cores: montarCores({ tema: preferencias.tema, corDeDestaque: preferencias.corDeDestaque }) });
  aplicarTamanhoDaFonte({ tamanhoDaFonte: preferencias.tamanhoDaFonte });
  aplicarReducaoDeAnimacoes({ reduzir: preferencias.reduzirAnimacoes });
  document.documentElement.dataset.tema = preferencias.tema;
  document.documentElement.style.colorScheme = modoDoTema(preferencias.tema) === "claro" ? "light" : "dark";
}

export function restaurarPreferenciasPadrao(): void {
  delete document.documentElement.dataset.tema;
  aplicarCores({ cores: CORES_PADRAO });
  document.documentElement.style.fontSize = "";
  document.documentElement.style.colorScheme = "";
  aplicarReducaoDeAnimacoes({ reduzir: false });
}
