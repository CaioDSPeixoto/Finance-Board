import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  esquemaAlteracoesDoUsuarioDoSistema,
  esquemaListaDeUsuariosDoSistema,
  esquemaParametrosDoUsuarioDoSistema,
  esquemaUsuarioDoSistema,
} from "../esquemas.ts";
import type { AmbienteDaRequisicao } from "../middlewares.ts";
import { alterarUsuarioDoSistema, listarUsuariosDoSistema } from "../servicos/usuarios.ts";
import { respostaDeErro, respostasPadrao } from "./comum.ts";

const seguranca = [{ cookieDeSessao: [] }];

const rotaListarUsuarios = createRoute({
  method: "get",
  path: "/api/usuarios",
  tags: ["Usuários do sistema"],
  summary: "Todas as contas do sistema (só administradores)",
  security: seguranca,
  responses: { 200: { description: "Usuários", content: { "application/json": { schema: esquemaListaDeUsuariosDoSistema } } }, ...respostasPadrao },
});

const rotaAlterarUsuario = createRoute({
  method: "patch",
  path: "/api/usuarios/{uid}",
  tags: ["Usuários do sistema"],
  summary: "Muda a permissão de convidar ou bloqueia a conta (só administradores)",
  security: seguranca,
  request: {
    params: esquemaParametrosDoUsuarioDoSistema,
    body: { required: true, content: { "application/json": { schema: esquemaAlteracoesDoUsuarioDoSistema } } },
  },
  responses: { 200: { description: "Usuário", content: { "application/json": { schema: esquemaUsuarioDoSistema } } }, 409: respostaDeErro, ...respostasPadrao },
});

export const rotasDeUsuarios = new OpenAPIHono<AmbienteDaRequisicao>()
  .openapi(rotaListarUsuarios, async (contexto) => contexto.json({ usuarios: await listarUsuariosDoSistema({ email: contexto.get("usuario").email }) }, 200))
  .openapi(rotaAlterarUsuario, async (contexto) => {
    const { uid } = contexto.req.valid("param");
    return contexto.json(await alterarUsuarioDoSistema({ uid: contexto.get("usuario").uid, email: contexto.get("usuario").email, uidAlvo: uid, alteracoes: contexto.req.valid("json") }), 200);
  });
