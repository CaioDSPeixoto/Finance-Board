import { hashKey, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { restaurarPreferenciasPadrao } from "../tema/aplicarPreferencias";
import { apagarPreferenciasGuardadas, lerPreferenciasGuardadas } from "../utilidades/preferenciasGuardadas";
import { chamarApi, ErroDaApi } from "./cliente";
import type { components } from "./tipos-gerados";

export type Usuario = components["schemas"]["Usuario"];
export type Preferencias = components["schemas"]["Preferencias"];
type AlteracoesDasPreferencias = components["schemas"]["AlteracoesDasPreferencias"];
type DadosDaTrocaDeSenha = components["schemas"]["DadosDaTrocaDeSenha"];
type DadosDaRecuperacaoDaConta = components["schemas"]["DadosDaRecuperacaoDaConta"];
type DadosDaConfiguracaoDaRecuperacao = components["schemas"]["DadosDaConfiguracaoDaRecuperacao"];
type RespostaDeUsuario = components["schemas"]["RespostaDeUsuario"];
type DadosDeEntrada = components["schemas"]["DadosDeEntrada"];
type DadosDoCadastro = components["schemas"]["DadosDoCadastro"];
type RespostaDoCadastro = components["schemas"]["RespostaDoCadastro"];
type Familia = components["schemas"]["Familia"];
type ConsultaDeConvite = components["schemas"]["ConsultaDeConvite"];
export type ConviteDoSistema = components["schemas"]["ConviteDoSistema"];
export type UsuarioDoSistema = components["schemas"]["UsuarioDoSistema"];
type AlteracoesDoUsuarioDoSistema = components["schemas"]["AlteracoesDoUsuarioDoSistema"];

const CHAVE_DO_USUARIO = ["usuario"] as const;
const CHAVE_DA_CONSULTA_DE_CONVITE = "convite";
const CHAVE_DAS_PREFERENCIAS = ["preferencias"] as const;
const CHAVE_DOS_CONVITES_DO_SISTEMA = ["convitesDoSistema"] as const;
const CHAVE_DOS_USUARIOS_DO_SISTEMA = ["usuariosDoSistema"] as const;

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
export function usePreferencias({ ativo }: { ativo: boolean }) {
  return useQuery({
    queryKey: CHAVE_DAS_PREFERENCIAS,
    queryFn: () => chamarApi<Preferencias>({ caminho: "/api/eu/preferencias", metodo: "GET" }),
    enabled: ativo,
    staleTime: 5 * 60_000,
  });
}

export function useValoresOcultos(): boolean {
  const { data: usuario } = useUsuarioAtual();
  const preferencias = usePreferencias({ ativo: Boolean(usuario) });
  return preferencias.data?.ocultarValores ?? lerPreferenciasGuardadas()?.ocultarValores ?? false;
}
export function useSalvarPreferencias() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationKey: CHAVE_DAS_PREFERENCIAS,
    mutationFn: (alteracoes: AlteracoesDasPreferencias) => chamarApi<Preferencias>({ caminho: "/api/eu/preferencias", metodo: "PATCH", corpo: alteracoes }),
    onMutate: async (alteracoes) => {
      await clienteDeConsultas.cancelQueries({ queryKey: CHAVE_DAS_PREFERENCIAS });
      const anteriores = clienteDeConsultas.getQueryData<Preferencias>(CHAVE_DAS_PREFERENCIAS);
      if (anteriores) clienteDeConsultas.setQueryData<Preferencias>(CHAVE_DAS_PREFERENCIAS, { ...anteriores, ...alteracoes });
      return { anteriores };
    },
    onError: () => clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DAS_PREFERENCIAS }),
    onSuccess: (preferencias) => {
      // Com outra alteração a caminho, a resposta desta ainda não a contém.
      if (clienteDeConsultas.isMutating({ mutationKey: CHAVE_DAS_PREFERENCIAS }) === 1) clienteDeConsultas.setQueryData(CHAVE_DAS_PREFERENCIAS, preferencias);
    },
  });
}

