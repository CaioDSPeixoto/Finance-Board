import type { Cartao } from "../api/financeiro";

export type Emissor = Cartao["emissor"];
export type Bandeira = Cartao["bandeira"];

export type VisualDoEmissor = { corInicio: string; corFim: string; corDoTexto: string };

/** Cores das marcas: ficam fixas e não mudam com a cor que o cliente escolher para o app. */
export const VISUAL_DOS_EMISSORES: Record<Emissor, VisualDoEmissor | null> = {
  nubank: { corInicio: "#8a19d6", corFim: "#4b0a7d", corDoTexto: "#ffffff" },
  inter: { corInicio: "#e85d04", corFim: "#a33a00", corDoTexto: "#ffffff" },
  santander: { corInicio: "#e3000f", corFim: "#8f0008", corDoTexto: "#ffffff" },
  itau: { corInicio: "#d85f00", corFim: "#00387a", corDoTexto: "#ffffff" },
  caixa: { corInicio: "#0064b3", corFim: "#003466", corDoTexto: "#ffffff" },
  mercadoPago: { corInicio: "#0096d6", corFim: "#004e8c", corDoTexto: "#ffffff" },
  nomad: { corInicio: "#ffd84d", corFim: "#e0a800", corDoTexto: "#1a1300" },
  havan: { corInicio: "#0047a8", corFim: "#00245c", corDoTexto: "#ffffff" },
  outro: null,
};

export const EMISSORES: readonly Emissor[] = ["nubank", "inter", "santander", "itau", "caixa", "mercadoPago", "nomad", "havan", "outro"];
export const BANDEIRAS: readonly Bandeira[] = ["mastercard", "visa", "elo", "americanExpress", "hipercard", "semBandeira"];

export function montarFundoDoEmissor({ emissor }: { emissor: Emissor }): { backgroundImage: string; color: string } | undefined {
  const visual = VISUAL_DOS_EMISSORES[emissor];
  if (!visual) return undefined;
  return { backgroundImage: `linear-gradient(135deg, ${visual.corInicio}, ${visual.corFim})`, color: visual.corDoTexto };
}
