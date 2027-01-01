import { PERMISSOES } from "./dominio/tipos.ts";
import { z } from "@hono/zod-openapi";
import { ehDataValida, ehFusoValido, ehMesValido } from "./dominio/datas.ts";
import { esquemaRecuperacao, esquemaUsuario } from "./esquemas.ts";
import {
  MODOS_DE_PAGAMENTO_DA_FATURA,
  ORIGENS_DE_LANCAMENTO,
  PAPEIS_CONVIDAVEIS,
  PAPEIS_NA_FAMILIA,
  PARCELAS_MAXIMAS_NO_CARTAO,
  BANDEIRAS_DE_CARTAO,
  EMISSORES_DE_CARTAO,
  SITUACOES_DA_FATURA,
  SITUACOES_DA_META,
  MOTIVOS_DO_PLANO_DA_META,
  TIPOS_DE_NOTIFICACAO,
  SITUACOES_DO_FIXO,
  TAMANHO_DO_CODIGO_DE_CONVITE,
  TAMANHO_MINIMO_DA_SENHA,
  TIPOS_DE_CONTA,
  TIPOS_DE_CONVITE,
  TIPOS_DE_LANCAMENTO,
  TIPOS_DE_PAGAMENTO,
  VALOR_MAXIMO_EM_CENTAVOS,
  type ModoDePagamentoDaFatura,
  type TipoDeConvite,
} from "./dominio/tipos.ts";

const esquemaIdentificador = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,64}$/)
  .refine((identificador) => !/^__.*__$/.test(identificador), "Identificador inválido");
const esquemaData = z.string().refine((data) => ehDataValida({ data }), "Data inválida").openapi({ example: "2026-12-31" });
const esquemaCentavos = z.number().int().positive().max(VALOR_MAXIMO_EM_CENTAVOS).openapi({ description: "Valor em centavos" });
const esquemaTextoCurto = z.string().trim().min(1).max(120);
const esquemaObservacao = z.string().trim().min(1).max(500);

export const esquemaParametrosDaFamilia = z.object({ familiaId: esquemaIdentificador });
export const esquemaParametrosDoLancamento = z.object({ familiaId: esquemaIdentificador, lancamentoId: esquemaIdentificador });
export const esquemaParametrosDoPagamento = z.object({
  familiaId: esquemaIdentificador,
  lancamentoId: esquemaIdentificador,
  pagamentoId: esquemaIdentificador,
});
export const esquemaParametrosDoMembro = z.object({ familiaId: esquemaIdentificador, membroUid: esquemaIdentificador });
export const esquemaParametrosDaConta = z.object({ familiaId: esquemaIdentificador, contaId: esquemaIdentificador });
export const esquemaDadosDoNomeDaConta = z.object({ nome: esquemaTextoCurto.max(60) }).openapi("DadosDoNomeDaConta");
export const esquemaDadosDaExclusaoDaConta = z
  .object({ contaDestinoId: esquemaIdentificador.openapi({ description: "Conta que recebe os lançamentos, fixos, cartões e o saldo" }) })
  .openapi("DadosDaExclusaoDaConta");
const esquemaCodigoDoConvite = z
  .string()
  .max(20)
  .transform((codigo) => codigo.toUpperCase().replace(/[^A-Z0-9]/g, ""))
  .refine((codigo) => codigo.length === TAMANHO_DO_CODIGO_DE_CONVITE, "Código de convite inválido")
  .openapi({ type: "string", example: "K7Q2-M9XA-P3RT" });
export const esquemaParametrosDoConvite = z.object({ codigo: esquemaCodigoDoConvite });
export const esquemaParametrosDoConviteDaFamilia = z.object({ familiaId: esquemaIdentificador, codigo: esquemaCodigoDoConvite });
export const esquemaParametrosDoFixo = z.object({ familiaId: esquemaIdentificador, fixoId: esquemaIdentificador });
const esquemaMes = z.string().refine((mes) => ehMesValido({ mes }), "Mês inválido").openapi({ example: "2026-12" });
const esquemaDiaDoVencimento = z.number().int().min(1).max(31).openapi({ description: "Em mês mais curto, vale o último dia" });
export const esquemaCabecalhoDeIdempotencia = z.object({
  "idempotency-key": z.string().regex(/^[A-Za-z0-9_-]{8,100}$/).optional(),
});
export const esquemaConsultaDoMes = z.object({
  mes: z.string().refine((mes) => ehMesValido({ mes }), "Mês inválido").openapi({ example: "2026-12" }),
});

export const esquemaFamilia = z
  .object({
    id: z.string(),
    nome: z.string(),
    papel: z.enum(PAPEIS_NA_FAMILIA), permissoes: z.array(z.enum(PERMISSOES)).optional(),
    fuso: z.string(),
    inicioAcompanhamento: esquemaData.optional(),
    otimizarFaturas: z.boolean().optional(),
    acessoPendente: z.boolean().openapi({ description: "A pessoa entrou, mas ainda espera um membro abrir o app para liberar os dados" }),
  })
  .openapi("Familia");
