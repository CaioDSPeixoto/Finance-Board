import { z } from "@hono/zod-openapi";
import { ehDataValida, ehFusoValido, ehMesValido } from "./dominio/datas.ts";
import { esquemaUsuario } from "./esquemas.ts";
import {
  PAPEIS_CONVIDAVEIS,
  PAPEIS_NA_FAMILIA,
  SITUACOES_DO_FIXO,
  TAMANHO_DO_CODIGO_DE_CONVITE,
  TAMANHO_MINIMO_DA_SENHA,
  TIPOS_DE_CONTA,
  TIPOS_DE_LANCAMENTO,
  TIPOS_DE_PAGAMENTO,
  VALOR_MAXIMO_EM_CENTAVOS,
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
  .object({ id: z.string(), nome: z.string(), papel: z.enum(PAPEIS_NA_FAMILIA), fuso: z.string() })
  .openapi("Familia");
export const esquemaListaDeFamilias = z.object({ familias: z.array(esquemaFamilia) }).openapi("ListaDeFamilias");
export const esquemaDadosDaFamilia = z
  .object({
    nome: esquemaTextoCurto.max(60),
    fuso: z.string().refine((fuso) => ehFusoValido({ fuso }), "Fuso horário inválido").openapi({ example: "America/Sao_Paulo" }),
  })
  .openapi("DadosDaFamilia");
export const esquemaDadosDaExclusaoDaFamilia = z
  .object({ nome: z.string().trim().min(1).max(60).openapi({ description: "Nome da família, para confirmar" }) })
  .openapi("DadosDaExclusaoDaFamilia");
export const esquemaMembro = z
  .object({ uid: z.string(), email: z.string(), papel: z.enum(PAPEIS_NA_FAMILIA), ehVoce: z.boolean() })
  .openapi("Membro");
export const esquemaListaDeMembros = z.object({ membros: z.array(esquemaMembro) }).openapi("ListaDeMembros");
export const esquemaDadosDoPapel = z.object({ papel: z.enum(PAPEIS_CONVIDAVEIS) }).openapi("DadosDoPapel");
export const esquemaConvite = z
  .object({ codigo: z.string(), papel: z.enum(PAPEIS_CONVIDAVEIS), expiraEm: z.string() })
  .openapi("Convite");
export const esquemaListaDeConvites = z.object({ convites: z.array(esquemaConvite) }).openapi("ListaDeConvites");
export const esquemaConsultaDeConvite = z
  .object({ familiaNome: z.string(), papel: z.enum(PAPEIS_CONVIDAVEIS), expiraEm: z.string() })
  .openapi("ConsultaDeConvite");
export const esquemaDadosDoCadastro = z
  .object({
    email: z.email().max(254),
    senha: z.string().min(TAMANHO_MINIMO_DA_SENHA).max(128),
    codigo: esquemaCodigoDoConvite,
  })
  .openapi("DadosDoCadastro");
export const esquemaRespostaDoCadastro = z.object({ usuario: esquemaUsuario, familia: esquemaFamilia }).openapi("RespostaDoCadastro");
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
  .object({ id: z.string(), nome: z.string(), tipo: z.enum(TIPOS_DE_LANCAMENTO), essencial: z.boolean(), sistema: z.boolean() })
  .openapi("Categoria");
export const esquemaListaDeCategorias = z.object({ categorias: z.array(esquemaCategoria) }).openapi("ListaDeCategorias");

export const esquemaLancamento = z
  .object({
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
    valorEstimado: z.boolean(),
  })
  .openapi("Lancamento");
export const esquemaListaDeLancamentos = z.object({ lancamentos: z.array(esquemaLancamento) }).openapi("ListaDeLancamentos");
export const esquemaDadosDoLancamento = z
  .object({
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
    titulo: esquemaTextoCurto.nullable().optional(),
    valorCentavos: esquemaCentavos.optional(),
    categoriaId: esquemaIdentificador.optional(),
    contaId: esquemaIdentificador.nullable().optional(),
    observacao: esquemaObservacao.nullable().optional(),
  })
  .refine((alteracoes) => Object.keys(alteracoes).length > 0, "Informe ao menos um campo para alterar")
  .openapi("AlteracoesDoLancamento");
export const esquemaDadosDoPagamento = z
  .object({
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
export const esquemaResumo = z
  .object({
    hoje: z.string(),
    saldoTotalCentavos: z.number().int(),
    contas: z.array(esquemaConta),
    vencidos: z.object({ quantidade: z.number().int(), totalCentavos: z.number().int() }),
    aPagarNosProximosDiasCentavos: z.number().int(),
    aReceberNosProximosDiasCentavos: z.number().int(),
    proximosVencimentos: z.array(esquemaLancamento),
  })
  .openapi("Resumo");
