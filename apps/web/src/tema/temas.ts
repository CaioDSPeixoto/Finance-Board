import type { Preferencias } from "../api/usuario";
import type { Cores } from "./cores";

export type TemaDoApp = Preferencias["tema"];
export type CorDeDestaque = Preferencias["corDeDestaque"];
export type TamanhoDaFonte = Preferencias["tamanhoDaFonte"];

type CoresDoDestaque = Pick<Cores, "destaque" | "destaqueClaro" | "destaqueFundo" | "textoSobreDestaque" | "foco">;
type CoresDoFundo = Omit<Cores, keyof CoresDoDestaque>;

const CORES_DOS_TEMAS: Record<TemaDoApp, CoresDoFundo> = {
  escuro: {
    fundo: "#091a20",
    fundoProfundo: "#061419",
    superficie: "#10262d",
    superficieAlta: "#1a343b",
    borda: "#2a454b",
    bordaDoCampo: "#607d82",
    texto: "#f1faf8",
    textoSuave: "#abc3c5",
    textoApagado: "#8d9bb2",
    sucesso: "#4ade9a",
    sucessoFundo: "#0f2e24",
    aviso: "#fbbf47",
    avisoFundo: "#33270d",
    perigo: "#ff8a8a",
    perigoForte: "#c42634",
    perigoFundo: "#3b1218",
    textoSobrePerigo: "#ffffff",
    textoDoAlerta: "#ffe4e6",
    sobreposicao: "rgb(3 6 12 / 0.72)",
  },
  escuroAzulado: {
    fundo: "#0a1628",
    fundoProfundo: "#06101e",
    superficie: "#11223a",
    superficieAlta: "#1a3050",
    borda: "#234065",
    bordaDoCampo: "#5f80aa",
    texto: "#eef4fb",
    textoSuave: "#a9bdd6",
    textoApagado: "#93a8c4",
    sucesso: "#4ade9a",
    sucessoFundo: "#0d2e2a",
    aviso: "#fbbf47",
    avisoFundo: "#30280f",
    perigo: "#ff8a8a",
    perigoForte: "#c42634",
    perigoFundo: "#3a1420",
    textoSobrePerigo: "#ffffff",
    textoDoAlerta: "#ffe4e6",
    sobreposicao: "rgb(2 8 20 / 0.72)",
  },
  claro: {
    fundo: "#f3f5f9",
    fundoProfundo: "#ffffff",
    superficie: "#ffffff",
    superficieAlta: "#edf0f5",
    borda: "#d8dee8",
    bordaDoCampo: "#7b889c",
    texto: "#0f172a",
    textoSuave: "#475467",
    textoApagado: "#5f6b7d",
    sucesso: "#15803d",
    sucessoFundo: "#dcfce7",
    aviso: "#a15c07",
    avisoFundo: "#fef3c7",
    perigo: "#b91c1c",
    perigoForte: "#b91c1c",
    perigoFundo: "#fee2e2",
    textoSobrePerigo: "#ffffff",
    textoDoAlerta: "#7f1d1d",
    sobreposicao: "rgb(15 23 42 / 0.45)",
  },
  altoContraste: {
    fundo: "#000000",
    fundoProfundo: "#000000",
    superficie: "#0d0d0d",
    superficieAlta: "#1c1c1c",
    borda: "#8c8c8c",
    bordaDoCampo: "#ffffff",
    texto: "#ffffff",
    textoSuave: "#e6e6e6",
    textoApagado: "#cccccc",
    sucesso: "#5dffa0",
    sucessoFundo: "#002b14",
    aviso: "#ffd54a",
    avisoFundo: "#332600",
    perigo: "#ff9b9b",
    perigoForte: "#c8001a",
    perigoFundo: "#3d0008",
    textoSobrePerigo: "#ffffff",
    textoDoAlerta: "#ffffff",
    sobreposicao: "rgb(0 0 0 / 0.85)",
  },
};