export const esquemaListaDeFamilias = z.object({ familias: z.array(esquemaFamilia) }).openapi("ListaDeFamilias");
export const esquemaDadosDaFamilia = z
  .object({
    nome: esquemaTextoCurto.max(60),
    proximoMes: z.boolean().optional(),
    fuso: z.string().refine((fuso) => ehFusoValido({ fuso }), "Fuso horário inválido").openapi({ example: "America/Sao_Paulo" }),
  })
  .openapi("DadosDaFamilia");
export const esquemaDadosDoNomeDaFamilia = z.object({ nome: esquemaTextoCurto.max(60) }).openapi("DadosDoNomeDaFamilia");
export const esquemaDadosDaExclusaoDaFamilia = z
  .object({ nome: z.string().trim().min(1).max(60).openapi({ description: "Nome da família, para confirmar" }) })
  .openapi("DadosDaExclusaoDaFamilia");
export const esquemaMembro = z
  .object({ uid: z.string(), email: z.string(), papel: z.enum(PAPEIS_NA_FAMILIA), permissoes: z.array(z.enum(PERMISSOES)).optional(), recebeNotificacoes: z.boolean(), ehVoce: z.boolean() })
  .openapi("Membro");
export const esquemaDadosDasNotificacoesDoMembro = z.object({ recebeNotificacoes: z.boolean() }).openapi("DadosDasNotificacoesDoMembro");
export const esquemaListaDeMembros = z.object({ membros: z.array(esquemaMembro) }).openapi("ListaDeMembros");
export const esquemaDadosDoPapel = z.object({ papel: z.enum(PAPEIS_CONVIDAVEIS), permissoes: z.array(z.enum(PERMISSOES)).optional() }).openapi("DadosDoPapel");
export const esquemaConvite = z
  .object({ codigo: z.string(), papel: z.enum(PAPEIS_CONVIDAVEIS), permissoes: z.array(z.enum(PERMISSOES)).optional(), recebeNotificacoes: z.boolean(), expiraEm: z.string() })
  .openapi("Convite");
export const esquemaDadosDoConviteDaFamilia = z
  .object({ papel: z.enum(PAPEIS_CONVIDAVEIS), permissoes: z.array(z.enum(PERMISSOES)).optional(), recebeNotificacoes: z.boolean() })
  .openapi("DadosDoConviteDaFamilia");
export const esquemaConviteDoSistema = z
  .object({ codigo: z.string(), podeConvidar: z.boolean(), expiraEm: z.string() })
  .openapi("ConviteDoSistema");
export const esquemaListaDeConvitesDoSistema = z.object({ convites: z.array(esquemaConviteDoSistema) }).openapi("ListaDeConvitesDoSistema");
export const esquemaDadosDoConviteDoSistema = z
  .object({ podeConvidar: z.boolean().openapi({ description: "A pessoa poderá convidar outras; só vale quando quem convida é administrador" }) })
  .openapi("DadosDoConviteDoSistema");
export const esquemaListaDeConvites = z.object({ convites: z.array(esquemaConvite) }).openapi("ListaDeConvites");
export const esquemaConsultaDeConvite = z
  .object({
    tipo: z.enum(Object.values(TIPOS_DE_CONVITE) as [TipoDeConvite, ...TipoDeConvite[]]),
    familiaNome: z.string().nullable(),
    papel: z.enum(PAPEIS_CONVIDAVEIS).nullable(),
    permissoes:z.array(z.enum(PERMISSOES)).optional(), recebeNotificacoes:z.boolean().optional(),
    permiteContaNova: z.boolean().openapi({ description: "Quem não tem conta pode criar uma com este convite" }),
    expiraEm: z.string(),
  })
  .openapi("ConsultaDeConvite");
export const esquemaDadosDoCadastro = z
  .object({
    email: z.email().max(254),
    senha: z.string().min(TAMANHO_MINIMO_DA_SENHA).max(128),
    codigo: esquemaCodigoDoConvite,
    recuperacao: esquemaRecuperacao,
  })
  .openapi("DadosDoCadastro");
export const esquemaRespostaDoCadastro = z.object({ usuario: esquemaUsuario, familia: esquemaFamilia.optional().openapi({ description: "Ausente quando o convite era para o sistema, sem família" }) }).openapi("RespostaDoCadastro");
export const esquemaVersaoDaFamilia = z.object({ versao: z.number().int() }).openapi("VersaoDaFamilia");

export const esquemaConta = z
  .object({
    id: z.string(),
    nome: z.string(),
    tipo: z.enum(TIPOS_DE_CONTA),
    saldoInicialCentavos: z.number().int(),
    saldoCentavos: z.number().int(),
    padrao: z.boolean().openapi({ description: "Conta onde cai o que é lançado sem conta" }),
  })
  .openapi("Conta");
