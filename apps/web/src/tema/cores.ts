export type Cores = {
  fundo: string;
  fundoProfundo: string;
  superficie: string;
  superficieAlta: string;
  borda: string;
  texto: string;
  textoSuave: string;
  textoApagado: string;
  destaque: string;
  destaqueClaro: string;
  textoSobreDestaque: string;
  sucesso: string;
  aviso: string;
  perigo: string;
  perigoForte: string;
  perigoFundo: string;
  textoSobrePerigo: string;
  sobreposicao: string;
};

export const CORES_PADRAO: Cores = {
  fundo: "#0f172a",
  fundoProfundo: "#020617",
  superficie: "#1e293b",
  superficieAlta: "#334155",
  borda: "#334155",
  texto: "#e2e8f0",
  textoSuave: "#94a3b8",
  textoApagado: "#64748b",
  destaque: "#0ea5e9",
  destaqueClaro: "#7dd3fc",
  textoSobreDestaque: "#020617",
  sucesso: "#6ee7b7",
  aviso: "#fcd34d",
  perigo: "#fca5a5",
  perigoForte: "#dc2626",
  perigoFundo: "#450a0a",
  textoSobrePerigo: "#fee2e2",
  sobreposicao: "rgb(0 0 0 / 0.6)",
};

export function aplicarCores({ cores }: { cores: Cores }): void {
  const raiz = document.documentElement;
  for (const [nome, valor] of Object.entries(cores)) {
    raiz.style.setProperty(`--cor-${nome.replace(/[A-Z]/g, (letra) => `-${letra.toLowerCase()}`)}`, valor);
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", cores.fundo);
}
