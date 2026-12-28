import { timingSafeEqual } from "node:crypto";
import { despacharPush } from "./servicos/push.ts";
import { OpenAPIHono, z } from "@hono/zod-openapi";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import { ErroDeConfiguracao, ErroDeNegocio } from "./erros.ts";
import {
  exigirOrigemConfiavel,
  exigirSessaoExcetoRotasPublicas,
  semCacheNoNavegador,
  type AmbienteDaRequisicao,
} from "./middlewares.ts";
import { rotasDeAutenticacao } from "./rotas/autenticacao.ts";
import { rotasDeChamados } from "./rotas/chamados.ts";
import { rotasDeCartoes } from "./rotas/cartoes.ts";
import { rotasDeConvites } from "./rotas/convites.ts";
import { rotasDeFamilias } from "./rotas/familias.ts";
import { rotasDeFixos } from "./rotas/fixos.ts";
import { rotasDeLancamentos } from "./rotas/lancamentos.ts";
import { rotasDeMetas } from "./rotas/metas.ts";
import { rotasDePreferencias } from "./rotas/preferencias.ts";
import { rotasDeSaude } from "./rotas/saude.ts";
import { rotasDeUsuarios } from "./rotas/usuarios.ts";

const TAMANHO_MAXIMO_DO_CORPO_EM_BYTES = 64 * 1024;
const STATUS_QUE_GERAM_AVISO = new Set([403, 429]);

z.config(z.locales.ptBR());

export const app = new OpenAPIHono<AmbienteDaRequisicao>({
  defaultHook: (resultado, contexto) => {
    if (resultado.success) return;
    return contexto.json(
      {
        codigo: "entrada_invalida",
        mensagem: "Dados inválidos.",
        campos: z.flattenError(resultado.error).fieldErrors as Record<string, string[]>,
      },
      400,
    );
  },
});

app.use("*", secureHeaders());
app.use("/api/*", semCacheNoNavegador);
app.use(
  "/api/*",
  (c,next)=>bodyLimit({
    maxSize: c.req.path==="/api/chamados"?480*1024:TAMANHO_MAXIMO_DO_CORPO_EM_BYTES,
    onError: (contexto) => contexto.json({ codigo: "corpo_grande_demais", mensagem: "Requisição grande demais." }, 413),
  })(c,next),
);
app.use("/api/*", exigirOrigemConfiavel);
app.get("/api/cron/push",async c=>{
  if (!process.env.PUSH_MODO) return c.body(null,204);
  const segredo = process.env.CRON_SECRET;
  const recebido = Buffer.from(c.req.header("authorization") ?? "");
  const esperado = Buffer.from("Bearer "+segredo);
  if (!segredo || segredo.length<32 || recebido.length!==esperado.length || !timingSafeEqual(recebido,esperado))
    return c.json({codigo:"nao_autorizado"},401);
  const resultado = await despacharPush();
  return c.json(resultado,resultado.falhas ? 503 : 200);
});
app.use("/api/*", exigirSessaoExcetoRotasPublicas);

app.route("/", rotasDeSaude);
app.route("/", rotasDeAutenticacao);
app.route("/", rotasDeFamilias);
app.route("/", rotasDeLancamentos);
app.route("/", rotasDeFixos);
app.route("/", rotasDeCartoes);
app.route("/", rotasDeChamados);
app.route("/", rotasDeMetas);
app.route("/", rotasDePreferencias);
app.route("/", rotasDeConvites);
app.route("/", rotasDeUsuarios);

app.openAPIRegistry.registerComponent("securitySchemes", "cookieDeSessao", {
  type: "apiKey",
  in: "cookie",
  name: "sessao",
});

app.notFound((contexto) => contexto.json({ codigo: "nao_encontrado", mensagem: "Recurso não encontrado." }, 404));

app.onError((erro, contexto) => {
  if (erro instanceof ErroDeNegocio) {
    if (STATUS_QUE_GERAM_AVISO.has(erro.status) || erro.status >= 500) {
      console.warn(JSON.stringify({ nivel: "aviso", codigo: erro.codigo, status: erro.status }));
    }
    return contexto.json({ codigo: erro.codigo, mensagem: erro.message }, erro.status);
  }
  if (erro instanceof HTTPException) {
    return contexto.json({ codigo: "requisicao_invalida", mensagem: "Requisição inválida." }, erro.status as 400);
  }
  if (erro instanceof ErroDeConfiguracao) {
    console.error(JSON.stringify({ nivel: "erro", tipo: "configuracao", mensagem: erro.message }));
    return contexto.json({ codigo: "servico_indisponivel", mensagem: "Serviço indisponível no momento." }, 500);
  }
  console.error(
    JSON.stringify({
      nivel: "erro",
      tipo: erro.name,
      rota: contexto.req.path.match(/\/(resumo|notificacoes)$/)?.[1],
      origem: /requires an index|index is currently building/i.test(erro.message) ? "indice_firestore" : undefined,
      codigo: (erro as { code?: string | number }).code ?? null,
    }),
  );
  return contexto.json({ codigo: "erro_interno", mensagem: "Erro inesperado." }, 500);
});