export const esquemaListaDeContas = z.object({ contas: z.array(esquemaConta) }).openapi("ListaDeContas");
export const esquemaDadosDaConta = z
  .object({
    nome: esquemaTextoCurto.max(60),
    tipo: z.enum(TIPOS_DE_CONTA),
    saldoInicialCentavos: z.number().int().min(-VALOR_MAXIMO_EM_CENTAVOS).max(VALOR_MAXIMO_EM_CENTAVOS),
  })
  .openapi("DadosDaConta");

export const esquemaCategoria = z
  .object({
    id: z.string(),
    nome: z.string(),
    tipo: z.enum(TIPOS_DE_LANCAMENTO),
    essencial: z.boolean(),
    sistema: z.boolean(),
    usosRecentes: z.number().int().openapi({ description: "Lançamentos feitos à mão com esta categoria nos últimos 90 dias" }),
  })
  .openapi("Categoria");
export const esquemaListaDeCategorias = z.object({ categorias: z.array(esquemaCategoria) }).openapi("ListaDeCategorias");
export const esquemaSugestaoDeDescricao = z
  .object({ titulo: z.string(), tipo: z.enum(TIPOS_DE_LANCAMENTO), categoriaId: z.string(), usos: z.number().int() })
  .openapi("SugestaoDeDescricao");
export const esquemaListaDeSugestoesDeDescricao = z.object({ sugestoes: z.array(esquemaSugestaoDeDescricao) }).openapi("ListaDeSugestoesDeDescricao");

export const esquemaLancamento = z
  .object({
    revisao: z.string().optional(),
    noCreditoCentavos: z.number().int(),
    id: z.string(),
    tipo: z.enum(TIPOS_DE_LANCAMENTO),
    titulo: z.string().nullable(),
    valorCentavos: z.number().int(),
    vencimento: z.string(),
    competencia: z.string(),
    categoriaId: z.string(),
    contaId: z.string().nullable(),
    pagoCentavos: z.number().int(),
    abertoCentavos: z.number().int(),
    quitado: z.boolean(),
    observacao: z.string().nullable(),
    fixoId: z.string().nullable(),
    metaId: z.string().nullable(),
    valorEstimado: z.boolean(),
  })
  .openapi("Lancamento");
export const esquemaListaDeLancamentos = z.object({ lancamentos: z.array(esquemaLancamento) }).openapi("ListaDeLancamentos");
const esquemaLote = z.object({id:z.string().uuid(),nome:z.string().trim().min(1).max(120)}).optional();
export const esquemaDadosDoLancamento = z
  .object({
    lote: esquemaLote,
    pagamentoEm: esquemaData.optional(),
    tipo: z.enum(TIPOS_DE_LANCAMENTO),
    titulo: esquemaTextoCurto.nullish(),
    valorCentavos: esquemaCentavos,
    vencimento: esquemaData,
    categoriaId: esquemaIdentificador.optional(),
    contaId: esquemaIdentificador.nullish(),
    observacao: esquemaObservacao.nullish(),
  })
  .openapi("DadosDoLancamento");
export const esquemaAlteracoesDoLancamento = z
  .object({
    revisao: z.string().min(1).max(80),
    titulo: esquemaTextoCurto.nullable().optional(),
    valorCentavos: esquemaCentavos.optional(),
    categoriaId: esquemaIdentificador.optional(),
    contaId: esquemaIdentificador.nullable().optional(),
    observacao: esquemaObservacao.nullable().optional(),
  })
  .refine((alteracoes) => Object.keys(alteracoes).length > 1, "Informe ao menos um campo para alterar")
  .openapi("AlteracoesDoLancamento");
export const esquemaDadosDoPagamento = z
  .object({
    lote: esquemaLote,
    revisao: z.string().min(1).max(80).optional(),
    valorCentavos: esquemaCentavos.optional().openapi({ description: "Se omitido, paga o que falta" }),
    valorReal: esquemaCentavos.optional().openapi({ description: "Valor real de uma conta com valor estimado; corrige o valor antes de pagar" }),
    data: esquemaData,
    contaId: esquemaIdentificador.nullable().optional(),
  })
  .openapi("DadosDoPagamento");
export const esquemaDadosDoEstorno = z.object({ data: esquemaData }).openapi("DadosDoEstorno");
export const esquemaDadosDoAdiamento = z.object({ vencimento: esquemaData }).openapi("DadosDoAdiamento");

export const esquemaPagamento = z
  .object({
    id: z.string(),
    lancamentoId: z.string(),
    tipo: z.enum(TIPOS_DE_PAGAMENTO),
    valorCentavos: z.number().int(),
    data: z.string(),
    contaId: z.string().nullable(),
    estornado: z.boolean(),
    criadoEm: z.string(),
  })
  .openapi("Pagamento");
export const esquemaListaDePagamentos = z.object({ pagamentos: z.array(esquemaPagamento) }).openapi("ListaDePagamentos");

