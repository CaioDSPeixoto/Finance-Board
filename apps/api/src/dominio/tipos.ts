export const PAPEIS_NA_FAMILIA = ["dono", "editor", "leitor"] as const;
export type PapelNaFamilia = (typeof PAPEIS_NA_FAMILIA)[number];

export const PAPEIS_QUE_ESCREVEM: readonly PapelNaFamilia[] = ["dono", "editor"];
export const PAPEIS_QUE_LEEM: readonly PapelNaFamilia[] = PAPEIS_NA_FAMILIA;
export const PAPEIS_QUE_EXCLUEM: readonly PapelNaFamilia[] = ["dono"];
export const PAPEIS_QUE_GERENCIAM: readonly PapelNaFamilia[] = ["dono"];
export const PAPEIS_CONVIDAVEIS = ["editor", "leitor"] as const;
export const TIPOS_DE_CONVITE = { familia: "familia", sistema: "sistema" } as const;
export const RESPONSAVEIS_DA_RECUPERACAO = ["mae", "pai"] as const;
export type ResponsavelDaRecuperacao = (typeof RESPONSAVEIS_DA_RECUPERACAO)[number];
export type TipoDeConvite = (typeof TIPOS_DE_CONVITE)[keyof typeof TIPOS_DE_CONVITE];
export type PapelConvidavel = (typeof PAPEIS_CONVIDAVEIS)[number];
export const HORAS_DE_VALIDADE_DO_CONVITE = 24;
export const TAMANHO_DO_CODIGO_DE_CONVITE = 12;
export const LIMITE_DE_TENTATIVAS_PUBLICAS_POR_HORA = 20;
export const JANELA_DO_LIMITE_PUBLICO_EM_MINUTOS = 60;
export const LETRAS_DO_CODIGO_DE_CONVITE = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const ENTIDADES_DO_HISTORICO = { familia: "familia", fixo: "fixo", membro: "membro", meta: "meta", lancamento: "lancamento", conta: "conta" } as const;
export const ACOES_DO_HISTORICO_DO_LANCAMENTO = { adiado: "adiado", excluido: "excluido" } as const;
export const ACOES_DO_HISTORICO_DA_CONTA = { criada: "criada", renomeada: "renomeada", excluida: "excluida" } as const;
export const ACOES_DO_HISTORICO_DA_META = {
  reabertaPeloSaldo: "reaberta_pelo_saldo",
  ajustadoPelaMeta: "ajustado_pela_meta",
  criadoPelaMeta: "criado_pela_meta",
  fechadoPelaMeta: "fechado_pela_meta",
} as const;
export const TAMANHO_MINIMO_DA_SENHA = 8;
export const TEMAS_DO_APP = ["escuro", "escuroAzulado", "claro", "altoContraste", "natal", "verao", "aurora", "lavanda", "fiorde", "savana", "ameixa", "bosque"] as const;
export type TemaDoApp = (typeof TEMAS_DO_APP)[number];
export const CORES_DE_DESTAQUE = ["menta", "azul", "verde", "roxo", "laranja", "rosa", "oceano", "lima"] as const;
export type CorDeDestaque = (typeof CORES_DE_DESTAQUE)[number];
export const TAMANHOS_DA_FONTE = ["pequena", "normal", "grande", "muitoGrande"] as const;
export type TamanhoDaFonte = (typeof TAMANHOS_DA_FONTE)[number];
export const PREFERENCIAS_PADRAO = {
  tema: "escuro",
  corDeDestaque: "menta",
  tamanhoDaFonte: "normal",
  ocultarValores: false,
  reduzirAnimacoes: false,
} as const satisfies { tema: TemaDoApp; corDeDestaque: CorDeDestaque; tamanhoDaFonte: TamanhoDaFonte; ocultarValores: boolean; reduzirAnimacoes: boolean };

export const TIPOS_DE_LANCAMENTO = ["despesa", "entrada"] as const;
export type TipoDeLancamento = (typeof TIPOS_DE_LANCAMENTO)[number];

export const TIPOS_DE_CONTA = ["corrente", "poupanca", "carteira", "reserva"] as const;
export type TipoDeConta = (typeof TIPOS_DE_CONTA)[number];

export const TIPOS_DE_PAGAMENTO = ["pagamento", "estorno"] as const;
export type TipoDePagamento = (typeof TIPOS_DE_PAGAMENTO)[number];