const CORES_DOS_DESTAQUES: Record<CorDeDestaque, { escuro: CoresDoDestaque; claro: CoresDoDestaque }> = {
  menta: {
    escuro: { destaque: "#42e3ba", destaqueClaro: "#79f2d5", destaqueFundo: "#103e39", textoSobreDestaque: "#052521", foco: "#79f2d5" },
    claro: { destaque: "#006e59", destaqueClaro: "#005f4c", destaqueFundo: "#d8f8ee", textoSobreDestaque: "#ffffff", foco: "#006e59" },
  },
  azul: {
    escuro: { destaque: "#2f6fe4", destaqueClaro: "#9cc0ff", destaqueFundo: "#16284a", textoSobreDestaque: "#ffffff", foco: "#9cc0ff" },
    claro: { destaque: "#1d5fd1", destaqueClaro: "#1a4fae", destaqueFundo: "#e3edff", textoSobreDestaque: "#ffffff", foco: "#1d5fd1" },
  },
  verde: {
    escuro: { destaque: "#13803f", destaqueClaro: "#7ee0a6", destaqueFundo: "#10301f", textoSobreDestaque: "#ffffff", foco: "#7ee0a6" },
    claro: { destaque: "#15803d", destaqueClaro: "#166534", destaqueFundo: "#dcfce7", textoSobreDestaque: "#ffffff", foco: "#15803d" },
  },
  roxo: {
    escuro: { destaque: "#7c3aed", destaqueClaro: "#c4b5fd", destaqueFundo: "#2a1a4f", textoSobreDestaque: "#ffffff", foco: "#c4b5fd" },
    claro: { destaque: "#6d28d9", destaqueClaro: "#5b21b6", destaqueFundo: "#ede9fe", textoSobreDestaque: "#ffffff", foco: "#6d28d9" },
  },
  laranja: {
    escuro: { destaque: "#c2410c", destaqueClaro: "#fdba74", destaqueFundo: "#3a1f0d", textoSobreDestaque: "#ffffff", foco: "#fdba74" },
    claro: { destaque: "#c2410c", destaqueClaro: "#9a3412", destaqueFundo: "#ffedd5", textoSobreDestaque: "#ffffff", foco: "#c2410c" },
  },
  rosa: {
    escuro: { destaque: "#be185d", destaqueClaro: "#f9a8d4", destaqueFundo: "#3d1028", textoSobreDestaque: "#ffffff", foco: "#f9a8d4" },
    claro: { destaque: "#be185d", destaqueClaro: "#9d174d", destaqueFundo: "#fce7f3", textoSobreDestaque: "#ffffff", foco: "#be185d" },
  },
};

const FOCO_DO_ALTO_CONTRASTE = "#ffff00";

const TAMANHO_DA_FONTE_EM_PX: Record<TamanhoDaFonte, number> = { pequena: 14, normal: 16, grande: 18, muitoGrande: 20 };

export const TEMAS = Object.keys(CORES_DOS_TEMAS) as readonly TemaDoApp[];
export const DESTAQUES = Object.keys(CORES_DOS_DESTAQUES) as readonly CorDeDestaque[];
export const TAMANHOS_DA_FONTE = Object.keys(TAMANHO_DA_FONTE_EM_PX) as readonly TamanhoDaFonte[];

export function montarCores({ tema, corDeDestaque }: { tema: TemaDoApp; corDeDestaque: CorDeDestaque }): Cores {
  const destaque = (CORES_DOS_DESTAQUES[corDeDestaque] ?? CORES_DOS_DESTAQUES.menta)[tema === "claro" ? "claro" : "escuro"];
  return { ...CORES_DOS_TEMAS[tema], ...destaque, ...(tema === "altoContraste" ? { foco: FOCO_DO_ALTO_CONTRASTE } : {}) };
}

export function obterAmostraDoTema({ tema }: { tema: TemaDoApp }): { fundo: string; superficie: string; texto: string } {
  const cores = CORES_DOS_TEMAS[tema];
  return { fundo: cores.fundo, superficie: cores.superficie, texto: cores.texto };
}

export function obterAmostraDoDestaque({ corDeDestaque, tema }: { corDeDestaque: CorDeDestaque; tema: TemaDoApp }): string {
  return CORES_DOS_DESTAQUES[corDeDestaque][tema === "claro" ? "claro" : "escuro"].destaque;
}

export function aplicarTamanhoDaFonte({ tamanhoDaFonte }: { tamanhoDaFonte: TamanhoDaFonte }): void {
  document.documentElement.style.fontSize = `${TAMANHO_DA_FONTE_EM_PX[tamanhoDaFonte]}px`;
}

export function aplicarReducaoDeAnimacoes({ reduzir }: { reduzir: boolean }): void {
  document.documentElement.classList.toggle("reduzir-animacoes", reduzir);
}
