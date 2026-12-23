import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  esquemaCabecalhoDeIdempotencia,
  esquemaConta,
  esquemaDadosDaConta,
  esquemaDadosDaFamilia,
  esquemaFamilia,
  esquemaListaDeCategorias,
  esquemaListaDeContas,
  esquemaListaDeFamilias,
  esquemaParametrosDaFamilia,
  esquemaResumo,
  esquemaVersaoDaFamilia,
} from "../esquemas-financeiro.ts";
import type { AmbienteDaRequisicao } from "../middlewares.ts";
import { listarCategorias } from "../servicos/categorias.ts";
import { criarConta, listarContas } from "../servicos/contas.ts";
import { criarFamilia, listarFamilias, obterVersaoDaFamilia } from "../servicos/familias.ts";
import { obterResumo } from "../servicos/resumo.ts";
import { respostaDeErro, respostasPadrao } from "./comum.ts";

const seguranca = [{ cookieDeSessao: [] }];

const rotaListarFamilias = createRoute({
  method: "get",
  path: "/api/familias",
  tags: ["Famílias"],
  summary: "Famílias do usuário",
  security: seguranca,
  responses: { 200: { description: "Famílias", content: { "application/json": { schema: esquemaListaDeFamilias } } }, 401: respostaDeErro },
});

const rotaCriarFamilia = createRoute({
  method: "post",
  path: "/api/familias",
  tags: ["Famílias"],
  summary: "Cria uma família com as categorias padrão; o criador vira dono",
  security: seguranca,
  request: { body: { required: true, content: { "application/json": { schema: esquemaDadosDaFamilia } } } },
  responses: { 201: { description: "Família criada", content: { "application/json": { schema: esquemaFamilia } } }, 400: respostaDeErro, 401: respostaDeErro },
});

const rotaObterVersao = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/versao",
  tags: ["Famílias"],
  summary: "Contador que muda a cada escrita, para a tela saber quando recarregar",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia },
  responses: { 200: { description: "Versão", content: { "application/json": { schema: esquemaVersaoDaFamilia } } }, ...respostasPadrao },
});

const rotaObterResumo = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/resumo",
  tags: ["Famílias"],
  summary: "Resumo da tela inicial",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia },
  responses: { 200: { description: "Resumo", content: { "application/json": { schema: esquemaResumo } } }, ...respostasPadrao },
});

const rotaListarContas = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/contas",
  tags: ["Contas"],
  summary: "Contas com saldo",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia },
  responses: { 200: { description: "Contas", content: { "application/json": { schema: esquemaListaDeContas } } }, ...respostasPadrao },
});

const rotaCriarConta = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/contas",
  tags: ["Contas"],
  summary: "Cria uma conta",
  security: seguranca,
  request: {
    params: esquemaParametrosDaFamilia,
    headers: esquemaCabecalhoDeIdempotencia,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDaConta } } },
  },
  responses: {
    201: { description: "Conta criada", content: { "application/json": { schema: esquemaConta } } },
    ...respostasPadrao,
  },
});

const rotaListarCategorias = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/categorias",
  tags: ["Categorias"],
  summary: "Categorias",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia },
  responses: { 200: { description: "Categorias", content: { "application/json": { schema: esquemaListaDeCategorias } } }, ...respostasPadrao },
});

export const rotasDeFamilias = new OpenAPIHono<AmbienteDaRequisicao>()
  .openapi(rotaListarFamilias, async (contexto) => {
    const familias = await listarFamilias({ uid: contexto.get("usuario").uid });
    return contexto.json({ familias }, 200);
  })
  .openapi(rotaCriarFamilia, async (contexto) => {
    const { uid, email } = contexto.get("usuario");
    const { nome, fuso } = contexto.req.valid("json");
    return contexto.json(await criarFamilia({ uid, email, nome, fuso }), 201);
  })
  .openapi(rotaObterVersao, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    return contexto.json({ versao: await obterVersaoDaFamilia({ familiaId, uid: contexto.get("usuario").uid }) }, 200);
  })
  .openapi(rotaObterResumo, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    return contexto.json(await obterResumo({ familiaId, uid: contexto.get("usuario").uid }), 200);
  })
  .openapi(rotaListarContas, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    return contexto.json({ contas: await listarContas({ familiaId, uid: contexto.get("usuario").uid }) }, 200);
  })
  .openapi(rotaCriarConta, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    const { nome, tipo, saldoInicialCentavos } = contexto.req.valid("json");
    const conta = await criarConta({
      familiaId,
      uid: contexto.get("usuario").uid,
      nome,
      tipo,
      saldoInicialCentavos,
      chaveDeIdempotencia: contexto.req.valid("header")["idempotency-key"],
    });
    return contexto.json(conta, 201);
  })
  .openapi(rotaListarCategorias, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    return contexto.json({ categorias: await listarCategorias({ familiaId, uid: contexto.get("usuario").uid }) }, 200);
  });