export const ORIGENS_DE_LANCAMENTO = {
  normal: "normal",
  fixo: "fixo",
  compraNoCartao: "compraNoCartao",
  jurosDaFatura: "jurosDaFatura",
  creditoNaFatura: "creditoNaFatura",
  restanteDaFatura: "restanteDaFatura",
  meta: "meta",
} as const;
export type OrigemDoLancamento = (typeof ORIGENS_DE_LANCAMENTO)[keyof typeof ORIGENS_DE_LANCAMENTO];
export const MESES_GERADOS_A_FRENTE = 12;
export const SITUACOES_DO_FIXO = ["ativo", "pausado", "encerrado"] as const;
export type SituacaoDoFixo = (typeof SITUACOES_DO_FIXO)[number];
export const ID_DA_CONTA_PADRAO = "padrao";
export const CONTA_PADRAO = { nome: "Padrão", tipo: "carteira", saldoInicialCentavos: 0, ativa: true, padrao: true } as const;
export const ID_DA_CATEGORIA_SEM_CATEGORIA = "sem-categoria";
export const VALOR_MAXIMO_EM_CENTAVOS = 100_000_000_00;
export const ID_DA_CATEGORIA_JUROS_E_TAXAS = "juros-e-taxas";
export const ID_DA_CATEGORIA_DO_RESTANTE_DA_FATURA = "dividas-e-parcelas";
export const ID_DA_CATEGORIA_DO_CREDITO_NA_FATURA = "reembolso";
export const PARCELAS_MAXIMAS_NO_CARTAO = 24;
export const SITUACOES_DA_META = { ativa: "ativa", concluida: "concluida", encerrada: "encerrada" } as const;
export type SituacaoDaMeta = (typeof SITUACOES_DA_META)[keyof typeof SITUACOES_DA_META];
export const MOTIVOS_DO_PLANO_DA_META = {
  semHistorico: "semHistorico",
  semFolgaNaMedia: "semFolgaNaMedia",
  mesApertado: "mesApertado",
  mesFolgado: "mesFolgado",
  mesNormal: "mesNormal",
  ultimoMes: "ultimoMes",
  concluida: "concluida",
} as const;
export type MotivoDoPlanoDaMeta = (typeof MOTIVOS_DO_PLANO_DA_META)[keyof typeof MOTIVOS_DO_PLANO_DA_META];
export const ID_DA_CATEGORIA_DE_METAS = "metas-e-reservas";
export const CATEGORIA_DE_METAS = { nome: "Metas e reservas", tipo: "despesa", essencial: false, sistema: true, ativa: true } as const;
export const TIPOS_DE_NOTIFICACAO = {
  contaVencendo: "contaVencendo",
  contaAtrasada: "contaAtrasada",
  faturaVencendo: "faturaVencendo",
  faturaAtrasada: "faturaAtrasada",
  limiteAlto: "limiteAlto",
  comemoracao: "comemoracao",
  tetoMensal: "tetoMensal",
  lancamentoAdiado: "lancamentoAdiado",
  lancamentoExcluido: "lancamentoExcluido",
} as const;
export type TipoDeNotificacao = (typeof TIPOS_DE_NOTIFICACAO)[keyof typeof TIPOS_DE_NOTIFICACAO];
export const EMISSORES_DE_CARTAO = ["nubank", "inter", "santander", "itau", "caixa", "mercadoPago", "nomad", "havan", "outro"] as const;
export type EmissorDeCartao = (typeof EMISSORES_DE_CARTAO)[number];
export const EMISSOR_NAO_INFORMADO: EmissorDeCartao = "outro";
export const BANDEIRAS_DE_CARTAO = ["mastercard", "visa", "elo", "americanExpress", "hipercard", "semBandeira"] as const;
export type BandeiraDeCartao = (typeof BANDEIRAS_DE_CARTAO)[number];
export const BANDEIRA_NAO_INFORMADA: BandeiraDeCartao = "semBandeira";
export const SITUACOES_DA_FATURA = { aberta: "aberta", fechada: "fechada", vencida: "vencida", paga: "paga", parcial: "parcial" } as const;
export type SituacaoDaFatura = (typeof SITUACOES_DA_FATURA)[keyof typeof SITUACOES_DA_FATURA];
export const MODOS_DE_PAGAMENTO_DA_FATURA = { antecipacao: "antecipacao", total: "total", parcial: "parcial" } as const;
export type ModoDePagamentoDaFatura = (typeof MODOS_DE_PAGAMENTO_DA_FATURA)[keyof typeof MODOS_DE_PAGAMENTO_DA_FATURA];

export const PERMISSOES = ["resgatar","ajustar","estornarTransferencia","restaurar","conferir","tetos","transferir","lancar","editar","pagar","estornar","contas","renomear","fixos","editarFixos","cartoes","editarCartoes","comprar","faturas","estornarFatura","metas","editarMetas","exportar","ia"] as const;
export type Permissao = typeof PERMISSOES[number];
