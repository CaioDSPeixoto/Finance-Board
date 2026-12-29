import { gerirCartao, impactoCartao, pedidoCartao } from "../servicos/gestaoCartoes.ts";
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  esquemaAlteracoesDoCartao,
  esquemaCabecalhoDeIdempotencia,
  esquemaCartao,
  esquemaConsultaDoMes,
  esquemaDadosDaCompra,
  esquemaDadosDoCartao,
  esquemaDadosDoEstorno,
  esquemaDadosDoPagamentoDaFatura,
  esquemaDetalheDaFatura,
  esquemaFatura,
  esquemaListaDeCartoes,
  esquemaListaDeFaturas,
  esquemaListaDeItensDaFatura,
  esquemaParametrosDaCompra,
  esquemaParametrosDaFamilia,
  esquemaParametrosDaFatura,
  esquemaParametrosDoCartao,
  esquemaParametrosDoPagamentoDaFatura,
  esquemaResultadoDoPagamentoDaFatura,
} from "../esquemas-financeiro.ts";
import type { AmbienteDaRequisicao } from "../middlewares.ts";
import {
  criarCartao,
  editarCartao,
  estornarPagamentoDaFatura,
  excluirCompra,
  listarCartoes,
  listarFaturasDoMes,
  obterFatura,
  pagarFatura,
  registrarCompra,
} from "../servicos/cartoes.ts";
import { respostaDeErro, respostasPadrao } from "./comum.ts";

const seguranca = [{ cookieDeSessao: [] }];
const corpoJson = <T,>(schema: T) => ({ required: true, content: { "application/json": { schema } } });
const respostaJson = <T,>({ descricao, schema }: { descricao: string; schema: T }) => ({
  description: descricao,
  content: { "application/json": { schema } },
});

const rotaListarCartoes = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/cartoes",
  tags: ["Cartões"],
  summary: "Cartões com o uso do limite, a fatura atual e a próxima a pagar",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia },
  responses: { 200: respostaJson({ descricao: "Cartões", schema: esquemaListaDeCartoes }), ...respostasPadrao },
});

const rotaCriarCartao = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/cartoes",
  tags: ["Cartões"],
  summary: "Cadastra um cartão de crédito",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia, headers: esquemaCabecalhoDeIdempotencia, body: corpoJson(esquemaDadosDoCartao) },
  responses: { 201: respostaJson({ descricao: "Cartão criado", schema: esquemaCartao }), ...respostasPadrao },
});

const rotaEditarCartao = createRoute({
  method: "patch",
  path: "/api/familias/{familiaId}/cartoes/{cartaoId}",
  tags: ["Cartões"],
  summary: "Altera nome, titular, limite ou conta de pagamento",
  security: seguranca,
  request: { params: esquemaParametrosDoCartao, body: corpoJson(esquemaAlteracoesDoCartao) },
  responses: { 200: respostaJson({ descricao: "Cartão alterado", schema: esquemaCartao }), ...respostasPadrao },
});

const rotaRegistrarCompra = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/cartoes/{cartaoId}/compras",
  tags: ["Cartões"],
  summary: "Registra uma compra no cartão, à vista ou parcelada; cada parcela cai na fatura do seu mês",
  security: seguranca,
  request: { params: esquemaParametrosDoCartao, headers: esquemaCabecalhoDeIdempotencia, body: corpoJson(esquemaDadosDaCompra) },
  responses: { 201: respostaJson({ descricao: "Parcelas criadas", schema: esquemaListaDeItensDaFatura }), ...respostasPadrao },
});

const rotaExcluirCompra = createRoute({
  method: "delete",
  path: "/api/familias/{familiaId}/cartoes/{cartaoId}/compras/{compraId}",
  tags: ["Cartões"],
  summary: "Exclui todas as parcelas de uma compra; só o dono e só sem pagamento nas faturas",
  security: seguranca,
  request: { params: esquemaParametrosDaCompra },
  responses: { 204: { description: "Excluída" }, 409: respostaDeErro, ...respostasPadrao },
});

const rotaObterFatura = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/cartoes/{cartaoId}/faturas/{mes}",
  tags: ["Cartões"],
  summary: "Fatura do mês de fechamento, com itens e pagamentos",
  security: seguranca,
  request: { params: esquemaParametrosDaFatura },
  responses: { 200: respostaJson({ descricao: "Fatura", schema: esquemaDetalheDaFatura }), ...respostasPadrao },
});

const rotaPagarFatura = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/cartoes/{cartaoId}/faturas/{mes}/pagamentos",
  tags: ["Cartões"],
  summary: "Paga a fatura toda ou uma parte dela",
  security: seguranca,
  request: { params: esquemaParametrosDaFatura, headers: esquemaCabecalhoDeIdempotencia, body: corpoJson(esquemaDadosDoPagamentoDaFatura) },
  responses: {
    201: respostaJson({ descricao: "Fatura com o pagamento aplicado", schema: esquemaResultadoDoPagamentoDaFatura }),
    409: respostaDeErro,
    ...respostasPadrao,
  },
});

const rotaEstornarPagamentoDaFatura = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/cartoes/{cartaoId}/faturas/{mes}/pagamentos/{pagamentoId}/estorno",
  tags: ["Cartões"],
  summary: "Desfaz um pagamento de fatura, com os juros, o crédito ou o restante que ele gerou",
  security: seguranca,
  request: { params: esquemaParametrosDoPagamentoDaFatura, body: corpoJson(esquemaDadosDoEstorno) },
  responses: { 201: respostaJson({ descricao: "Fatura sem o pagamento", schema: esquemaFatura }), 409: respostaDeErro, ...respostasPadrao },
});

