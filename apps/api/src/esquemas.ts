import { z } from "@hono/zod-openapi";
import { CORES_DE_DESTAQUE, RESPONSAVEIS_DA_RECUPERACAO, TAMANHO_MINIMO_DA_SENHA, TAMANHOS_DA_FONTE, TEMAS_DO_APP } from "./dominio/tipos.ts";

export const esquemaUsuario = z
  .object({
    uid: z.string(),
    email: z.string(),
    emailVerificado: z.boolean(),
    ehAdministrador: z.boolean(),
    podeConvidar: z.boolean().openapi({ description: "Pode convidar pessoas novas para o sistema" }),
    responsavelDaRecuperacao: z.enum(RESPONSAVEIS_DA_RECUPERACAO).nullable().openapi({ description: "De quem é o nome usado para recuperar a conta; nulo quando ainda não foi configurado" }),
  })
  .openapi("Usuario");
export const esquemaRecuperacao = z
  .object({ responsavel: z.enum(RESPONSAVEIS_DA_RECUPERACAO), nome: z.string().trim().min(8).max(120) })
  .openapi("Recuperacao");
export const esquemaDadosDaConfiguracaoDaRecuperacao = z
  .object({ senhaAtual: z.string().min(1).max(128), responsavel: z.enum(RESPONSAVEIS_DA_RECUPERACAO), nome: z.string().trim().min(8).max(120) })
  .openapi("DadosDaConfiguracaoDaRecuperacao");
export const esquemaDadosDaRecuperacaoDaConta = z
  .object({
    email: z.email().max(254),
    codigoDoEmail: z.string().min(1).max(2048),
    nomeDoResponsavel: z.string().trim().min(3).max(120),
    novaSenha: z.string().min(TAMANHO_MINIMO_DA_SENHA).max(128),
  })
  .openapi("DadosDaRecuperacaoDaConta");
export const esquemaUsuarioDoSistema = z
  .object({
    uid: z.string(),
    email: z.string(),
    ehAdministrador: z.boolean(),
    podeConvidar: z.boolean(),
    bloqueado: z.boolean(),
    criadoEm: z.string(),
    ultimoAcessoEm: z.string().nullable(),
  })
  .openapi("UsuarioDoSistema");
export const esquemaListaDeUsuariosDoSistema = z.object({ usuarios: z.array(esquemaUsuarioDoSistema) }).openapi("ListaDeUsuariosDoSistema");
export const esquemaAlteracoesDoUsuarioDoSistema = z
  .object({ podeConvidar: z.boolean().optional(), bloqueado: z.boolean().optional() })
  .strict()
  .refine((alteracoes) => Object.keys(alteracoes).length > 0, "Informe ao menos um campo para alterar")
  .openapi("AlteracoesDoUsuarioDoSistema");
export const esquemaParametrosDoUsuarioDoSistema = z.object({ uid: z.string().min(1).max(128).regex(/^[A-Za-z0-9]+$/) });

export const esquemaDadosDeEntrada = z
  .object({
    email: z.email().max(254),
    senha: z.string().min(1).max(128),
  })
  .openapi("DadosDeEntrada");

export const esquemaRespostaDeUsuario = z.object({ usuario: esquemaUsuario }).openapi("RespostaDeUsuario");

export const esquemaPreferencias = z
  .object({
    tema: z.enum(TEMAS_DO_APP),
    corDeDestaque: z.enum(CORES_DE_DESTAQUE),
    tamanhoDaFonte: z.enum(TAMANHOS_DA_FONTE),
    ocultarValores: z.boolean(),
    reduzirAnimacoes: z.boolean(),
    radical: z.boolean().optional(),
    podeVerCodigos: z.boolean().optional(),
  })
  .openapi("Preferencias");
export const esquemaAlteracoesDasPreferencias = esquemaPreferencias
  .omit({ radical: true, podeVerCodigos: true })
  .partial()
  .refine((alteracoes) => Object.keys(alteracoes).length > 0, "Informe ao menos uma preferência")
  .openapi("AlteracoesDasPreferencias");
export const esquemaDadosDaTrocaDeSenha = z
  .object({ senhaAtual: z.string().min(1).max(128), novaSenha: z.string().min(TAMANHO_MINIMO_DA_SENHA).max(128) })
  .refine((dados) => dados.senhaAtual !== dados.novaSenha, { message: "A senha nova precisa ser diferente da atual", path: ["novaSenha"] })
  .openapi("DadosDaTrocaDeSenha");
export const esquemaErro = z
  .object({
    codigo: z.string(),
    mensagem: z.string(),
    campos: z.record(z.string(), z.array(z.string())).optional(),
  })
  .openapi("Erro");
