import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { obterTextos } from "../textos";
import { chamarApi } from "./cliente";
import type { components } from "./tipos-gerados";

export type Familia = components["schemas"]["Familia"];
export type Conta = components["schemas"]["Conta"];
export type Categoria = components["schemas"]["Categoria"];
export type Lancamento = components["schemas"]["Lancamento"];
export type Pagamento = components["schemas"]["Pagamento"];
export type Resumo = components["schemas"]["Resumo"];
export type Fixo = components["schemas"]["Fixo"];
export type Membro = components["schemas"]["Membro"];
export type Convite = components["schemas"]["Convite"];
type PapelConvidavel = components["schemas"]["DadosDoPapel"]["papel"];
export type DadosDoFixo = components["schemas"]["DadosDoFixo"];
export type AlteracoesDoFixo = components["schemas"]["AlteracoesDoFixo"];
type DadosDaFamilia = components["schemas"]["DadosDaFamilia"];
type DadosDaConta = components["schemas"]["DadosDaConta"];
type DadosDoLancamento = components["schemas"]["DadosDoLancamento"];
export type Cartao = components["schemas"]["Cartao"];
export type Notificacao = components["schemas"]["Notificacao"];
export type Meta = components["schemas"]["Meta"];
type DadosDaMeta = components["schemas"]["DadosDaMeta"];
type AlteracoesDaMeta = components["schemas"]["AlteracoesDaMeta"];
export type Fatura = components["schemas"]["Fatura"];
export type DetalheDaFatura = components["schemas"]["DetalheDaFatura"];
export type ItemDaFatura = components["schemas"]["ItemDaFatura"];
export type ResultadoDoPagamentoDaFatura = components["schemas"]["ResultadoDoPagamentoDaFatura"];
type DadosDoCartao = components["schemas"]["DadosDoCartao"];
type AlteracoesDoCartao = components["schemas"]["AlteracoesDoCartao"];
type DadosDaCompra = components["schemas"]["DadosDaCompra"];
type DadosDoPagamentoDaFatura = components["schemas"]["DadosDoPagamentoDaFatura"];
export type ModoDePagamentoDaFatura = DadosDoPagamentoDaFatura["modo"];

const INTERVALO_DA_CONSULTA_DE_VERSAO_EM_MS = 20_000;

export function useFamilias() {
  return useQuery({
    queryKey: ["familias"],
    queryFn: async () => (await chamarApi<components["schemas"]["ListaDeFamilias"]>({ caminho: "/api/familias", metodo: "GET" })).familias,
  });
}

export function useCriarFamilia() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (dados: DadosDaFamilia) => chamarApi<Familia>({ caminho: "/api/familias", metodo: "POST", corpo: dados }),
    onSuccess: () => {
      void clienteDeConsultas.invalidateQueries({ queryKey: ["familias"] });
    },
  });
}

export function useRenomearFamilia({ familiaId }: { familiaId: string }) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: ({ nome }: { nome: string }) => chamarApi<Familia>({ caminho: `/api/familias/${familiaId}`, metodo: "PATCH", corpo: { nome } }),
    onSuccess: () => clienteDeConsultas.invalidateQueries({ queryKey: ["familias"] }),
  });
}

export function useVersaoDaFamilia({ familiaId }: { familiaId: string }) {
  return useQuery({
    queryKey: ["versao", familiaId],
    queryFn: async () => (await chamarApi<components["schemas"]["VersaoDaFamilia"]>({ caminho: `/api/familias/${familiaId}/versao`, metodo: "GET" })).versao,
    refetchInterval: INTERVALO_DA_CONSULTA_DE_VERSAO_EM_MS,
    refetchIntervalInBackground: false,
  });
}

export function useResumo({ familiaId }: { familiaId: string }) {
  return useQuery({
    queryKey: ["familia", familiaId, "resumo"],
    queryFn: () => chamarApi<Resumo>({ caminho: `/api/familias/${familiaId}/resumo`, metodo: "GET" }),
  });
}

export function useContas({ familiaId }: { familiaId: string }) {
  return useQuery({
    queryKey: ["familia", familiaId, "contas"],
    queryFn: async () => (await chamarApi<components["schemas"]["ListaDeContas"]>({ caminho: `/api/familias/${familiaId}/contas`, metodo: "GET" })).contas,
  });
}

