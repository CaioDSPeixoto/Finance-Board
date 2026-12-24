import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { esquemaConsultaDeConvite, esquemaFamilia, esquemaParametrosDoConvite } from "../esquemas-financeiro.ts";
import { JANELA_DO_LIMITE_PUBLICO_EM_MINUTOS, LIMITE_DE_TENTATIVAS_PUBLICAS_POR_HORA } from "../dominio/tipos.ts";
import { obterOrigemDaRequisicao, type AmbienteDaRequisicao } from "../middlewares.ts";
import { aceitarConvite, consultarConvite } from "../servicos/convites.ts";
import { exigirDentroDoLimite } from "../servicos/limiteDeTentativas.ts";
import { respostaDeErro, respostasPadrao } from "./comum.ts";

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
    return contexto.json(await aceitarConvite({ codigo, uid, email }), 200);
  });
