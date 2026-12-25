import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  esquemaCabecalhoDeIdempotencia,
  esquemaConta,
  esquemaConvite,
  esquemaDadosDaExclusaoDaFamilia,
  esquemaDadosDasNotificacoesDoMembro,
  esquemaDadosDoConviteDaFamilia,
  esquemaDadosDoPapel,
  esquemaListaDeConvites,
  esquemaListaDeMembros,
  esquemaMembro,
  esquemaParametrosDoConviteDaFamilia,
  esquemaParametrosDoMembro,
  esquemaDadosDaConta,
  esquemaDadosDaExclusaoDaConta,
  esquemaDadosDoNomeDaConta,
  esquemaParametrosDaConta,
  esquemaDadosDaFamilia,
  esquemaDadosDoNomeDaFamilia,
  esquemaFamilia,
  esquemaListaDeCategorias,
  esquemaListaDeSugestoesDeDescricao,
  esquemaListaDeNotificacoes,
  esquemaListaDeContas,
  esquemaListaDeFamilias,
  esquemaParametrosDaFamilia,
  esquemaResumo,
  esquemaVersaoDaFamilia,
} from "../esquemas-financeiro.ts";
import type { AmbienteDaRequisicao } from "../middlewares.ts";
import { listarCategorias, listarSugestoesDeDescricao } from "../servicos/categorias.ts";
import { criarConta, excluirConta, listarContas, renomearConta } from "../servicos/contas.ts";
import { cancelarConvite, gerarConvite, listarConvitesAtivos } from "../servicos/convites.ts";
import {
  criarFamilia,
  excluirFamilia,
  listarFamilias,
  listarMembros,
  mudarNotificacoesDoMembro,
  mudarPapelDoMembro,
  obterVersaoDaFamilia,
  removerMembro,
  renomearFamilia,
} from "../servicos/familias.ts";
import { listarNotificacoes } from "../servicos/notificacoes.ts";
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

const rotaRenomearConta = createRoute({
  method: "patch",
  path: "/api/familias/{familiaId}/contas/{contaId}",
  tags: ["Contas"],
  summary: "Muda o nome da conta",
  security: seguranca,
  request: {
    params: esquemaParametrosDaConta,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDoNomeDaConta } } },
  },
  responses: { 200: { description: "Conta renomeada", content: { "application/json": { schema: esquemaConta } } }, ...respostasPadrao },
});

const rotaExcluirConta = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/contas/{contaId}/exclusao",
  tags: ["Contas"],
  summary: "Exclui a conta (só o dono), levando lançamentos, fixos, cartões e o saldo para outra conta",
  security: seguranca,
  request: {
    params: esquemaParametrosDaConta,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDaExclusaoDaConta } } },
  },
  responses: { 204: { description: "Conta excluída" }, 409: respostaDeErro, ...respostasPadrao },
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

const rotaListarSugestoesDeDescricao = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/sugestoes-de-descricao",
  tags: ["Categorias"],
  summary: "Descrições mais usadas nos últimos 90 dias, com a categoria mais usada em cada uma",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia },
  responses: {
    200: { description: "Sugestões", content: { "application/json": { schema: esquemaListaDeSugestoesDeDescricao } } },
    ...respostasPadrao,
  },
});
const rotaListarNotificacoes = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/notificacoes",
  tags: ["Famílias"],
  summary: "Avisos: contas e faturas vencendo em 3 dias ou atrasadas, e cartões com 80% ou mais do limite usado",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia },
  responses: { 200: { description: "Notificações", content: { "application/json": { schema: esquemaListaDeNotificacoes } } }, ...respostasPadrao },
});
const rotaRenomearFamilia = createRoute({
  method: "patch",
  path: "/api/familias/{familiaId}",
  tags: ["Famílias"],
  summary: "Muda o nome da família (só o dono)",
  security: seguranca,
  request: {
    params: esquemaParametrosDaFamilia,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDoNomeDaFamilia } } },
  },
  responses: { 200: { description: "Família renomeada", content: { "application/json": { schema: esquemaFamilia } } }, ...respostasPadrao },
});
const rotaExcluirFamilia = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/exclusao",
  tags: ["Famílias"],
  summary: "Exclui a família (só o dono), confirmando pelo nome",
  security: seguranca,
  request: {
    params: esquemaParametrosDaFamilia,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDaExclusaoDaFamilia } } },
  },
  responses: { 204: { description: "Família excluída" }, ...respostasPadrao },
});