export function useConvitesDoSistema() {
  return useQuery({
    queryKey: CHAVE_DOS_CONVITES_DO_SISTEMA,
    queryFn: async () => (await chamarApi<{ convites: ConviteDoSistema[] }>({ caminho: "/api/convites", metodo: "GET" })).convites,
  });
}
export function useGerarConviteDoSistema() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: ({ podeConvidar }: { podeConvidar: boolean }) => chamarApi<ConviteDoSistema>({ caminho: "/api/convites", metodo: "POST", corpo: { podeConvidar } }),
    onSuccess: () => clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DOS_CONVITES_DO_SISTEMA }),
  });
}
export function useCancelarConviteDoSistema() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: ({ codigo }: { codigo: string }) => chamarApi<void>({ caminho: `/api/convites/${encodeURIComponent(codigo)}`, metodo: "DELETE" }),
    onSuccess: () => clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DOS_CONVITES_DO_SISTEMA }),
  });
}
export function useUsuariosDoSistema() {
  return useQuery({
    queryKey: CHAVE_DOS_USUARIOS_DO_SISTEMA,
    queryFn: async () => (await chamarApi<{ usuarios: UsuarioDoSistema[] }>({ caminho: "/api/usuarios", metodo: "GET" })).usuarios,
  });
}
export function useAlterarUsuarioDoSistema() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: ({ uid, alteracoes }: { uid: string; alteracoes: AlteracoesDoUsuarioDoSistema }) =>
      chamarApi<UsuarioDoSistema>({ caminho: `/api/usuarios/${encodeURIComponent(uid)}`, metodo: "PATCH", corpo: alteracoes }),
    onSuccess: (alterado) =>
      clienteDeConsultas.setQueryData<UsuarioDoSistema[]>(CHAVE_DOS_USUARIOS_DO_SISTEMA, (usuarios) => usuarios?.map((usuario) => (usuario.uid === alterado.uid ? alterado : usuario))),
  });
}
export function useRecuperarConta() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (dados: DadosDaRecuperacaoDaConta) => chamarApi<RespostaDeUsuario>({ caminho: "/api/auth/recuperar", metodo: "POST", corpo: dados }),
    onSuccess: (resposta) => trocarUsuarioDaSessao({ clienteDeConsultas, usuario: resposta.usuario }),
  });
}
export function useConfigurarRecuperacao() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (dados: DadosDaConfiguracaoDaRecuperacao) => chamarApi<void>({ caminho: "/api/eu/recuperacao", metodo: "POST", corpo: dados }),
    onSuccess: () => clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DO_USUARIO }),
  });
}
export function useTrocarSenha() {
  return useMutation({
    mutationFn: (dados: DadosDaTrocaDeSenha) => chamarApi<void>({ caminho: "/api/eu/senha", metodo: "POST", corpo: dados }),
  });
}

export function useSairDeTodosOsAparelhos() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: () => chamarApi<void>({ caminho: "/api/auth/sair-em-todos", metodo: "POST" }),
    onSuccess: () => trocarUsuarioDaSessao({ clienteDeConsultas, usuario: null }),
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
  if (!usuario) {
    try {
      localStorage.removeItem("familiaPush");
      const registro = await navigator.serviceWorker?.getRegistration();
      const push = await registro?.pushManager?.getSubscription();
      await push?.unsubscribe();
    } catch { /* A saída continua mesmo sem acesso ao serviço do navegador. */ }
  }
  // clear() desligaria quem observa a consulta do usuário, e a tela não sairia do login.
  const hashDoUsuario = hashKey(CHAVE_DO_USUARIO);
  clienteDeConsultas.removeQueries({ predicate: (consulta) => consulta.queryHash !== hashDoUsuario && consulta.queryKey[0] !== CHAVE_DA_CONSULTA_DE_CONVITE });
  await clienteDeConsultas.cancelQueries({ queryKey: CHAVE_DO_USUARIO, exact: true });
  clienteDeConsultas.setQueryData(CHAVE_DO_USUARIO, usuario);
  if (usuario) return;
  apagarPreferenciasGuardadas();
  restaurarPreferenciasPadrao();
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