const rotaListarFaturasDoMes = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/faturas",
  tags: ["Cartões"],
  summary: "Faturas de todos os cartões com vencimento no mês",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia, query: esquemaConsultaDoMes },
  responses: { 200: respostaJson({ descricao: "Faturas", schema: esquemaListaDeFaturas }), ...respostasPadrao },
});

export const rotasDeCartoes = new OpenAPIHono<AmbienteDaRequisicao>()
  .openapi(createRoute({
    method:"post", path:"/api/familias/{familiaId}/cartoes/{cartaoId}/gestao",
    security:seguranca,tags:["Cartões"],summary:"Arquivar, reativar ou conferir e excluir um cartão",
    request:{params:esquemaParametrosDoCartao,body:corpoJson(pedidoCartao)},
    responses:{200:respostaJson({descricao:"Impacto da exclusão ou confirmação",schema:impactoCartao.nullable()}),...respostasPadrao},
  }),async c=>{
    const {familiaId,cartaoId}=c.req.valid("param");
    return c.json(await gerirCartao(familiaId,cartaoId,c.get("usuario"),c.req.valid("json")),200);
  })
  .openapi(rotaListarCartoes, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    const cartoes = await listarCartoes({ familiaId, uid: contexto.get("usuario").uid });
    return contexto.json({ cartoes }, 200);
  })
  .openapi(rotaCriarCartao, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    const dados = contexto.req.valid("json");
    const cartao = await criarCartao({
      familiaId,
      uid: contexto.get("usuario").uid,
      dados: {
        nome: dados.nome,
        titular: dados.titular,
        tetoMensalCentavos: dados.tetoMensalCentavos,
        emissor: dados.emissor,
        bandeira: dados.bandeira,
        limiteCentavos: dados.limiteCentavos,
        limiteJaUsadoCentavos: dados.limiteJaUsadoCentavos,
        diaDeFechamento: dados.diaDeFechamento,
        diaDeVencimento: dados.diaDeVencimento,
        contaId: dados.contaId,
      },
      chaveDeIdempotencia: contexto.req.valid("header")["idempotency-key"],
    });
    return contexto.json(cartao, 201);
  })
  .openapi(rotaEditarCartao, async (contexto) => {
    const { familiaId, cartaoId } = contexto.req.valid("param");
    const cartao = await editarCartao({ familiaId, uid: contexto.get("usuario").uid, cartaoId, alteracoes: contexto.req.valid("json") });
    return contexto.json(cartao, 200);
  })
  .openapi(rotaRegistrarCompra, async (contexto) => {
    const { familiaId, cartaoId } = contexto.req.valid("param");
    const dados = contexto.req.valid("json");
    const itens = await registrarCompra({
      lote: contexto.req.valid("json").lote,
      familiaId,
      uid: contexto.get("usuario").uid,
      cartaoId,
      dados: {
        titulo: dados.titulo ?? null,
        valorCentavos: dados.valorCentavos,
        data: dados.data,
        parcelas: dados.parcelas,
        referenciaOfx: dados.lote ? dados.referenciaOfx : undefined,
        lancamentoId: dados.lancamentoId,
        abertoEsperadoCentavos: dados.abertoEsperadoCentavos,
        saldoAnteriorMes: dados.saldoAnteriorMes,
        primeiroFechamento: dados.primeiroFechamento,
        saldoFaturaEsperadoCentavos: dados.saldoFaturaEsperadoCentavos,
        parcelasPagas: dados.parcelasPagas,
        assinaturaId: dados.assinaturaId,
        categoriaId: dados.categoriaId,
      },
      chaveDeIdempotencia: contexto.req.valid("header")["idempotency-key"],
    });
    return contexto.json({ itens }, 201);
  })
  .openapi(rotaExcluirCompra, async (contexto) => {
    const { familiaId, cartaoId, compraId } = contexto.req.valid("param");
    await excluirCompra({ familiaId, uid: contexto.get("usuario").uid, cartaoId, compraId });
    return contexto.body(null, 204);
  })
  .openapi(rotaObterFatura, async (contexto) => {
    const { familiaId, cartaoId, mes } = contexto.req.valid("param");
    const detalhe = await obterFatura({ familiaId, uid: contexto.get("usuario").uid, cartaoId, mes });
    return contexto.json(detalhe, 200);
  })
  .openapi(rotaPagarFatura, async (contexto) => {
    const { familiaId, cartaoId, mes } = contexto.req.valid("param");
    const { abertoEsperadoCentavos, valorCentavos, data, contaId, modo, confirmarDiferenca, excedenteLiberaLimite } = contexto.req.valid("json");
    const resultado = await pagarFatura({
      familiaId,
      uid: contexto.get("usuario").uid,
      cartaoId,
      mes,
      valorCentavos,
      data,
      contaId,
      modo,
      abertoEsperadoCentavos, confirmarDiferenca, excedenteLiberaLimite: excedenteLiberaLimite === true,
      chaveDeIdempotencia: contexto.req.valid("header")["idempotency-key"],
    });
    return contexto.json(resultado, 201);
  })
  .openapi(rotaEstornarPagamentoDaFatura, async (contexto) => {
    const { familiaId, cartaoId, mes, pagamentoId } = contexto.req.valid("param");
    const { data } = contexto.req.valid("json");
    const fatura = await estornarPagamentoDaFatura({ familiaId, uid: contexto.get("usuario").uid, cartaoId, mes, pagamentoId, data });
    return contexto.json(fatura, 201);
  })
  .openapi(rotaListarFaturasDoMes, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    const { mes } = contexto.req.valid("query");
    const faturas = await listarFaturasDoMes({ familiaId, uid: contexto.get("usuario").uid, mes });
    return contexto.json({ faturas }, 200);
  });
