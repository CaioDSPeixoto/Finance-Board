import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  esquemaAlteracoesDoLancamento,
  esquemaCabecalhoDeIdempotencia,
  esquemaConsultaDoMes,
  esquemaDadosDoAdiamento,
  esquemaDadosDoEstorno,
  esquemaDadosDoLancamento,
  esquemaDadosDoPagamento,
  esquemaLancamento,
  esquemaListaDeLancamentos,
  esquemaListaDePagamentos,
  esquemaParametrosDaFamilia,
  esquemaParametrosDoLancamento,
  esquemaParametrosDoPagamento,
} from "../esquemas-financeiro.ts";
import type { AmbienteDaRequisicao } from "../middlewares.ts";
import {
  adiarLancamento,
  criarLancamento,
  editarLancamento,
  estornarPagamento,
  excluirLancamento,
  listarLancamentosDoMes,
  listarPagamentosDoLancamento,
  pagarLancamento,
} from "../servicos/lancamentos.ts";
import { respostaDeErro, respostasPadrao } from "./comum.ts";

const seguranca = [{ cookieDeSessao: [] }];
const respostaDeLancamento = (descricao: string) => ({
  description: descricao,
  content: { "application/json": { schema: esquemaLancamento } },
});

const rotaListarLancamentos = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/lancamentos",
  tags: ["Lançamentos"],
  summary: "Lançamentos com vencimento no mês",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia, query: esquemaConsultaDoMes },
  responses: {
    200: { description: "Lançamentos", content: { "application/json": { schema: esquemaListaDeLancamentos } } },
    ...respostasPadrao,
  },
});

const rotaCriarLancamento = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/lancamentos",
  tags: ["Lançamentos"],
  summary: "Cria uma conta a pagar ou a receber",
  security: seguranca,
  request: {
    params: esquemaParametrosDaFamilia,
    headers: esquemaCabecalhoDeIdempotencia,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDoLancamento } } },
  },
  responses: { 201: respostaDeLancamento("Lançamento criado"), ...respostasPadrao },
});

const rotaEditarLancamento = createRoute({
  method: "patch",
  path: "/api/familias/{familiaId}/lancamentos/{lancamentoId}",
  tags: ["Lançamentos"],
  summary: "Altera título, valor, categoria, conta ou observação",
  security: seguranca,
  request: {
    params: esquemaParametrosDoLancamento,
    body: { required: true, content: { "application/json": { schema: esquemaAlteracoesDoLancamento } } },
  },
  responses: { 200: respostaDeLancamento("Lançamento alterado"), 409: respostaDeErro, ...respostasPadrao },
});

const rotaExcluirLancamento = createRoute({
  method: "delete",
  path: "/api/familias/{familiaId}/lancamentos/{lancamentoId}",
  tags: ["Lançamentos"],
  summary: "Exclui (de forma lógica) um lançamento sem pagamentos; só o dono",
  security: seguranca,
  request: { params: esquemaParametrosDoLancamento },
  responses: { 204: { description: "Excluído" }, 409: respostaDeErro, ...respostasPadrao },
});

const rotaPagarLancamento = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/lancamentos/{lancamentoId}/pagamentos",
  tags: ["Lançamentos"],
  summary: "Registra um pagamento (total ou parcial)",
  security: seguranca,
  request: {
    params: esquemaParametrosDoLancamento,
    headers: esquemaCabecalhoDeIdempotencia,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDoPagamento } } },
  },
  responses: { 201: respostaDeLancamento("Lançamento com o pagamento aplicado"), 409: respostaDeErro, ...respostasPadrao },
});

const rotaListarPagamentos = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/lancamentos/{lancamentoId}/pagamentos",
  tags: ["Lançamentos"],
  summary: "Pagamentos e estornos do lançamento",
  security: seguranca,
  request: { params: esquemaParametrosDoLancamento },
  responses: { 200: { description: "Pagamentos", content: { "application/json": { schema: esquemaListaDePagamentos } } }, ...respostasPadrao },
});