export function useCategorias({ familiaId }: { familiaId: string }) {
  return useQuery({
    queryKey: ["familia", familiaId, "categorias"],
    queryFn: async () =>
      (await chamarApi<components["schemas"]["ListaDeCategorias"]>({ caminho: `/api/familias/${familiaId}/categorias`, metodo: "GET" })).categorias,
    staleTime: 5 * 60_000,
  });
}

export function useNotificacoes({ familiaId }: { familiaId: string }) {
  return useQuery({
    queryKey: ["familia", familiaId, "notificacoes"],
    queryFn: async () =>
      (await chamarApi<components["schemas"]["ListaDeNotificacoes"]>({ caminho: `/api/familias/${familiaId}/notificacoes`, metodo: "GET" })).notificacoes,
  });
}

export function useSugestoesDeDescricao({ familiaId }: { familiaId: string }) {
  return useQuery({
    queryKey: ["familia", familiaId, "sugestoes-de-descricao"],
    queryFn: async () =>
      (await chamarApi<components["schemas"]["ListaDeSugestoesDeDescricao"]>({ caminho: `/api/familias/${familiaId}/sugestoes-de-descricao`, metodo: "GET" }))
        .sugestoes,
    staleTime: 5 * 60_000,
  });
}

export function useLancamentos({ familiaId, mes }: { familiaId: string; mes: string }) {
  return useQuery({
    queryKey: ["familia", familiaId, "lancamentos", mes],
    queryFn: async () =>
      (await chamarApi<components["schemas"]["ListaDeLancamentos"]>({ caminho: `/api/familias/${familiaId}/lancamentos?mes=${mes}`, metodo: "GET" })).lancamentos,
  });
}

export function useCriarConta({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: (dados: DadosDaConta) =>
      chamarApi<Conta>({ caminho: `/api/familias/${familiaId}/contas`, metodo: "POST", corpo: dados, chaveDeIdempotencia: crypto.randomUUID() }),
    onSuccess: invalidar,
  });
}

export function useRenomearConta({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ contaId, nome }: { contaId: string; nome: string }) =>
      chamarApi<Conta>({ caminho: `/api/familias/${familiaId}/contas/${encodeURIComponent(contaId)}`, metodo: "PATCH", corpo: { nome } }),
    onSuccess: invalidar,
  });
}
export function useExcluirConta({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ contaId, contaDestinoId }: { contaId: string; contaDestinoId: string }) =>
      chamarApi<void>({ caminho: `/api/familias/${familiaId}/contas/${encodeURIComponent(contaId)}/exclusao`, metodo: "POST", corpo: { contaDestinoId } }),
    onSuccess: invalidar,
  });
}
export function useCriarLancamento({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ dados, chaveDeIdempotencia }: { dados: DadosDoLancamento; chaveDeIdempotencia: string }) =>
      chamarApi<Lancamento>({ caminho: `/api/familias/${familiaId}/lancamentos`, metodo: "POST", corpo: dados, chaveDeIdempotencia }),
    onSuccess: invalidar,
  });
}

export function usePagarLancamento({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({
      lancamentoId,
      data,
      contaId,
      valorReal,
      valorCentavos,
      chaveDeIdempotencia,
    }: {
      lancamentoId: string;
      data: string;
      contaId?: string | null;
      valorReal?: number;
      valorCentavos?: number;
      chaveDeIdempotencia: string;
    }) =>
      chamarApi<Lancamento>({
        caminho: `/api/familias/${familiaId}/lancamentos/${lancamentoId}/pagamentos`,
        metodo: "POST",
        corpo: { data, contaId, valorReal, valorCentavos },
        chaveDeIdempotencia,
      }),
    onSuccess: invalidar,
  });
}

