import { hashKey, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { chamarApi, ErroDaApi } from "./cliente";
import type { components } from "./tipos-gerados";

export type Usuario = components["schemas"]["Usuario"];
type RespostaDeUsuario = components["schemas"]["RespostaDeUsuario"];
type DadosDeEntrada = components["schemas"]["DadosDeEntrada"];
type DadosDoCadastro = components["schemas"]["DadosDoCadastro"];
type RespostaDoCadastro = components["schemas"]["RespostaDoCadastro"];
type Familia = components["schemas"]["Familia"];
type ConsultaDeConvite = components["schemas"]["ConsultaDeConvite"];

const CHAVE_DO_USUARIO = ["usuario"] as const;
const CHAVE_DA_CONSULTA_DE_CONVITE = "convite";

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

export function useCadastrar() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (dados: DadosDoCadastro) => chamarApi<RespostaDoCadastro>({ caminho: "/api/auth/cadastrar", metodo: "POST", corpo: dados }),
    onSuccess: (resposta) => trocarUsuarioDaSessao({ clienteDeConsultas, usuario: resposta.usuario }),
  });
}
export function useConsultaDeConvite({ codigo }: { codigo: string }) {
  return useQuery({
    queryKey: [CHAVE_DA_CONSULTA_DE_CONVITE, codigo],
    queryFn: () => chamarApi<ConsultaDeConvite>({ caminho: `/api/convites/${encodeURIComponent(codigo)}`, metodo: "GET" }),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}
export function useAceitarConvite() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: ({ codigo }: { codigo: string }) => chamarApi<Familia>({ caminho: `/api/convites/${encodeURIComponent(codigo)}/aceite`, metodo: "POST" }),
    onSuccess: (familia) => {
      clienteDeConsultas.setQueryData<Familia[]>(["familias"], (familias) =>
        familias && !familias.some((item) => item.id === familia.id) ? [...familias, familia] : familias,
      );
      void clienteDeConsultas.invalidateQueries({ queryKey: ["familias"] });
    },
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
  clienteDeConsultas.removeQueries({ predicate: (consulta) => consulta.queryHash !== hashDoUsuario && consulta.queryKey[0] !== CHAVE_DA_CONSULTA_DE_CONVITE });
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