export const esquemaFixo = z
  .object({
    id: z.string(),
    tipo: z.enum(TIPOS_DE_LANCAMENTO),
    titulo: z.string(),
    valorCentavos: z.number().int(),
    valorEstimado: z.boolean(),
    categoriaId: z.string(),
    contaId: z.string().nullable(),
    diaDoVencimento: z.number().int(),
    primeiroMes: z.string(),
    ultimoMes: z.string().nullable(),
    situacao: z.enum(SITUACOES_DO_FIXO),
  })
  .openapi("Fixo");
export const esquemaListaDeFixos = z.object({ fixos: z.array(esquemaFixo) }).openapi("ListaDeFixos");
export const esquemaDadosDoFixo = z
  .object({
    tipo: z.enum(TIPOS_DE_LANCAMENTO),
    titulo: esquemaTextoCurto,
    valorCentavos: esquemaCentavos,
    valorEstimado: z.boolean().openapi({ description: "Valor muda todo mês (luz, água); confirmado ao pagar" }),
    categoriaId: esquemaIdentificador.optional(),
    contaId: esquemaIdentificador.nullish(),
    diaDoVencimento: esquemaDiaDoVencimento,
    primeiroMes: esquemaMes,
    ultimoMes: esquemaMes.nullish(),
  })
  .openapi("DadosDoFixo");
export const esquemaAlteracoesDoFixo = z
  .object({
    titulo: esquemaTextoCurto.optional(),
    valorCentavos: esquemaCentavos.optional(),
    valorEstimado: z.boolean().optional(),
    categoriaId: esquemaIdentificador.optional(),
    contaId: esquemaIdentificador.nullable().optional(),
    diaDoVencimento: esquemaDiaDoVencimento.optional(),
  })
  .refine((alteracoes) => Object.keys(alteracoes).length > 0, "Informe ao menos um campo para alterar")
  .openapi("AlteracoesDoFixo");
export const esquemaDadosDoEncerramento = z
  .object({ ultimoMes: esquemaMes.openapi({ description: "Último mês em que a conta ainda vence" }) })
  .openapi("DadosDoEncerramento");
const esquemaDiaDoCartao = z.number().int().min(1).max(31).openapi({ description: "Em mês mais curto, vale o último dia" });
export const esquemaParametrosDoCartao = z.object({ familiaId: esquemaIdentificador, cartaoId: esquemaIdentificador });
export const esquemaParametrosDaFatura = z.object({ familiaId: esquemaIdentificador, cartaoId: esquemaIdentificador, mes: esquemaMes });
export const esquemaParametrosDaCompra = z.object({ familiaId: esquemaIdentificador, cartaoId: esquemaIdentificador, compraId: esquemaIdentificador });
export const esquemaParametrosDoPagamentoDaFatura = z.object({
  familiaId: esquemaIdentificador,
  cartaoId: esquemaIdentificador,
  mes: esquemaMes,
  pagamentoId: esquemaIdentificador,
});
export const esquemaFatura = z
  .object({
    id: z.string(),
    cartaoId: z.string(),
    cartaoNome: z.string(),
    cartaoEmissor: z.enum(EMISSORES_DE_CARTAO),
    mes: z.string().openapi({ description: "Mês do fechamento" }),
    fechamento: z.string(),
    vencimento: z.string(),
    totalCentavos: z.number().int(),
    pagoCentavos: z.number().int(),
    roladoCentavos: z.number().int().openapi({ description: "Parte não paga levada para a fatura seguinte" }),
    abertoCentavos: z.number().int(),
    situacao: z.enum(Object.values(SITUACOES_DA_FATURA) as [string, ...string[]]),
  })
  .openapi("Fatura");
export const esquemaListaDeFaturas = z.object({ faturas: z.array(esquemaFatura) }).openapi("ListaDeFaturas");
export const esquemaCartao = z
  .object({
    arquivado: z.boolean().optional(),
    id: z.string(),
    nome: z.string(),
    titular: z.string(),
    emissor: z.enum(EMISSORES_DE_CARTAO),
    bandeira: z.enum(BANDEIRAS_DE_CARTAO),
    limiteCentavos: z.number().int(),
    diaDeFechamento: z.number().int(),
    diaDeVencimento: z.number().int(),
    contaId: z.string().nullable(),
    limiteJaUsadoCentavos: z.number().int().openapi({ description: "Parte do limite que já estava usada antes do app e ainda não foi liberada" }),
    usadoCentavos: z.number().int(),
    disponivelCentavos: z.number().int(),
    faturaAtual: esquemaFatura,
    faturaAPagar: esquemaFatura.nullable(),
  })
  .openapi("Cartao");