export function useEstornarUltimoPagamento({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: async ({ lancamentoId, data }: { lancamentoId: string; data: string }) => {
      const { pagamentos } = await chamarApi<components["schemas"]["ListaDePagamentos"]>({
        caminho: `/api/familias/${familiaId}/lancamentos/${lancamentoId}/pagamentos`,
        metodo: "GET",
      });
      const ativo = pagamentos.filter((pagamento) => pagamento.tipo === "pagamento" && !pagamento.estornado).at(-1);
      if (!ativo) throw new Error(obterTextos().erros.semPagamentoParaEstornar);
      return chamarApi<Lancamento>({
        caminho: `/api/familias/${familiaId}/lancamentos/${lancamentoId}/pagamentos/${ativo.id}/estorno`,
        metodo: "POST",
        corpo: { data },
      });
    },
    onSuccess: invalidar,
  });
}

export function useAdiarLancamento({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ lancamentoId, vencimento }: { lancamentoId: string; vencimento: string }) =>
      chamarApi<Lancamento>({ caminho: `/api/familias/${familiaId}/lancamentos/${lancamentoId}/adiamento`, metodo: "POST", corpo: { vencimento } }),
    onSuccess: invalidar,
  });
}

export function useExcluirLancamento({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ lancamentoId }: { lancamentoId: string }) =>
      chamarApi<void>({ caminho: `/api/familias/${familiaId}/lancamentos/${lancamentoId}`, metodo: "DELETE" }),
    onSuccess: invalidar,
  });
}

