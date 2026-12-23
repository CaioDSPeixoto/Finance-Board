import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  esquemaAlteracoesDoFixo,
  esquemaCabecalhoDeIdempotencia,
  esquemaDadosDoEncerramento,
  esquemaDadosDoFixo,
  esquemaFixo,
  esquemaListaDeFixos,
  esquemaParametrosDaFamilia,
  esquemaParametrosDoFixo,
} from "../esquemas-financeiro.ts";
import type { AmbienteDaRequisicao } from "../middlewares.ts";
import { criarFixo, editarFixo, encerrarFixo, excluirFixo, listarFixos, pausarFixo, retomarFixo } from "../servicos/fixos.ts";
import { respostasPadrao } from "./comum.ts";

const seguranca = [{ cookieDeSessao: [] }];

const respostaDeFixo = (descricao: string) => ({
  description: descricao,
  content: { "application/json": { schema: esquemaFixo } },
});

const rotaListarFixos = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/fixos",
  tags: ["Contas fixas"],
  summary: "Contas e entradas fixas da família",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia },
  responses: {
    200: { description: "Fixos", content: { "application/json": { schema: esquemaListaDeFixos } } },
    ...respostasPadrao,
  },
});

const rotaCriarFixo = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/fixos",
  tags: ["Contas fixas"],
  summary: "Cadastra uma conta ou entrada fixa e gera os próximos 12 meses",
  security: seguranca,
  request: {
    params: esquemaParametrosDaFamilia,
    headers: esquemaCabecalhoDeIdempotencia,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDoFixo } } },
  },
  responses: { 201: respostaDeFixo("Fixo criado"), ...respostasPadrao },
});

const rotaEditarFixo = createRoute({
  method: "patch",
  path: "/api/familias/{familiaId}/fixos/{fixoId}",
  tags: ["Contas fixas"],
  summary: "Altera o fixo e as contas futuras ainda não pagas",
  security: seguranca,
  request: {
    params: esquemaParametrosDoFixo,
    body: { required: true, content: { "application/json": { schema: esquemaAlteracoesDoFixo } } },
  },
  responses: { 200: respostaDeFixo("Fixo alterado"), ...respostasPadrao },
});

const rotaPausarFixo = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/fixos/{fixoId}/pausa",
  tags: ["Contas fixas"],
  summary: "Pausa o fixo e retira as contas futuras ainda não pagas",
  security: seguranca,
  request: { params: esquemaParametrosDoFixo },
  responses: { 200: respostaDeFixo("Fixo pausado"), ...respostasPadrao },
});

const rotaRetomarFixo = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/fixos/{fixoId}/retomada",
  tags: ["Contas fixas"],
  summary: "Retoma o fixo e recria as contas dos próximos meses",
  security: seguranca,
  request: { params: esquemaParametrosDoFixo },
  responses: { 200: respostaDeFixo("Fixo retomado"), ...respostasPadrao },
});

const rotaReabrirFixo = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/fixos/{fixoId}/reabertura",
  tags: ["Contas fixas"],
  summary: "Desfaz o encerramento: tira o último mês e recria as contas dos próximos meses",
  security: seguranca,
  request: { params: esquemaParametrosDoFixo },
  responses: { 200: respostaDeFixo("Fixo reaberto"), ...respostasPadrao },
});

const rotaEncerrarFixo = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/fixos/{fixoId}/encerramento",
  tags: ["Contas fixas"],
  summary: "Define o último mês do fixo e retira as contas depois dele ainda não pagas",
  security: seguranca,
  request: {
    params: esquemaParametrosDoFixo,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDoEncerramento } } },
  },
  responses: { 200: respostaDeFixo("Fixo encerrado"), ...respostasPadrao },
});

const rotaExcluirFixo = createRoute({
  method: "delete",
  path: "/api/familias/{familiaId}/fixos/{fixoId}",
  tags: ["Contas fixas"],
  summary: "Exclui o fixo e retira as contas dele ainda não pagas; só o dono",
  security: seguranca,
  request: { params: esquemaParametrosDoFixo },
  responses: { 204: { description: "Excluído" }, ...respostasPadrao },
});

export const rotasDeFixos = new OpenAPIHono<AmbienteDaRequisicao>()
  .openapi(rotaListarFixos, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    const fixos = await listarFixos({ familiaId, uid: contexto.get("usuario").uid });
    return contexto.json({ fixos }, 200);
  })
  .openapi(rotaCriarFixo, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    const dados = contexto.req.valid("json");
    const fixo = await criarFixo({
      familiaId,
      uid: contexto.get("usuario").uid,
      dados: {
        tipo: dados.tipo,
        titulo: dados.titulo,
        valorCentavos: dados.valorCentavos,
        valorEstimado: dados.valorEstimado,
        categoriaId: dados.categoriaId,
        contaId: dados.contaId,
        diaDoVencimento: dados.diaDoVencimento,
        primeiroMes: dados.primeiroMes,
        ultimoMes: dados.ultimoMes,
      },
      chaveDeIdempotencia: contexto.req.valid("header")["idempotency-key"],
    });
    return contexto.json(fixo, 201);
  })
  .openapi(rotaEditarFixo, async (contexto) => {
    const { familiaId, fixoId } = contexto.req.valid("param");
    const fixo = await editarFixo({ familiaId, uid: contexto.get("usuario").uid, fixoId, alteracoes: contexto.req.valid("json") });
    return contexto.json(fixo, 200);
  })
  .openapi(rotaPausarFixo, async (contexto) => {
    const { familiaId, fixoId } = contexto.req.valid("param");
    const fixo = await pausarFixo({ familiaId, uid: contexto.get("usuario").uid, fixoId });
    return contexto.json(fixo, 200);
  })
  .openapi(rotaRetomarFixo, async (contexto) => {
    const { familiaId, fixoId } = contexto.req.valid("param");
    const fixo = await retomarFixo({ familiaId, uid: contexto.get("usuario").uid, fixoId, reabrir: false });
    return contexto.json(fixo, 200);
  })
  .openapi(rotaReabrirFixo, async (contexto) => {
    const { familiaId, fixoId } = contexto.req.valid("param");
    const fixo = await retomarFixo({ familiaId, uid: contexto.get("usuario").uid, fixoId, reabrir: true });
    return contexto.json(fixo, 200);
  })
  .openapi(rotaEncerrarFixo, async (contexto) => {
    const { familiaId, fixoId } = contexto.req.valid("param");
    const { ultimoMes } = contexto.req.valid("json");
    const fixo = await encerrarFixo({ familiaId, uid: contexto.get("usuario").uid, fixoId, ultimoMes });
    return contexto.json(fixo, 200);
  })
  .openapi(rotaExcluirFixo, async (contexto) => {
    const { familiaId, fixoId } = contexto.req.valid("param");
    await excluirFixo({ familiaId, uid: contexto.get("usuario").uid, fixoId });
    return contexto.body(null, 204);
  });
