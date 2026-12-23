export const PAPEIS_NA_FAMILIA = ["dono", "editor", "leitor"] as const;
export type PapelNaFamilia = (typeof PAPEIS_NA_FAMILIA)[number];

export const PAPEIS_QUE_ESCREVEM: readonly PapelNaFamilia[] = ["dono", "editor"];
export const PAPEIS_QUE_LEEM: readonly PapelNaFamilia[] = PAPEIS_NA_FAMILIA;
export const PAPEIS_QUE_EXCLUEM: readonly PapelNaFamilia[] = ["dono"];

export const TIPOS_DE_LANCAMENTO = ["despesa", "entrada"] as const;
export type TipoDeLancamento = (typeof TIPOS_DE_LANCAMENTO)[number];

export const TIPOS_DE_CONTA = ["corrente", "poupanca", "carteira"] as const;
export type TipoDeConta = (typeof TIPOS_DE_CONTA)[number];

export const TIPOS_DE_PAGAMENTO = ["pagamento", "estorno"] as const;
export type TipoDePagamento = (typeof TIPOS_DE_PAGAMENTO)[number];

export const ID_DA_CATEGORIA_SEM_CATEGORIA = "sem-categoria";
export const VALOR_MAXIMO_EM_CENTAVOS = 100_000_000_00;
