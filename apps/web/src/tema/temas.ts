import type { Preferencias } from "../api/usuario";
import type { Cores } from "./cores";

export type TemaDoApp = Preferencias["tema"];
export type CorDeDestaque = Preferencias["corDeDestaque"];
export type TamanhoDaFonte = Preferencias["tamanhoDaFonte"];

type CoresDoDestaque = Pick<Cores, "destaque" | "destaqueClaro" | "destaqueFundo" | "textoSobreDestaque" | "foco">;
type CoresDoFundo = Omit<Cores, keyof CoresDoDestaque>;

const BASE = {
  escuro: {
    fundo: "#0c211f",
    fundoProfundo: "#081a18",
    superficie: "#14312d",
    superficieAlta: "#20413a",
    borda: "#31534b",
    bordaDoCampo: "#607d82",
    texto: "#fff8ea",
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
    fundo: "#0b2223",
    fundoProfundo: "#071b1c",
    superficie: "#133232",
    superficieAlta: "#1c403e",
    borda: "#32534c",
    bordaDoCampo: "#6e9189",
    texto: "#fff8ea",
    textoSuave: "#c3d6ca",
    textoApagado: "#a3beb3",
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
    fundo: "#fff8ed",
    fundoProfundo: "#ffffff",
    superficie: "#ffffff",
    superficieAlta: "#faf2e4",
    borda: "#e8dcc9",
    bordaDoCampo: "#7b889c",
    texto: "#163531",
    textoSuave: "#445d54",
    textoApagado: "#566860",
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

const CORES_DOS_TEMAS: Record<TemaDoApp, CoresDoFundo> = {
  ...BASE,
  natal: {
    ...BASE.escuro, fundo: "#08251c", fundoProfundo: "#051b14", superficie: "#123a2a",
    superficieAlta: "#214d38", borda: "#385940", bordaDoCampo: "#91ab89",
    texto: "#fff6dc", textoSuave: "#dfd8b5", textoApagado: "#bfcbac",
  },
  verao: {
    ...BASE.claro, fundo: "#fff2ce", fundoProfundo: "#fff9e9", superficie: "#fffdf6",
    superficieAlta: "#d9f5f1", borda: "#c7d7c6", bordaDoCampo: "#517e83",
    texto: "#073c50", textoSuave: "#355c68", textoApagado: "#49686e",
  },
  aurora: {
    ...BASE.escuro, fundo: "#10122f", fundoProfundo: "#0a0c21", superficie: "#1c2144",
    superficieAlta: "#2c325b", borda: "#464e78", bordaDoCampo: "#9099c4",
    texto: "#f6f5ff", textoSuave: "#cbcdee", textoApagado: "#aab1d7",
  },
  fiorde: {
    ...BASE.escuro, fundo:"#203649", fundoProfundo:"#192d3e", superficie:"#294359",
    superficieAlta:"#34526a", borda:"#52728a", bordaDoCampo:"#98b8cb",
    texto:"#f5faff", textoSuave:"#d4e5ef", textoApagado:"#bdd5e3",
  },
  savana: {
    ...BASE.escuro, fundo:"#3b3028", fundoProfundo:"#30261f", superficie:"#493b30",
    superficieAlta:"#594939", borda:"#77614f", bordaDoCampo:"#bea58d",
    texto:"#fff9ed", textoSuave:"#f2e0cb", textoApagado:"#e0cbb4",
  },
  ameixa: {
    ...BASE.escuro, fundo:"#342c44", fundoProfundo:"#2a2338", superficie:"#443853",
    superficieAlta:"#554669", borda:"#75658a", bordaDoCampo:"#b9a6cd",
    texto:"#fff8ff", textoSuave:"#ede1f9", textoApagado:"#dccae9",
  },
  bosque: {
    ...BASE.escuro, fundo:"#243b35", fundoProfundo:"#1a302b", superficie:"#304941",
    superficieAlta:"#39564e", borda:"#58766c", bordaDoCampo:"#a1bfb2",
    texto:"#f3fff9", textoSuave:"#d7ece2", textoApagado:"#c2dbd0",
  },
  lavanda: {
    ...BASE.claro, fundo: "#f3edff", fundoProfundo: "#faf7ff", superficie: "#ffffff",
    superficieAlta: "#ece4fa", borda: "#d5c8ed", bordaDoCampo: "#84719e",
    texto: "#35234e", textoSuave: "#58456e", textoApagado: "#68577e",
  },
};

export function modoDoTema(tema: TemaDoApp) {
  return tema === "claro" || tema === "verao" || tema === "lavanda" ? "claro" : "escuro";
}

const CORES_DOS_DESTAQUES: Record<CorDeDestaque, { escuro: CoresDoDestaque; claro: CoresDoDestaque }> = {
  menta: {
    escuro: { destaque: "#42e3ba", destaqueClaro: "#79f2d5", destaqueFundo: "#103e39", textoSobreDestaque: "#052521", foco: "#79f2d5" },
    claro: { destaque: "#006e59", destaqueClaro: "#005f4c", destaqueFundo: "#d8f8ee", textoSobreDestaque: "#ffffff", foco: "#006e59" },
  },
  azul: {
    escuro: { destaque: "#ffac51", destaqueClaro: "#ffc47e", destaqueFundo: "#48301e", textoSobreDestaque: "#321a0a", foco: "#ffc47e" },
    claro: { destaque: "#9e4609", destaqueClaro: "#823600", destaqueFundo: "#ffead0", textoSobreDestaque: "#ffffff", foco: "#9e4609" },
  },
  verde: {
    escuro: { destaque: "#13803f", destaqueClaro: "#7ee0a6", destaqueFundo: "#10301f", textoSobreDestaque: "#ffffff", foco: "#7ee0a6" },
    claro: { destaque: "#15803d", destaqueClaro: "#166534", destaqueFundo: "#dcfce7", textoSobreDestaque: "#ffffff", foco: "#15803d" },
  },
  roxo: {
    escuro: { destaque: "#7c3aed", destaqueClaro: "#c4b5fd", destaqueFundo: "#2a1a4f", textoSobreDestaque: "#ffffff", foco: "#c4b5fd" },
    claro: { destaque: "#6d28d9", destaqueClaro: "#5b21b6", destaqueFundo: "#ede9fe", textoSobreDestaque: "#ffffff", foco: "#6d28d9" },
  },
  // Chaves já gravadas nas preferências mantêm compatibilidade com as contas antigas.
  laranja: {
    escuro: { destaque: "#ffda53", destaqueClaro: "#ffe48b", destaqueFundo: "#423512", textoSobreDestaque: "#282006", foco: "#ffe48b" },
    claro: { destaque: "#785700", destaqueClaro: "#634700", destaqueFundo: "#fff2ba", textoSobreDestaque: "#ffffff", foco: "#785700" },
  },
  rosa: {
    escuro: { destaque: "#e1a1ff", destaqueClaro: "#edc8ff", destaqueFundo: "#392146", textoSobreDestaque: "#281332", foco: "#edc8ff" },
    claro: { destaque: "#9126aa", destaqueClaro: "#72128a", destaqueFundo: "#f9e5ff", textoSobreDestaque: "#ffffff", foco: "#9126aa" },
  },
  oceano: {
    escuro: { destaque: "#58caff", destaqueClaro: "#a2e4ff", destaqueFundo: "#123751", textoSobreDestaque: "#062a3f", foco: "#a2e4ff" },
    claro: { destaque: "#00649b", destaqueClaro: "#004f80", destaqueFundo: "#d8f1ff", textoSobreDestaque: "#ffffff", foco: "#00649b" },
  },
  lima: {
    escuro: { destaque: "#c1ed65", destaqueClaro: "#dcffa2", destaqueFundo: "#283915", textoSobreDestaque: "#20320a", foco: "#dcffa2" },
    claro: { destaque: "#506c05", destaqueClaro: "#3b5500", destaqueFundo: "#eaf8c8", textoSobreDestaque: "#ffffff", foco: "#506c05" },
  },
};

const FOCO_DO_ALTO_CONTRASTE = "#ffff00";

const TAMANHO_DA_FONTE_EM_PX: Record<TamanhoDaFonte, number> = { pequena: 14, normal: 16, grande: 18, muitoGrande: 20 };

export const TEMAS = Object.keys(CORES_DOS_TEMAS) as readonly TemaDoApp[];
export const DESTAQUES = Object.keys(CORES_DOS_DESTAQUES) as readonly CorDeDestaque[];
export const TAMANHOS_DA_FONTE = Object.keys(TAMANHO_DA_FONTE_EM_PX) as readonly TamanhoDaFonte[];

export function montarCores({ tema, corDeDestaque }: { tema: TemaDoApp; corDeDestaque: CorDeDestaque }): Cores {
  const destaque = (CORES_DOS_DESTAQUES[corDeDestaque] ?? CORES_DOS_DESTAQUES.menta)[modoDoTema(tema)];
  return { ...CORES_DOS_TEMAS[tema], ...destaque, ...(tema === "altoContraste" ? { foco: FOCO_DO_ALTO_CONTRASTE } : {}) };
}

export function obterAmostraDoTema({ tema }: { tema: TemaDoApp }): { fundo: string; superficie: string; texto: string } {
  const cores = CORES_DOS_TEMAS[tema];
  return { fundo: cores.fundo, superficie: cores.superficie, texto: cores.texto };
}

export function obterAmostraDoDestaque({ corDeDestaque, tema }: { corDeDestaque: CorDeDestaque; tema: TemaDoApp }): string {
  return CORES_DOS_DESTAQUES[corDeDestaque][modoDoTema(tema)].destaque;
}

export function aplicarTamanhoDaFonte({ tamanhoDaFonte }: { tamanhoDaFonte: TamanhoDaFonte }): void {
  document.documentElement.style.fontSize = `${TAMANHO_DA_FONTE_EM_PX[tamanhoDaFonte]}px`;
}

export function aplicarReducaoDeAnimacoes({ reduzir }: { reduzir: boolean }): void {
  document.documentElement.classList.toggle("reduzir-animacoes", reduzir);
}
