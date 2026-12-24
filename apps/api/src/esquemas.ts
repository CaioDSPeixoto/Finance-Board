import { z } from "@hono/zod-openapi";

export const esquemaUsuario = z
  .object({
    uid: z.string(),
    email: z.string(),
    emailVerificado: z.boolean(),
  })
  .openapi("Usuario");

export const esquemaDadosDeEntrada = z
  .object({
    email: z.email().max(254),
    senha: z.string().min(1).max(128),
  })
  .openapi("DadosDeEntrada");

export const esquemaRespostaDeUsuario = z.object({ usuario: esquemaUsuario }).openapi("RespostaDeUsuario");

export const esquemaErro = z
  .object({
    codigo: z.string(),
    mensagem: z.string(),
    campos: z.record(z.string(), z.array(z.string())).optional(),
  })
  .openapi("Erro");
