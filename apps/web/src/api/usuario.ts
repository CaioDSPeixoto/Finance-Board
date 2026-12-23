import { hashKey, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { chamarApi, ErroDaApi } from "./cliente";
import type { components } from "./tipos-gerados";

export type Usuario = components["schemas"]["Usuario"];
type RespostaDeUsuario = components["schemas"]["RespostaDeUsuario"];
type DadosDeEntrada = components["schemas"]["DadosDeEntrada"];

const CHAVE_DO_USUARIO = ["usuario"] as const;

export function useUsuarioAtual() {
  return useQuery({
    queryKey: CHAVE_DO_USUARIO,
    queryFn: obterUsuarioAtual,
    retry: false,
    staleTime: 60_000,
  });
}

export function useEntrar() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (dados: DadosDeEntrada) =>
      chamarApi<RespostaDeUsuario>({ caminho: "/api/auth/entrar", metodo: "POST", corpo: dados }),
    onSuccess: (resposta) => trocarUsuarioDaSessao({ clienteDeConsultas, usuario: resposta.usuario }),
  });
}

export function useSair() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: () => chamarApi<void>({ caminho: "/api/auth/sair", metodo: "POST" }),
    onSuccess: () => trocarUsuarioDaSessao({ clienteDeConsultas, usuario: null }),
  });
}

export async function trocarUsuarioDaSessao({ clienteDeConsultas, usuario }: { clienteDeConsultas: QueryClient; usuario: Usuario | null }): Promise<void> {
  // clear() desligaria quem observa a consulta do usuário, e a tela não sairia do login.
  const hashDoUsuario = hashKey(CHAVE_DO_USUARIO);
  clienteDeConsultas.removeQueries({ predicate: (consulta) => consulta.queryHash !== hashDoUsuario });
  await clienteDeConsultas.cancelQueries({ queryKey: CHAVE_DO_USUARIO, exact: true });
  clienteDeConsultas.setQueryData(CHAVE_DO_USUARIO, usuario);
}
async function obterUsuarioAtual(): Promise<Usuario | null> {
  try {
    const resposta = await chamarApi<RespostaDeUsuario>({ caminho: "/api/eu", metodo: "GET" });
    return resposta.usuario;
  } catch (erro) {
    if (erro instanceof ErroDaApi && erro.status === 401) return null;
    throw erro;
  }
}