export const esquemaListaDeCartoes = z.object({ cartoes: z.array(esquemaCartao) }).openapi("ListaDeCartoes");
export const esquemaDadosDoCartao = z
  .object({
    tetoMensalCentavos: esquemaCentavos.optional(),
    nome: esquemaTextoCurto.max(60),
    titular: esquemaTextoCurto.max(60),
    emissor: z.enum(EMISSORES_DE_CARTAO),
    bandeira: z.enum(BANDEIRAS_DE_CARTAO),
    limiteCentavos: esquemaCentavos,
    limiteJaUsadoCentavos: z.number().int().min(0).max(VALOR_MAXIMO_EM_CENTAVOS).openapi({ description: "Parte do limite já usada antes do app" }),
    diaDeFechamento: esquemaDiaDoCartao,
    diaDeVencimento: esquemaDiaDoCartao,
    contaId: esquemaIdentificador.nullish(),
  })
  .refine((cartao) => cartao.limiteJaUsadoCentavos <= cartao.limiteCentavos, { message: "O limite já usado não pode passar do limite", path: ["limiteJaUsadoCentavos"] })
  .openapi("DadosDoCartao");
export const esquemaAlteracoesDoCartao = z
  .object({
    nome: esquemaTextoCurto.max(60).optional(),
    titular: esquemaTextoCurto.max(60).optional(),
    emissor: z.enum(EMISSORES_DE_CARTAO).optional(),
    bandeira: z.enum(BANDEIRAS_DE_CARTAO).optional(),
    limiteCentavos: esquemaCentavos.optional(),
    limiteJaUsadoCentavos: z.number().int().min(0).max(VALOR_MAXIMO_EM_CENTAVOS).optional(),
    contaId: esquemaIdentificador.nullable().optional(),
  })
  .refine((alteracoes) => Object.keys(alteracoes).length > 0, "Informe ao menos um campo para alterar")
  .openapi("AlteracoesDoCartao");
export const esquemaItemDaFatura = z
  .object({
    referenciaOfx: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    id: z.string(),
    tipo: z.enum(TIPOS_DE_LANCAMENTO),
    titulo: z.string().nullable(),
    valorCentavos: z.number().int(),
    competencia: z.string(),
    categoriaId: z.string(),
    origem: z.enum(Object.values(ORIGENS_DE_LANCAMENTO) as [string, ...string[]]),
    compraId: z.string().nullable(),
    parcelaNumero: z.number().int().nullable(),
    parcelaTotal: z.number().int().nullable(),
  })
  .openapi("ItemDaFatura");
export const esquemaListaDeItensDaFatura = z.object({ itens: z.array(esquemaItemDaFatura) }).openapi("ListaDeItensDaFatura");
export const esquemaDadosDaCompra = z
  .object({
    referenciaOfx: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    lote: esquemaLote,
    lancamentoId: esquemaIdentificador.optional(),
    saldoAnteriorMes: esquemaMes.optional(),
    primeiroFechamento: esquemaMes.optional(),
    saldoFaturaEsperadoCentavos: z.number().int().optional(),
    parcelasPagas: z.number().int().min(0).max(119).optional(),
    assinaturaId: esquemaIdentificador.optional(),
    abertoEsperadoCentavos: esquemaCentavos.optional(),
    titulo: esquemaTextoCurto.nullish(),
    valorCentavos: esquemaCentavos.openapi({ description: "Valor total da compra" }),
    data: esquemaData.openapi({ description: "Data da compra" }),
    parcelas: z.number().int().min(1).max(PARCELAS_MAXIMAS_NO_CARTAO),
    categoriaId: esquemaIdentificador.optional(),
  })
  .refine(c => !c.referenciaOfx || !!c.lote, {message:"A referência OFX exige um lote de importação.", path:["referenciaOfx"]})
  .refine(c => [c.lancamentoId, c.saldoAnteriorMes, c.primeiroFechamento, c.assinaturaId].filter(Boolean).length <= 1)
  .refine(c => c.saldoFaturaEsperadoCentavos === undefined || ((c.primeiroFechamento || (c.lote && c.saldoAnteriorMes)) ? c.valorCentavos % c.parcelas === 0 : c.parcelas === 1 && !c.parcelasPagas && Boolean(c.saldoAnteriorMes)))
  .refine(c => !c.parcelasPagas || Boolean(c.saldoAnteriorMes || c.primeiroFechamento))
  .refine(c => (c.parcelasPagas ?? 0) + c.parcelas <= 120 && (!c.assinaturaId || c.parcelas === 1))
  .refine(compra => Boolean(compra.lancamentoId) === Boolean(compra.abertoEsperadoCentavos))
  .refine((compra) => compra.valorCentavos >= compra.parcelas, { message: "Cada parcela precisa de ao menos 1 centavo", path: ["parcelas"] })
  .openapi("DadosDaCompra");
export const esquemaPagamentoDaFatura = z
  .object({
    id: z.string(),
    valorCentavos: z.number().int(),
    data: z.string(),
    contaId: z.string().nullable(),
    estornado: z.boolean(),
    jurosCentavos: z.number().int(),
    creditoCentavos: z.number().int(),
    roladoCentavos: z.number().int(),
    liberadoCentavos: z.number().int(),
    criadoEm: z.string(),
  })
  .openapi("PagamentoDaFatura");
