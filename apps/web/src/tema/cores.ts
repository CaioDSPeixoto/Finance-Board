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
  sobreposicao: string;
};

export const CORES_PADRAO: Cores = {
  fundo: "#0b1220",
  fundoProfundo: "#070c16",
  superficie: "#131d2f",
  superficieAlta: "#1d2a40",
  borda: "#26354f",
  bordaDoCampo: "#5a6d8c",
  texto: "#eef2f8",
  textoSuave: "#a3b1c6",
  textoApagado: "#8d9bb2",
  destaque: "#2f6fe4",
  destaqueClaro: "#9cc0ff",
  destaqueFundo: "#16284a",
  textoSobreDestaque: "#ffffff",
  foco: "#9cc0ff",
  sucesso: "#4ade9a",
  sucessoFundo: "#0f2e24",
  aviso: "#fbbf47",
  avisoFundo: "#33270d",
  perigo: "#ff8a8a",
  perigoForte: "#c42634",
  perigoFundo: "#3b1218",
  textoSobrePerigo: "#ffe4e6",
  sobreposicao: "rgb(3 6 12 / 0.72)",
};

export function aplicarCores({ cores }: { cores: Cores }): void {
  const raiz = document.documentElement;
  for (const [nome, valor] of Object.entries(cores)) {
    raiz.style.setProperty(`--cor-${nome.replace(/[A-Z]/g, (letra) => `-${letra.toLowerCase()}`)}`, valor);
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", cores.fundo);
}