const rotaListarMembros = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/membros",
  tags: ["Famílias"],
  summary: "Membros da família e o papel de cada um",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia },
  responses: { 200: { description: "Membros", content: { "application/json": { schema: esquemaListaDeMembros } } }, ...respostasPadrao },
});

const rotaMudarPapel = createRoute({
  method: "patch",
  path: "/api/familias/{familiaId}/membros/{membroUid}",
  tags: ["Famílias"],
  summary: "Muda o papel de um membro (só o dono)",
  security: seguranca,
  request: {
    params: esquemaParametrosDoMembro,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDoPapel } } },
  },
  responses: { 200: { description: "Membro", content: { "application/json": { schema: esquemaMembro } } }, 409: respostaDeErro, ...respostasPadrao },
});

const rotaMudarNotificacoesDoMembro = createRoute({
  method: "patch",
  path: "/api/familias/{familiaId}/membros/{membroUid}/notificacoes",
  tags: ["Famílias"],
  summary: "Liga ou desliga as notificações de um membro (quem gerencia a família, ou o próprio membro)",
  security: seguranca,
  request: {
    params: esquemaParametrosDoMembro,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDasNotificacoesDoMembro } } },
  },
  responses: { 200: { description: "Membro", content: { "application/json": { schema: esquemaMembro } } }, ...respostasPadrao },
});

const rotaRemoverMembro = createRoute({
  method: "delete",
  path: "/api/familias/{familiaId}/membros/{membroUid}",
  tags: ["Famílias"],
  summary: "Remove um membro (dono) ou sai da família (o próprio membro)",
  security: seguranca,
  request: { params: esquemaParametrosDoMembro },
  responses: { 204: { description: "Removido" }, 409: respostaDeErro, ...respostasPadrao },
});

const rotaGerarConvite = createRoute({
  method: "post",
  path: "/api/familias/{familiaId}/convites",
  tags: ["Convites"],
  summary: "Gera um código de convite de uso único que vale 24 horas (só o dono)",
  security: seguranca,
  request: {
    params: esquemaParametrosDaFamilia,
    body: { required: true, content: { "application/json": { schema: esquemaDadosDoConviteDaFamilia } } },
  },
  responses: { 201: { description: "Convite", content: { "application/json": { schema: esquemaConvite } } }, ...respostasPadrao },
});

const rotaListarConvites = createRoute({
  method: "get",
  path: "/api/familias/{familiaId}/convites",
  tags: ["Convites"],
  summary: "Convites ainda válidos (só o dono)",
  security: seguranca,
  request: { params: esquemaParametrosDaFamilia },
  responses: { 200: { description: "Convites", content: { "application/json": { schema: esquemaListaDeConvites } } }, ...respostasPadrao },
});

const rotaCancelarConvite = createRoute({
  method: "delete",
  path: "/api/familias/{familiaId}/convites/{codigo}",
  tags: ["Convites"],
  summary: "Cancela um convite ainda não usado (só o dono)",
  security: seguranca,
  request: { params: esquemaParametrosDoConviteDaFamilia },
  responses: { 204: { description: "Cancelado" }, ...respostasPadrao },
});

