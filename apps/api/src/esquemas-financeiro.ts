import { z } from "@hono/zod-openapi";
import { ehDataValida, ehFusoValido, ehMesValido } from "./dominio/datas.ts";
import {
  PAPEIS_NA_FAMILIA,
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
export const esquemaVersaoDaFamilia = z.object({ versao: z.number().int() }).openapi("VersaoDaFamilia");

export const esquemaConta = z
  .object({
    id: z.string(),
    nome: z.string(),
    tipo: z.enum(TIPOS_DE_CONTA),
    saldoInicialCentavos: z.number().int(),
    saldoCentavos: z.number().int(),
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
