import { montarCores } from "./temas.ts";

export type Cores = {
  fundo: string;
  fundoProfundo: string;
  superficie: string;
  superficieAlta: string;
  borda: string;
  bordaDoCampo: string;
  texto: string;
  textoSuave: string;
  textoApagado: string;
  destaque: string;
  destaqueClaro: string;
  destaqueFundo: string;
  textoSobreDestaque: string;
  foco: string;
  sucesso: string;
  sucessoFundo: string;
  aviso: string;
  avisoFundo: string;
  perigo: string;
  perigoForte: string;
  perigoFundo: string;
  textoSobrePerigo: string;
  textoDoAlerta: string;
  sobreposicao: string;
};

export const CORES_PADRAO: Cores = montarCores({ tema: "escuro", corDeDestaque: "menta" });

export function aplicarCores({ cores }: { cores: Cores }): void {
  const raiz = document.documentElement;
  for (const [nome, valor] of Object.entries(cores)) {
    raiz.style.setProperty(`--cor-${nome.replace(/[A-Z]/g, (letra) => `-${letra.toLowerCase()}`)}`, valor);
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", cores.fundo);
}
