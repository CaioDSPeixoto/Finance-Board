import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
    onSuccess: (resposta) => {
      clienteDeConsultas.clear();
      clienteDeConsultas.setQueryData(CHAVE_DO_USUARIO, resposta.usuario);
    },
  });
}

export function useSair() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: () => chamarApi<void>({ caminho: "/api/auth/sair", metodo: "POST" }),
    onSuccess: () => {
      clienteDeConsultas.clear();
      clienteDeConsultas.setQueryData(CHAVE_DO_USUARIO, null);
    },
  });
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