export function useFixos({ familiaId }: { familiaId: string }) {
  return useQuery({
    queryKey: ["familia", familiaId, "fixos"],
    queryFn: async () => (await chamarApi<components["schemas"]["ListaDeFixos"]>({ caminho: `/api/familias/${familiaId}/fixos`, metodo: "GET" })).fixos,
  });
}
export function useCriarFixo({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ dados, chaveDeIdempotencia }: { dados: DadosDoFixo; chaveDeIdempotencia: string }) =>
      chamarApi<Fixo>({ caminho: `/api/familias/${familiaId}/fixos`, metodo: "POST", corpo: dados, chaveDeIdempotencia }),
    onSuccess: invalidar,
  });
}
export function useEditarFixo({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ fixoId, alteracoes }: { fixoId: string; alteracoes: AlteracoesDoFixo }) =>
      chamarApi<Fixo>({ caminho: `/api/familias/${familiaId}/fixos/${fixoId}`, metodo: "PATCH", corpo: alteracoes }),
    onSuccess: invalidar,
  });
}
export function useMudarSituacaoDoFixo({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ fixoId, acao, ultimoMes }: { fixoId: string; acao: "pausa" | "retomada" | "reabertura" | "encerramento"; ultimoMes?: string }) =>
      chamarApi<Fixo>({
        caminho: `/api/familias/${familiaId}/fixos/${fixoId}/${acao}`,
        metodo: "POST",
        corpo: acao === "encerramento" ? { ultimoMes } : undefined,
      }),
    onSuccess: invalidar,
  });
}
export function useExcluirFixo({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ fixoId }: { fixoId: string }) => chamarApi<void>({ caminho: `/api/familias/${familiaId}/fixos/${fixoId}`, metodo: "DELETE" }),
    onSuccess: invalidar,
  });
}
export function useCartoes({ familiaId }: { familiaId: string }) {
  return useQuery({
    queryKey: ["familia", familiaId, "cartoes"],
    queryFn: async () => (await chamarApi<components["schemas"]["ListaDeCartoes"]>({ caminho: `/api/familias/${familiaId}/cartoes`, metodo: "GET" })).cartoes,
  });
}
export function useCriarCartao({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: (dados: DadosDoCartao) =>
      chamarApi<Cartao>({ caminho: `/api/familias/${familiaId}/cartoes`, metodo: "POST", corpo: dados, chaveDeIdempotencia: crypto.randomUUID() }),
    onSuccess: invalidar,
  });
}
export function useEditarCartao({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ cartaoId, alteracoes }: { cartaoId: string; alteracoes: AlteracoesDoCartao }) =>
      chamarApi<Cartao>({ caminho: `/api/familias/${familiaId}/cartoes/${cartaoId}`, metodo: "PATCH", corpo: alteracoes }),
    onSuccess: invalidar,
  });
}
export function useRegistrarCompra({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ cartaoId, dados, chaveDeIdempotencia }: { cartaoId: string; dados: DadosDaCompra; chaveDeIdempotencia: string }) =>
      chamarApi<components["schemas"]["ListaDeItensDaFatura"]>({
        caminho: `/api/familias/${familiaId}/cartoes/${cartaoId}/compras`,
        metodo: "POST",
        corpo: dados,
        chaveDeIdempotencia,
      }),
    onSuccess: invalidar,
  });
}
export function useExcluirCompra({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ cartaoId, compraId }: { cartaoId: string; compraId: string }) =>
      chamarApi<void>({ caminho: `/api/familias/${familiaId}/cartoes/${cartaoId}/compras/${compraId}`, metodo: "DELETE" }),
    onSuccess: invalidar,
  });
}
export function useFatura({ familiaId, cartaoId, mes }: { familiaId: string; cartaoId: string; mes: string }) {
  return useQuery({
    queryKey: ["familia", familiaId, "fatura", cartaoId, mes],
    queryFn: () => chamarApi<DetalheDaFatura>({ caminho: `/api/familias/${familiaId}/cartoes/${cartaoId}/faturas/${mes}`, metodo: "GET" }),
  });
}
export function useFaturasDoMes({ familiaId, mes }: { familiaId: string; mes: string }) {
  return useQuery({
    queryKey: ["familia", familiaId, "faturas", mes],
    queryFn: async () =>
      (await chamarApi<components["schemas"]["ListaDeFaturas"]>({ caminho: `/api/familias/${familiaId}/faturas?mes=${mes}`, metodo: "GET" })).faturas,
  });
}
export function usePagarFatura({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({
      cartaoId,
      mes,
      dados,
      chaveDeIdempotencia,
    }: {
      cartaoId: string;
      mes: string;
      dados: DadosDoPagamentoDaFatura;
      chaveDeIdempotencia: string;
    }) =>
      chamarApi<ResultadoDoPagamentoDaFatura>({
        caminho: `/api/familias/${familiaId}/cartoes/${cartaoId}/faturas/${mes}/pagamentos`,
        metodo: "POST",
        corpo: dados,
        chaveDeIdempotencia,
      }),
    onSuccess: invalidar,
  });
}
export function useEstornarPagamentoDaFatura({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ cartaoId, mes, pagamentoId, data }: { cartaoId: string; mes: string; pagamentoId: string; data: string }) =>
      chamarApi<Fatura>({
        caminho: `/api/familias/${familiaId}/cartoes/${cartaoId}/faturas/${mes}/pagamentos/${pagamentoId}/estorno`,
        metodo: "POST",
        corpo: { data },
      }),
    onSuccess: invalidar,
  });
}
export function useMetas({ familiaId }: { familiaId: string }) {
  return useQuery({
    queryKey: ["familia", familiaId, "metas"],
    queryFn: async () => (await chamarApi<components["schemas"]["ListaDeMetas"]>({ caminho: `/api/familias/${familiaId}/metas`, metodo: "GET" })).metas,
  });
}
export function useCriarMeta({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  const guardarMeta = useGuardarMetaNaTela({ familiaId });
  return useMutation({
    mutationFn: (dados: DadosDaMeta) =>
      chamarApi<Meta>({ caminho: `/api/familias/${familiaId}/metas`, metodo: "POST", corpo: dados, chaveDeIdempotencia: crypto.randomUUID() }),
    onSuccess: (meta) => {
      guardarMeta({ meta });
      invalidar();
    },
  });
}
export function useEditarMeta({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  const guardarMeta = useGuardarMetaNaTela({ familiaId });
  return useMutation({
    mutationFn: ({ metaId, alteracoes }: { metaId: string; alteracoes: AlteracoesDaMeta }) =>
      chamarApi<Meta>({ caminho: `/api/familias/${familiaId}/metas/${metaId}`, metodo: "PATCH", corpo: alteracoes }),
    onSuccess: (meta) => {
      guardarMeta({ meta });
      invalidar();
    },
  });
}
export function useEncerrarMeta({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  const guardarMeta = useGuardarMetaNaTela({ familiaId });
  return useMutation({
    mutationFn: ({ metaId }: { metaId: string }) => chamarApi<Meta>({ caminho: `/api/familias/${familiaId}/metas/${metaId}/encerramento`, metodo: "POST" }),
    onSuccess: (meta) => {
      guardarMeta({ meta });
      invalidar();
    },
  });
}
export function useMembros({ familiaId }: { familiaId: string }) {
  return useQuery({
    queryKey: ["familia", familiaId, "membros"],
    queryFn: async () => (await chamarApi<components["schemas"]["ListaDeMembros"]>({ caminho: `/api/familias/${familiaId}/membros`, metodo: "GET" })).membros,
  });
}
export function useConvites({ familiaId, ativo }: { familiaId: string; ativo: boolean }) {
  return useQuery({
    queryKey: ["familia", familiaId, "convites"],
    queryFn: async () => (await chamarApi<components["schemas"]["ListaDeConvites"]>({ caminho: `/api/familias/${familiaId}/convites`, metodo: "GET" })).convites,
    enabled: ativo,
  });
}
export function useGerarConvite({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ papel, recebeNotificacoes }: { papel: PapelConvidavel; recebeNotificacoes: boolean }) =>
      chamarApi<Convite>({ caminho: `/api/familias/${familiaId}/convites`, metodo: "POST", corpo: { papel, recebeNotificacoes } }),
    onSuccess: invalidar,
  });
}
export function useCancelarConvite({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ codigo }: { codigo: string }) => chamarApi<void>({ caminho: `/api/familias/${familiaId}/convites/${codigo}`, metodo: "DELETE" }),
    onSuccess: invalidar,
  });
}
export function useMudarPapel({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ membroUid, papel }: { membroUid: string; papel: PapelConvidavel }) =>
      chamarApi<Membro>({ caminho: `/api/familias/${familiaId}/membros/${membroUid}`, metodo: "PATCH", corpo: { papel } }),
    onSuccess: invalidar,
  });
}
export function useMudarNotificacoesDoMembro({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId });
  return useMutation({
    mutationFn: ({ membroUid, recebeNotificacoes }: { membroUid: string; recebeNotificacoes: boolean }) =>
      chamarApi<Membro>({ caminho: `/api/familias/${familiaId}/membros/${membroUid}/notificacoes`, metodo: "PATCH", corpo: { recebeNotificacoes } }),
    onSuccess: invalidar,
  });
}
export function useRemoverMembro({ familiaId }: { familiaId: string }) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: ({ membroUid }: { membroUid: string; saindo: boolean }) =>
      chamarApi<void>({ caminho: `/api/familias/${familiaId}/membros/${membroUid}`, metodo: "DELETE" }),
    onSuccess: (_resposta, { saindo }) => {
      if (saindo) tirarFamiliaDaTela({ clienteDeConsultas, familiaId });
      else void clienteDeConsultas.invalidateQueries({ queryKey: ["familia", familiaId, "membros"] });
    },
  });
}
export function useExcluirFamilia({ familiaId }: { familiaId: string }) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: ({ nome }: { nome: string }) => chamarApi<void>({ caminho: `/api/familias/${familiaId}/exclusao`, metodo: "POST", corpo: { nome } }),
    onSuccess: () => tirarFamiliaDaTela({ clienteDeConsultas, familiaId }),
  });
}
function tirarFamiliaDaTela({ clienteDeConsultas, familiaId }: { clienteDeConsultas: QueryClient; familiaId: string }): void {
  clienteDeConsultas.setQueryData<Familia[]>(["familias"], (familias) => familias?.filter((familia) => familia.id !== familiaId));
  clienteDeConsultas.removeQueries({ queryKey: ["familia", familiaId] });
  void clienteDeConsultas.invalidateQueries({ queryKey: ["familias"] });
}
function useGuardarMetaNaTela({ familiaId }: { familiaId: string }) {
  const clienteDeConsultas = useQueryClient();
  return ({ meta }: { meta: Meta }) => {
    clienteDeConsultas.setQueryData<Meta[]>(["familia", familiaId, "metas"], (metas) => [...(metas ?? []).filter((item) => item.id !== meta.id), meta]);
  };
}
function useInvalidarFamilia({ familiaId }: { familiaId: string }) {
  const clienteDeConsultas = useQueryClient();
  return () => {
    void clienteDeConsultas.invalidateQueries({ queryKey: ["familia", familiaId] });
  };
}
