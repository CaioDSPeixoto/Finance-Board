import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  esquemaAlteracoesDaMeta,
  esquemaCabecalhoDeIdempotencia,
  esquemaDadosDaMeta,
  esquemaListaDeMetas,
  esquemaMeta,
  esquemaParametrosDaFamilia,
  esquemaParametrosDaMeta,
} from "../esquemas-financeiro.ts";
import type { AmbienteDaRequisicao } from "../middlewares.ts";
import { criarMeta, editarMeta, encerrarMeta, listarMetas } from "../servicos/metas.ts";
import { respostasPadrao } from "./comum.ts";

const seguranca = [{ cookieDeSessao: [] }];
const respostaDeMeta = (descricao: string) => ({ description: descricao, content: { "application/json": { schema: esquemaMeta } } });

const rotaListarMetas = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/metas",
  tags: ["Metas"],
  summary: "Metas com o quanto já foi guardado e o plano do mês atual",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia },
  responses: { 200: { description: "Metas", content: { "application/json": { schema: esquemaListaDeMetas } } }, ...respostasPadrao },
});

const rotaCriarMeta = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/metas",
  tags: ["Metas"],
  summary: "Cria a meta e a conta onde o dinheiro dela fica guardado",
  security: seguranca,
  request: {
    params: esquemaParametrosDaFamilia,
    headers: esquemaCabecalhoDeIdempotencia,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDaMeta } } },
  },
  responses: { 201: respostaDeMeta("Meta criada"), ...respostasPadrao },
});

const rotaEditarMeta = createRoute({
  method: "patch",
  path: "/api/familias/{familiaId}/metas/{metaId}",
  tags: ["Metas"],
  summary: "Altera nome, valor, prazo ou conta de origem; o plano do mês é refeito",
  security: seguranca,
  request: { params: esquemaParametrosDaMeta, body: { required: true, content: { "application/json": { schema: esquemaAlteracoesDaMeta } } } },
  responses: { 200: respostaDeMeta("Meta alterada"), ...respostasPadrao },
});

const rotaEncerrarMeta = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/metas/{metaId}/encerramento",
  tags: ["Metas"],
  summary: "Encerra a meta; o que foi guardado continua na conta dela",
  security: seguranca,
  request: { params: esquemaParametrosDaMeta },
  responses: { 200: respostaDeMeta("Meta encerrada"), ...respostasPadrao },
});

export const rotasDeMetas = new OpenAPIHono<AmbienteDaRequisicao>()
  .openapi(rotaListarMetas, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    return contexto.json({ metas: await listarMetas({ familiaId, uid: contexto.get("usuario").uid }) }, 200);
  })
  .openapi(rotaCriarMeta, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    const dados = contexto.req.valid("json");
    const meta = await criarMeta({
      familiaId,
      uid: contexto.get("usuario").uid,
      dados: {
        regraMensal:dados.regraMensal??null, nome: dados.nome, reservaEmergencia:dados.reservaEmergencia===true,
        valorAlvoCentavos: dados.valorAlvoCentavos,
        prazoMes: dados.prazoMes,
        ...(dados.separarDoSaldo ? { separarDoSaldo:true } : {}),
        jaGuardadoCentavos: dados.jaGuardadoCentavos ?? 0,
        contaOrigemId: dados.contaOrigemId,
      },
      chaveDeIdempotencia: contexto.req.valid("header")["idempotency-key"],
    });
    return contexto.json(meta, 201);
  })
  .openapi(rotaEditarMeta, async (contexto) => {
    const { familiaId, metaId } = contexto.req.valid("param");
    const meta = await editarMeta({ familiaId, uid: contexto.get("usuario").uid, metaId, alteracoes: contexto.req.valid("json") });
    return contexto.json(meta, 200);
  })
  .openapi(rotaEncerrarMeta, async (contexto) => {
    const { familiaId, metaId } = contexto.req.valid("param");
    const meta = await encerrarMeta({ familiaId, uid: contexto.get("usuario").uid, metaId });
    return contexto.json(meta, 200);
  });
