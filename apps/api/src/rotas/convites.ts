import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  esquemaConsultaDeConvite,
  esquemaConviteDoSistema,
  esquemaDadosDoConviteDoSistema,
  esquemaFamilia,
  esquemaListaDeConvitesDoSistema,
  esquemaParametrosDoConvite,
} from "../esquemas-financeiro.ts";
import { JANELA_DO_LIMITE_PUBLICO_EM_MINUTOS, LIMITE_DE_TENTATIVAS_PUBLICAS_POR_HORA } from "../dominio/tipos.ts";
import { obterOrigemDaRequisicao, type AmbienteDaRequisicao } from "../middlewares.ts";
import { aceitarConvite, cancelarConviteDoSistema, consultarConvite, gerarConviteDoSistema, listarConvitesDoSistema } from "../servicos/convites.ts";
import { exigirDentroDoLimite } from "../servicos/limiteDeTentativas.ts";
import { respostaDeErro, respostasPadrao } from "./comum.ts";

const rotaGerarConviteDoSistema = createRoute({
  method: "post",
  path: "/api/convites",
  tags: ["Convites"],
  summary: "Convida uma pessoa para usar o sistema, sem família; exige a permissão de convidar",
  security: [{ cookieDeSessao: [] }],
  request: { body: { required: true, content: { "application/json": { schema: esquemaDadosDoConviteDoSistema } } } },
  responses: { 201: { description: "Convite", content: { "application/json": { schema: esquemaConviteDoSistema } } }, ...respostasPadrao },
});
const rotaListarConvitesDoSistema = createRoute({
  method: "get",
  path: "/api/convites",
  tags: ["Convites"],
  summary: "Convites para o sistema que você gerou e ainda valem",
  security: [{ cookieDeSessao: [] }],
  responses: { 200: { description: "Convites", content: { "application/json": { schema: esquemaListaDeConvitesDoSistema } } }, ...respostasPadrao },
});
const rotaCancelarConviteDoSistema = createRoute({
  method: "delete",
  path: "/api/convites/{codigo}",
  tags: ["Convites"],
  summary: "Cancela um convite para o sistema que você gerou",
  security: [{ cookieDeSessao: [] }],
  request: { params: esquemaParametrosDoConvite },
  responses: { 204: { description: "Convite cancelado" }, ...respostasPadrao },
});
const rotaConsultarConvite = createRoute({
  method: "get",
  path: "/api/convites/{codigo}",
  tags: ["Convites"],
  summary: "Mostra para qual família é o convite; não exige login",
  request: { params: esquemaParametrosDoConvite },
  responses: {
    200: { description: "Convite válido", content: { "application/json": { schema: esquemaConsultaDeConvite } } },
    400: respostaDeErro,
    404: respostaDeErro,
    429: respostaDeErro,
  },
});

const rotaAceitarConvite = createRoute({
  method: "post",
  path: "/api/convites/{codigo}/aceite",
  tags: ["Convites"],
  summary: "Usa o convite: o usuário da sessão entra na família e o código deixa de valer",
  security: [{ cookieDeSessao: [] }],
  request: { params: esquemaParametrosDoConvite },
  responses: {
    200: { description: "Família em que o usuário entrou", content: { "application/json": { schema: esquemaFamilia } } },
    409: respostaDeErro,
    ...respostasPadrao,
  },
});

export const rotasDeConvites = new OpenAPIHono<AmbienteDaRequisicao>()
  .openapi(rotaGerarConviteDoSistema, async (contexto) => {
    const { uid, email } = contexto.get("usuario");
    const { podeConvidar } = contexto.req.valid("json");
    return contexto.json(await gerarConviteDoSistema({ uid, email, podeConvidar }), 201);
  })
  .openapi(rotaListarConvitesDoSistema, async (contexto) => contexto.json({ convites: await listarConvitesDoSistema({ uid: contexto.get("usuario").uid }) }, 200))
  .openapi(rotaCancelarConviteDoSistema, async (contexto) => {
    const { codigo } = contexto.req.valid("param");
    await cancelarConviteDoSistema({ uid: contexto.get("usuario").uid, codigo });
    return contexto.body(null, 204);
  })
  .openapi(rotaConsultarConvite, async (contexto) => {
    const { codigo } = contexto.req.valid("param");
    await exigirDentroDoLimite({
      acao: "convite_publico",
      origem: obterOrigemDaRequisicao({ cabecalho: (nome) => contexto.req.header(nome) }),
      maximo: LIMITE_DE_TENTATIVAS_PUBLICAS_POR_HORA,
      janelaEmMinutos: JANELA_DO_LIMITE_PUBLICO_EM_MINUTOS,
    });
    return contexto.json(await consultarConvite({ codigo }), 200);
  })
  .openapi(rotaAceitarConvite, async (contexto) => {
    const { codigo } = contexto.req.valid("param");
    const { uid, email } = contexto.get("usuario");
    return contexto.json(await aceitarConvite({ codigo, uid, email, chavesDaContaNova: null }), 200);
  });
