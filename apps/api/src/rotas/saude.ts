import { VERSAO } from "../versao.ts";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import type { AmbienteDaRequisicao } from "../middlewares.ts";

const rotaDeSaude = createRoute({
  method: "get",
  path: "/api/saude",
  tags: ["Sistema"],
  summary: "Informa se a API está no ar",
  responses: {
    200: {
      description: "API no ar",
      content: { "application/json": { schema: z.object({ versao: z.string(), status: z.literal("ok") }) } },
    },
  },
});

export const rotasDeSaude = new OpenAPIHono<AmbienteDaRequisicao>().openapi(rotaDeSaude, (contexto) =>
  contexto.json({ versao: VERSAO, status: "ok" as const }, 200),
);