export const esquemaDetalheDaFatura = z
  .object({ fatura: esquemaFatura, itens: z.array(esquemaItemDaFatura), pagamentos: z.array(esquemaPagamentoDaFatura) })
  .openapi("DetalheDaFatura");
export const esquemaDadosDoPagamentoDaFatura = z
  .object({
    abertoEsperadoCentavos: esquemaCentavos,
    valorCentavos: esquemaCentavos.openapi({ description: "Valor que saiu da conta" }),
    data: esquemaData,
    contaId: esquemaIdentificador.nullable().optional(),
    modo: z.enum(Object.values(MODOS_DE_PAGAMENTO_DA_FATURA) as [ModoDePagamentoDaFatura, ...ModoDePagamentoDaFatura[]]).openapi({
      description: "total: quita a fatura; a diferença para o total vira juros ou crédito. parcial: o restante vai para a fatura seguinte. antecipacao: mantém o restante na mesma fatura",
    }),
    confirmarDiferenca: z.boolean().optional(),
    excedenteLiberaLimite: z.boolean().optional().openapi({
      description: "No modo total, o que passar do total libera o limite já usado antes do app em vez de virar juros",
    }),
  })
  .openapi("DadosDoPagamentoDaFatura");
export const esquemaResultadoDoPagamentoDaFatura = z
  .object({
    fatura: esquemaFatura,
    jurosCentavos: z.number().int(),
    creditoCentavos: z.number().int(),
    roladoCentavos: z.number().int(),
    liberadoCentavos: z.number().int(),
  })
  .openapi("ResultadoDoPagamentoDaFatura");
export const esquemaNotificacao = z
  .object({
    id: z.string().openapi({ description: "Fica igual enquanto o aviso for o mesmo; serve para marcar como visto no aparelho" }),
    humor: z.string().optional(),
    tipo: z.enum(Object.values(TIPOS_DE_NOTIFICACAO) as [string, ...string[]]),
    titulo: z.string(),
    valorCentavos: z.number().int(),
    data: z.string(),
    lancamentoId: z.string().nullable(),
    cartaoId: z.string().nullable(),
    mes: z.string().nullable(),
    percentualDoLimite: z.number().int().nullable(),
  })
  .openapi("Notificacao");
export const esquemaListaDeNotificacoes = z.object({ notificacoes: z.array(esquemaNotificacao) }).openapi("ListaDeNotificacoes");
export const esquemaParametrosDaMeta = z.object({ familiaId: esquemaIdentificador, metaId: esquemaIdentificador });
export const esquemaPlanoDoMes = z
  .object({
    mes: z.string(),
    recomendadoCentavos: z.number().int(),
    sugestaoCentavos: z.number().int().openapi({ description: "Quanto guardar neste mês" }),
    baseCentavos: z.number().int().openapi({ description: "O que falta dividido pelos meses que faltam" }),
    motivo: z.enum(Object.values(MOTIVOS_DO_PLANO_DA_META) as [string, ...string[]]),
    folgaDoMesCentavos: z.number().int().openapi({ description: "Entradas menos saídas previstas no mês, sem as metas" }),
    mediaDaFolgaCentavos: z.number().int().nullable().openapi({ description: "Média da folga dos até 3 meses anteriores com lançamentos" }),
    lancamentoId: z.string().nullable(),
    guardadoNoMesCentavos: z.number().int(),
  })
  .openapi("PlanoDoMes");
const regraMensal = z.object({
  valorCentavos:esquemaCentavos.optional(),
  pontosBase:z.number().int().min(1).max(10000).optional(),
  fixos:z.array(esquemaIdentificador).min(1).max(50).refine(ids=>new Set(ids).size===ids.length,"Remova entradas repetidas").optional(),
}).strict().refine(r=>r.valorCentavos!==undefined ? !r.pontosBase && !r.fixos : !!r.pontosBase && !!r.fixos,
  "Informe valor ou porcentagem com entradas fixas").nullish().openapi("RegraMensal");
export const esquemaMeta = z
  .object({
    regraMensal,
    reservaEmergencia:z.boolean().optional(),
    id: z.string(),
    nome: z.string(),
    valorAlvoCentavos: z.number().int(),
    guardadoCentavos: z.number().int(),
    faltaCentavos: z.number().int(),
    primeiroMes: z.string(),
    prazoMes: z.string().nullable(),
    situacao: z.enum(Object.values(SITUACOES_DA_META) as [string, ...string[]]),
    contaId: z.string(),
    contaOrigemId: z.string().nullable(),
    prazoVencido: z.boolean(),
    aportesPorVencimento: z.array(z.object({ mes: esquemaMes, pagoCentavos: z.number().int() }))
      .describe("Pagamentos de metas pelo mês de vencimento, do mais antigo ao atual"),
    plano: esquemaPlanoDoMes.nullable(),
  })
  .openapi("Meta");