export const rotasDeFamilias = new OpenAPIHono<AmbienteDaRequisicao>()
  .openapi(rotaListarFamilias, async (contexto) => {
    const familias = await listarFamilias({ uid: contexto.get("usuario").uid });
    return contexto.json({ familias }, 200);
  })
  .openapi(rotaCriarFamilia, async (contexto) => {
    const { nome, fuso } = contexto.req.valid("json");
    return contexto.json(await criarFamilia({ uid: contexto.get("usuario").uid, nome, fuso }), 201);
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
  .openapi(rotaRenomearConta, async (contexto) => {
    const { familiaId, contaId } = contexto.req.valid("param");
    const { nome } = contexto.req.valid("json");
    return contexto.json(await renomearConta({ familiaId, uid: contexto.get("usuario").uid, contaId, nome }), 200);
  })
  .openapi(rotaExcluirConta, async (contexto) => {
    const { familiaId, contaId } = contexto.req.valid("param");
    const { contaDestinoId } = contexto.req.valid("json");
    await excluirConta({ familiaId, uid: contexto.get("usuario").uid, contaId, contaDestinoId });
    return contexto.body(null, 204);
  })
  .openapi(rotaListarCategorias, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    return contexto.json({ categorias: await listarCategorias({ familiaId, uid: contexto.get("usuario").uid }) }, 200);
  })
  .openapi(rotaListarSugestoesDeDescricao, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    return contexto.json({ sugestoes: await listarSugestoesDeDescricao({ familiaId, uid: contexto.get("usuario").uid }) }, 200);
  })
  .openapi(rotaListarNotificacoes, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    return contexto.json({ notificacoes: await listarNotificacoes({ familiaId, uid: contexto.get("usuario").uid }) }, 200);
  })
  .openapi(rotaRenomearFamilia, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    const { nome } = contexto.req.valid("json");
    const familia = await renomearFamilia({ familiaId, uid: contexto.get("usuario").uid, nome });
    return contexto.json(familia, 200);
  })
  .openapi(rotaExcluirFamilia, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    const { nome } = contexto.req.valid("json");
    await excluirFamilia({ familiaId, uid: contexto.get("usuario").uid, nomeDeConfirmacao: nome });
    return contexto.body(null, 204);
  })
  .openapi(rotaListarMembros, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    return contexto.json({ membros: await listarMembros({ familiaId, uid: contexto.get("usuario").uid }) }, 200);
  })
  .openapi(rotaMudarPapel, async (contexto) => {
    const { familiaId, membroUid } = contexto.req.valid("param");
    const { papel } = contexto.req.valid("json");
    return contexto.json(await mudarPapelDoMembro({ familiaId, uid: contexto.get("usuario").uid, membroUid, papel }), 200);
  })
  .openapi(rotaMudarNotificacoesDoMembro, async (contexto) => {
    const { familiaId, membroUid } = contexto.req.valid("param");
    const { recebeNotificacoes } = contexto.req.valid("json");
    return contexto.json(await mudarNotificacoesDoMembro({ familiaId, uid: contexto.get("usuario").uid, membroUid, recebeNotificacoes }), 200);
  })
  .openapi(rotaRemoverMembro, async (contexto) => {
    const { familiaId, membroUid } = contexto.req.valid("param");
    await removerMembro({ familiaId, uid: contexto.get("usuario").uid, membroUid });
    return contexto.body(null, 204);
  })
  .openapi(rotaGerarConvite, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    const { papel, recebeNotificacoes } = contexto.req.valid("json");
    return contexto.json(await gerarConvite({ familiaId, uid: contexto.get("usuario").uid, papel, recebeNotificacoes }), 201);
  })
  .openapi(rotaListarConvites, async (contexto) => {
    const { familiaId } = contexto.req.valid("param");
    return contexto.json({ convites: await listarConvitesAtivos({ familiaId, uid: contexto.get("usuario").uid }) }, 200);
  })
  .openapi(rotaCancelarConvite, async (contexto) => {
    const { familiaId, codigo } = contexto.req.valid("param");
    await cancelarConvite({ familiaId, uid: contexto.get("usuario").uid, codigo });
    return contexto.body(null, 204);
  });