const rotaEstornarPagamento = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/lancamentos/{lancamentoId}/pagamentos/{pagamentoId}/estorno",
  tags: ["Lançamentos"],
  summary: "Estorna um pagamento sem apagá-lo",
  security: seguranca,
  request: {
    params: esquemaParametrosDoPagamento,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDoEstorno } } },
  },
  responses: { 201: respostaDeLancamento("Lançamento com o estorno aplicado"), 409: respostaDeErro, ...respostasPadrao },
});

const rotaAdiarLancamento = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/lancamentos/{lancamentoId}/adiamento",
  tags: ["Lançamentos"],
  summary: "Muda o vencimento de um lançamento em aberto",
  security: seguranca,
  request: {
    params: esquemaParametrosDoLancamento,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDoAdiamento } } },
  },
  responses: { 200: respostaDeLancamento("Lançamento adiado"), 409: respostaDeErro, ...respostasPadrao },
});

export const rotasDeLancamentos = new OpenAPIHono<AmbienteDaRequisicao>()
  .openapi(rotaListarLancamentos, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    const { mes } = contexto.req.valid("query");
    const lancamentos = await listarLancamentosDoMes({ familiaId, uid: contexto.get("usuario").uid, mes });
    return contexto.json({ lancamentos }, 200);
  })
  .openapi(rotaCriarLancamento, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    const dados = contexto.req.valid("json");
    const lancamento = await criarLancamento({
      lote: contexto.req.valid("json").lote,
      familiaId,
      uid: contexto.get("usuario").uid,
      dados: {
        tipo: dados.tipo,
        pagamentoEm: dados.pagamentoEm,
        titulo: dados.titulo ?? null,
        valorCentavos: dados.valorCentavos,
        vencimento: dados.vencimento,
        categoriaId: dados.categoriaId,
        contaId: dados.contaId,
        observacao: dados.observacao,
      },
      chaveDeIdempotencia: contexto.req.valid("header")["idempotency-key"],
    });
    return contexto.json(lancamento, 201);
  })
  .openapi(rotaEditarLancamento, async (contexto) => {
    const { familiaId, lancamentoId } = contexto.req.valid("param");
    const lancamento = await editarLancamento({
      familiaId,
      uid: contexto.get("usuario").uid,
      lancamentoId,
      alteracoes: contexto.req.valid("json"),
    });
    return contexto.json(lancamento, 200);
  })
  .openapi(rotaExcluirLancamento, async (contexto) => {
    const { familiaId, lancamentoId } = contexto.req.valid("param");
    await excluirLancamento({ familiaId, uid: contexto.get("usuario").uid, lancamentoId });
    return contexto.body(null, 204);
  })
  .openapi(rotaPagarLancamento, async (contexto) => {
    const { familiaId, lancamentoId } = contexto.req.valid("param");
    const { valorCentavos, valorReal, data, contaId, revisao } = contexto.req.valid("json");
    const lancamento = await pagarLancamento({
      lote: contexto.req.valid("json").lote,
      revisao,
      familiaId,
      uid: contexto.get("usuario").uid,
      lancamentoId,
      valorCentavos,
      valorReal,
      data,
      contaId,
      chaveDeIdempotencia: contexto.req.valid("header")["idempotency-key"],
    });
    return contexto.json(lancamento, 201);
  })
  .openapi(rotaListarPagamentos, async (contexto) => {
    const { familiaId, lancamentoId } = contexto.req.valid("param");
    const pagamentos = await listarPagamentosDoLancamento({ familiaId, uid: contexto.get("usuario").uid, lancamentoId });
    return contexto.json({ pagamentos }, 200);
  })
  .openapi(rotaEstornarPagamento, async (contexto) => {
    const { familiaId, lancamentoId, pagamentoId } = contexto.req.valid("param");
    const { data } = contexto.req.valid("json");
    const lancamento = await estornarPagamento({ familiaId, uid: contexto.get("usuario").uid, lancamentoId, pagamentoId, data });
    return contexto.json(lancamento, 201);
  })
  .openapi(rotaAdiarLancamento, async (contexto) => {
    const { familiaId, lancamentoId } = contexto.req.valid("param");
    const { vencimento } = contexto.req.valid("json");
    const lancamento = await adiarLancamento({ familiaId, uid: contexto.get("usuario").uid, lancamentoId, vencimento });
    return contexto.json(lancamento, 200);
  });