export const esquemaListaDeMetas = z.object({ metas: z.array(esquemaMeta) }).openapi("ListaDeMetas");
export const esquemaDadosDaMeta = z
  .object({
    regraMensal,
    reservaEmergencia:z.boolean().optional(),
    nome: esquemaTextoCurto.max(60),
    valorAlvoCentavos: esquemaCentavos,
    prazoMes: esquemaMes.nullable().optional(),
    separarDoSaldo: z.boolean().optional(),
    jaGuardadoCentavos: z.number().int().min(0).max(VALOR_MAXIMO_EM_CENTAVOS).optional(),
    contaOrigemId: esquemaIdentificador.nullish(),
  })
  .openapi("DadosDaMeta");
export const esquemaAlteracoesDaMeta = z
  .object({
    nome: esquemaTextoCurto.max(60).optional(),
    regraMensal,
    valorAlvoCentavos: esquemaCentavos.optional(),
    prazoMes: esquemaMes.nullable().optional(),
    contaOrigemId: esquemaIdentificador.nullable().optional(),
  })
  .refine((alteracoes) => Object.keys(alteracoes).length > 0, "Informe ao menos um campo para alterar")
  .openapi("AlteracoesDaMeta");
export const esquemaResumoDoMes = z
  .object({
    mes: z.string(),
    paraGuardarCentavos: z.number().int().openapi({ description: "Soma das sugestões das metas no mês" }),
    guardadoCentavos: z.number().int(),
    entradasCentavos: z.number().int().openapi({ description: "Tudo o que entra no mês, recebido ou não" }),
    recebidoCentavos: z.number().int(),
    assinaturasCentavos: z.number().int(),
    saidasCentavos: z.number().int().openapi({ description: "Contas do mês mais faturas que vencem no mês, sem o restante levado para a fatura seguinte" }),
    pagoCentavos: z.number().int(),
    resultadoCentavos: z.number().int().openapi({ description: "Entradas menos saídas do mês" }),
    livreCentavos: z.number().int().describe("Saldo sem reservas menos compromissos até o fim do mês, sem receitas futuras"),
    saldoPrevistoNoFimDoMesCentavos: z.number().int().openapi({
      description: "Saldo de hoje mais o que falta receber menos o que falta pagar até o fim do mês, incluindo o que já venceu",
    }),
  })
  .openapi("ResumoDoMes");
export const esquemaResumo = z
  .object({
    hoje: z.string(),
    sinais: z.object({antesDaEntrada:z.number(), faturasMes:z.number(), reajuste:z.number(), maiorAssinatura:z.number()}).optional(),
    proximaEntradaMes: esquemaData.nullable().optional(),
    avulsosHojeCentavos: z.number().int().optional(),
    saldoDisponivelCentavos: z.number().int(),
    saldoReservadoCentavos: z.number().int(),
    saldoTotalCentavos: z.number().int(),
    contas: z.array(esquemaConta),
    vencidos: z.object({ quantidade: z.number().int(), totalCentavos: z.number().int() }),
    aPagarNosProximosDiasCentavos: z.number().int(),
    aReceberNosProximosDiasCentavos: z.number().int(),
    despesasVencidas: z.array(esquemaLancamento),
    proximosVencimentos: z.array(esquemaLancamento),
    faturasAPagar: z.array(esquemaFatura),
    mes: esquemaResumoDoMes,
  })
  .openapi("Resumo");

export const esquemaTransferencia = z.object({
  origemId: esquemaIdentificador, destinoId: esquemaIdentificador, valorCentavos: esquemaCentavos,
}).refine(d => d.origemId !== d.destinoId).openapi("Transferencia");
export const esquemaHistorico = z.array(z.object({
  id: z.string(), entidade: z.string(), acao: z.string(), em: z.string(), porMim: z.boolean(), autor: z.string(), entidadeId: z.string(), contas: z.array(z.string()), antes: z.string().nullable(), depois: z.string().nullable(),
  descricao: z.string().nullable(), valorCentavos: z.number().int().nullable(),
})).openapi("Historico");

