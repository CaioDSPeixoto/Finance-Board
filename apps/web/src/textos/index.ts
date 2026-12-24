import { ptBR } from "./pt-BR";

export type Textos = typeof ptBR;

const TEXTOS_POR_IDIOMA = { "pt-BR": ptBR } satisfies Record<string, Textos>;
const IDIOMA_ATUAL: keyof typeof TEXTOS_POR_IDIOMA = "pt-BR";

export function obterTextos(): Textos {
  return TEXTOS_POR_IDIOMA[IDIOMA_ATUAL];
}

export function useTextos(): Textos {
  return obterTextos();
}

export function obterMensagemDeErro({ codigo, mensagemDoServidor }: { codigo: string; mensagemDoServidor: string | undefined }): string {
  const erros = obterTextos().erros;
  return erros[codigo] ?? mensagemDoServidor ?? erros.erro_desconhecido ?? "";
}