export const esquemaOperacao = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("indexarFaturas") }),
  z.object({ acao: z.literal("assinatura"), cartaoId: esquemaIdentificador, titulo: esquemaTextoCurto, inicio: esquemaData, valorCentavos: esquemaCentavos, categoriaId: esquemaIdentificador }),
  z.object({ acao: z.literal("gerirAssinatura"), id: esquemaIdentificador, tarefa: z.enum(["pausar","retomar","pular","alterar"]),
    proxima: esquemaData, esperado: esquemaCentavos, valorCentavos: esquemaCentavos.optional() }),
  z.object({ acao: z.literal("encerrarAssinatura"), id: esquemaIdentificador }),
  z.object({ acao: z.literal("resgatar"), origemId: esquemaIdentificador, destinoId: esquemaIdentificador, valorCentavos: esquemaCentavos }),
  z.object({ acao: z.literal("estornarTransferencia"), id: esquemaIdentificador }),
  z.object({ acao: z.literal("ajustar"), contaId: esquemaIdentificador, saldoCentavos: z.number().int().min(-VALOR_MAXIMO_EM_CENTAVOS).max(VALOR_MAXIMO_EM_CENTAVOS), esperado: z.number().int(), motivo: z.string().trim().min(4).max(200) }),
  z.object({ acao: z.literal("restaurar"), id: esquemaIdentificador }),
  z.object({ acao: z.literal("conferir"), cartaoId: esquemaIdentificador, mes: esquemaMes, esperado: z.number().int(), valorCentavos: esquemaCentavos.or(z.literal(0)) }),
  z.object({ acao: z.literal("orcamento"), mes: esquemaMes, categoriaId: esquemaIdentificador, valorCentavos: esquemaCentavos.or(z.literal(0)), esperado: z.number().int().nonnegative() }),
  z.object({ acao: z.literal("tetos"), cartaoId: esquemaIdentificador.nullable(), valorCentavos: esquemaCentavos.or(z.literal(0)), alerta: z.number().int().min(1).max(100) }),
]).openapi("Operacao");
export const esquemaExtrato = z.array(z.object({ id: z.string(), data: z.string(), tipo: z.string(), valorCentavos: z.number().int(), descricao: z.string(), reversivel: z.boolean() })).openapi("Extrato");
export const esquemaLixeira = z.array(z.object({ id: z.string(), titulo: z.string(), vencimento: esquemaData, valorCentavos: z.number().int() })).openapi("Lixeira");

export const esquemaPlano = z.object({
  sinais: z.array(z.object({nome:z.string(), motivo:z.string(), valor:z.number().int(), categoria:z.string().optional()})).optional(),
  recebimentos: z.array(z.object({ data: esquemaData, valorCentavos: z.number().int() })),
  compromissos: z.array(z.object({ data: esquemaData, valorCentavos: z.number().int() })),
  despesasAnterioresCentavos: z.number().int().nullable(),
  livreCentavos: z.number().int(), parcelasFuturasCentavos: z.number().int(),
  estimativas: z.array(z.object({ origem: z.string(), referencia: z.string(), titulo: z.string(), tipo: z.string(), vencimento: esquemaData, valorCentavos: z.number().int() })),
  previsoes: z.array(z.object({ fechamento: esquemaMes, assinaturaId: z.string(), cartaoId: z.string(), data: esquemaData, vencimento: esquemaData, valorCentavos: z.number().int() })),
  assinaturas: z.array(z.object({ anteriorCentavos:z.number().int().optional(), pausada: z.boolean(), id: z.string(), cartaoId: z.string(), titulo: z.string(), categoriaId: z.string(), valorCentavos: z.number().int(), proxima: esquemaData })),
  liberacoes: z.array(z.object({ cartaoId: z.string(), fechamento: esquemaMes, vencimento: esquemaData, valorCentavos: z.number().int() })),
  parcelas: z.array(z.object({ aberta: z.boolean().nullable(), fechamento: esquemaMes, cartaoId: z.string(), compraId: z.string(), titulo: z.string().nullable(), vencimento: esquemaData, numero: z.number(), total: z.number(), valorCentavos: z.number() })),
  meses: z.array(z.object({ mes: esquemaMes, recebido:z.number().int(), pago:z.number().int(), comprometidoCentavos: z.number().int(), assinaturas: z.number().int(), entradas: z.number().int(), despesas: z.number().int(), faturas: z.number().int(), metas: z.number().int(), saldo: z.number().int(), variacao: z.number().int(), comprometimento: z.number().nullable() })),
  aumentos: z.array(z.object({ nome: z.string(), aumento: z.number().int() })),
  tetos: z.array(z.object({ usoPorMes:z.array(z.number().int()).optional(), nome: z.string(), cartaoId: z.string().nullable(), valorCentavos: z.number().int(), alerta: z.number(), usado: z.number().int() })),
}).openapi("Plano");

export const consultaAnalise = z.object({ mes: esquemaMes, anual: z.enum(["sim","nao"]) });
export const esquemaAnalise = z.object({
  regularidade: z.object({ vencidas:z.number().int(), pendentes:z.number().int() }),
  ateHoje: z.record(z.string(),z.number()),
  orcamentos: z.array(z.object({ mes: z.string(), categoriaId: z.string(), valorCentavos: z.number() })),
  mensal: z.record(z.string(), z.object({
    recebido:z.number(), pago:z.number(), ajustes:z.number(), aportes:z.number(), variacaoPatrimonial:z.number(),
    entradasCentavos: z.number(), despesasCentavos: z.number(), fluxoRealizadoCentavos: z.number(),
    porCategoriaCentavos: z.record(z.string(), z.number()),
  })),
}).openapi("Analise");
