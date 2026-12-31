import { useRef } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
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

const INTERVALO_DA_CONSULTA_DE_VERSAO_EM_MS = 90_000;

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
    onSuccess: criada => {
      clienteDeConsultas.setQueryData<Familia[]>(["familias"], anteriores => [...(anteriores ?? []).filter(f=>f.id!==criada.id), criada]);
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
    refetchInterval: () => {
      const rede=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection;
      return rede?.saveData ? 300_000 : INTERVALO_DA_CONSULTA_DE_VERSAO_EM_MS;
    },
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: "always",
  });
}

export function useResumo({ familiaId, enabled=true }: { familiaId: string; enabled?:boolean }) {
  return useQuery({
    enabled,
    staleTime: 60_000,
    queryKey: ["familia", familiaId, "resumo"],
    queryFn: () => chamarApi<Resumo>({ caminho: `/api/familias/${familiaId}/resumo`, metodo: "GET" }),
  });
}

export function useContas({ familiaId, enabled = true }: { familiaId: string; enabled?: boolean }) {
  return useQuery({ enabled,
    staleTime: 60_000,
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
    staleTime: 60_000,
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

export function useLancamentos({ familiaId, mes, enabled=true }: { familiaId: string; mes: string; enabled?:boolean }) {
  return useQuery({ enabled,
    staleTime: 60_000,
    queryKey: ["familia", familiaId, "lancamentos", mes],
    queryFn: async () =>
      (await chamarApi<components["schemas"]["ListaDeLancamentos"]>({ caminho: `/api/familias/${familiaId}/lancamentos?mes=${mes}`, metodo: "GET" })).lancamentos,
  });
}

export function useCriarConta({ familiaId }: { familiaId: string }) {
  const tentativa = useTentativaDeCriacao();
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["contas","resumo","extrato","plano"] });
  return useMutation({
    mutationFn: (dados: DadosDaConta) =>
      chamarApi<Conta>({ caminho: `/api/familias/${familiaId}/contas`, metodo: "POST", corpo: dados, chaveDeIdempotencia: tentativa.chave(dados) }),
    onSuccess: () => { tentativa.concluir(); return invalidar(); },
  });
}

export function useRenomearConta({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["contas","resumo"] });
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
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["contas","extrato","resumo","lancamentos","categorias","sugestoes-de-descricao","metas","notificacoes","plano","lixeira"] });
  return useMutation({
    mutationFn: ({ dados, chaveDeIdempotencia }: { dados: DadosDoLancamento; chaveDeIdempotencia: string }) =>
      chamarApi<Lancamento>({ caminho: `/api/familias/${familiaId}/lancamentos`, metodo: "POST", corpo: dados, chaveDeIdempotencia }),
    onSuccess: invalidar,
  });
}

export function usePagarLancamento({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["contas","extrato","resumo","lancamentos","categorias","sugestoes-de-descricao","metas","notificacoes","plano","lixeira"] });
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
    mutationFn: async ({ lancamentoId, data, confirmar }: { lancamentoId: string; data: string; confirmar?:boolean }) => {
      const { pagamentos } = await chamarApi<components["schemas"]["ListaDePagamentos"]>({
        caminho: `/api/familias/${familiaId}/lancamentos/${lancamentoId}/pagamentos`,
        metodo: "GET",
      });
      const ativo = pagamentos.filter((pagamento) => pagamento.tipo === "pagamento" && !pagamento.estornado).at(-1);
      if (!ativo) throw new Error(obterTextos().erros.semPagamentoParaEstornar);
      if(confirmar && !window.confirm("Desfazer o registro de "+(ativo.valorCentavos/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})+" de "+ativo.data.split("-").reverse().join("/")+"?")) return;
      if(confirmar) data=ativo.data;
      return chamarApi<Lancamento>({
        caminho: `/api/familias/${familiaId}/lancamentos/${lancamentoId}/pagamentos/${ativo.id}/estorno`,
        metodo: "POST",
        corpo: { data },
      });
    },
    onSuccess: registro => { if (registro) return invalidar(); },
  });
}

export function useAdiarLancamento({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["contas","extrato","resumo","lancamentos","categorias","sugestoes-de-descricao","metas","notificacoes","plano","lixeira"] });
  return useMutation({
    mutationFn: ({ lancamentoId, vencimento }: { lancamentoId: string; vencimento: string }) =>
      chamarApi<Lancamento>({ caminho: `/api/familias/${familiaId}/lancamentos/${lancamentoId}/adiamento`, metodo: "POST", corpo: { vencimento } }),
    onSuccess: invalidar,
  });
}

export function useExcluirLancamento({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["contas","extrato","resumo","lancamentos","categorias","sugestoes-de-descricao","metas","notificacoes","plano","lixeira"] });
  return useMutation({
    mutationFn: ({ lancamentoId }: { lancamentoId: string }) =>
      chamarApi<void>({ caminho: `/api/familias/${familiaId}/lancamentos/${lancamentoId}`, metodo: "DELETE" }),
    onSuccess: invalidar,
  });
}

export function useFixos({ familiaId, enabled = true }: { familiaId: string; enabled?: boolean }) {
  return useQuery({
    enabled,
    queryKey: ["familia", familiaId, "fixos"],
    queryFn: async () => (await chamarApi<components["schemas"]["ListaDeFixos"]>({ caminho: `/api/familias/${familiaId}/fixos`, metodo: "GET" })).fixos,
  });
}
export function useCriarFixo({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["fixos","lancamentos","resumo","metas","notificacoes","plano"] });
  return useMutation({
    mutationFn: ({ dados, chaveDeIdempotencia }: { dados: DadosDoFixo; chaveDeIdempotencia: string }) =>
      chamarApi<Fixo>({ caminho: `/api/familias/${familiaId}/fixos`, metodo: "POST", corpo: dados, chaveDeIdempotencia }),
    onSuccess: invalidar,
  });
}
export function useEditarFixo({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["fixos","lancamentos","resumo","metas","notificacoes","plano"] });
  return useMutation({
    mutationFn: ({ fixoId, alteracoes }: { fixoId: string; alteracoes: AlteracoesDoFixo }) =>
      chamarApi<Fixo>({ caminho: `/api/familias/${familiaId}/fixos/${fixoId}`, metodo: "PATCH", corpo: alteracoes }),
    onSuccess: invalidar,
  });
}
export function useMudarSituacaoDoFixo({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["fixos","lancamentos","resumo","metas","notificacoes","plano"] });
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
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["fixos","lancamentos","resumo","metas","notificacoes","plano"] });
  return useMutation({
    mutationFn: ({ fixoId }: { fixoId: string }) => chamarApi<void>({ caminho: `/api/familias/${familiaId}/fixos/${fixoId}`, metodo: "DELETE" }),
    onSuccess: invalidar,
  });
}
export function useCartoes({ familiaId, enabled = true, incluirArquivados=false }: { familiaId: string; enabled?: boolean; incluirArquivados?:boolean }) {
  return useQuery({
    select: lista=>incluirArquivados?lista:lista.filter(c=>!c.arquivado),
    enabled,
    staleTime: 60_000,
    queryKey: ["familia", familiaId, "cartoes"],
    queryFn: async () => (await chamarApi<components["schemas"]["ListaDeCartoes"]>({ caminho: `/api/familias/${familiaId}/cartoes`, metodo: "GET" })).cartoes,
  });
}
export function useCriarCartao({ familiaId }: { familiaId: string }) {
  const tentativa = useTentativaDeCriacao();
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["cartoes","faturas","fatura","contas","extrato","resumo","metas","notificacoes","plano"] });
  return useMutation({
    mutationFn: (dados: DadosDoCartao) =>
      chamarApi<Cartao>({ caminho: `/api/familias/${familiaId}/cartoes`, metodo: "POST", corpo: dados, chaveDeIdempotencia: tentativa.chave(dados) }),
    onSuccess: () => { tentativa.concluir(); return invalidar(); },
  });
}
export function useEditarCartao({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["cartoes","faturas","fatura","contas","extrato","resumo","metas","notificacoes","plano"] });
  return useMutation({
    mutationFn: ({ cartaoId, alteracoes }: { cartaoId: string; alteracoes: AlteracoesDoCartao }) =>
      chamarApi<Cartao>({ caminho: `/api/familias/${familiaId}/cartoes/${cartaoId}`, metodo: "PATCH", corpo: alteracoes }),
    onSuccess: invalidar,
  });
}
export function useRegistrarCompra({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["cartoes","fatura","faturas","lancamentos","resumo","metas","notificacoes","plano","categorias"] });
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
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["cartoes","fatura","faturas","lancamentos","resumo","metas","notificacoes","plano","categorias"] });
  return useMutation({
    mutationFn: ({ cartaoId, compraId }: { cartaoId: string; compraId: string }) =>
      chamarApi<void>({ caminho: `/api/familias/${familiaId}/cartoes/${cartaoId}/compras/${compraId}`, metodo: "DELETE" }),
    onSuccess: invalidar,
  });
}
export function useFatura({ familiaId, cartaoId, mes, enabled=true }: { familiaId: string; cartaoId: string; mes: string; enabled?:boolean }) {
  return useQuery({ enabled,
    queryKey: ["familia", familiaId, "fatura", cartaoId, mes],
    queryFn: () => chamarApi<DetalheDaFatura>({ caminho: `/api/familias/${familiaId}/cartoes/${cartaoId}/faturas/${mes}`, metodo: "GET" }),
  });
}
export function useFaturasDoMes({ familiaId, mes }: { familiaId: string; mes: string }) {
  return useQuery({
    staleTime: 60_000,
    queryKey: ["familia", familiaId, "faturas", mes],
    queryFn: async () =>
      (await chamarApi<components["schemas"]["ListaDeFaturas"]>({ caminho: `/api/familias/${familiaId}/faturas?mes=${mes}`, metodo: "GET" })).faturas,
  });
}
export function usePagarFatura({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["cartoes","faturas","fatura","contas","extrato","resumo","metas","notificacoes","plano"] });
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
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["cartoes","faturas","fatura","contas","extrato","resumo","metas","notificacoes","plano"] });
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
export function useMetas({ familiaId, enabled = true }: { familiaId: string; enabled?: boolean }) {
  return useQuery({
    enabled,
    staleTime: 60_000,
    queryKey: ["familia", familiaId, "metas"],
    queryFn: async () => (await chamarApi<components["schemas"]["ListaDeMetas"]>({ caminho: `/api/familias/${familiaId}/metas`, metodo: "GET" })).metas,
  });
}
export function useCriarMeta({ familiaId }: { familiaId: string }) {
  const tentativa = useTentativaDeCriacao();
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["metas","resumo","lancamentos","contas","categorias","plano","extrato","historico"] });
  const guardarMeta = useGuardarMetaNaTela({ familiaId });
  return useMutation({
    mutationFn: (dados: DadosDaMeta) =>
      chamarApi<Meta>({ caminho: `/api/familias/${familiaId}/metas`, metodo: "POST", corpo: dados, chaveDeIdempotencia: tentativa.chave(dados) }),
    onSuccess: (meta) => {
      tentativa.concluir();
      guardarMeta({ meta });
      invalidar();
    },
  });
}
export function useEditarMeta({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["metas","resumo","lancamentos","contas","categorias","plano"] });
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
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["metas","resumo","lancamentos","contas","categorias","plano"] });
  const guardarMeta = useGuardarMetaNaTela({ familiaId });
  return useMutation({
    mutationFn: ({ metaId }: { metaId: string }) => chamarApi<Meta>({ caminho: `/api/familias/${familiaId}/metas/${metaId}/encerramento`, metodo: "POST" }),
    onSuccess: (meta) => {
      guardarMeta({ meta });
      invalidar();
    },
  });
}
export function useMembros({ familiaId, enabled = true }: { familiaId: string; enabled?: boolean }) {
  return useQuery({ enabled, staleTime: 60000,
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
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["convites"] });
  return useMutation({
    mutationFn: ({ papel, permissoes, recebeNotificacoes }: { papel: PapelConvidavel; permissoes: Permissao[]; recebeNotificacoes: boolean }) =>
      chamarApi<Convite>({ caminho: `/api/familias/${familiaId}/convites`, metodo: "POST", corpo: { papel, permissoes, recebeNotificacoes } }),
    onSuccess: invalidar,
  });
}
export function useCancelarConvite({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["convites"] });
  return useMutation({
    mutationFn: ({ codigo }: { codigo: string }) => chamarApi<void>({ caminho: `/api/familias/${familiaId}/convites/${codigo}`, metodo: "DELETE" }),
    onSuccess: invalidar,
  });
}
export function useMudarPapel({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["membros","notificacoes"] });
  return useMutation({
    mutationFn: ({ membroUid, papel, permissoes }: { membroUid: string; papel: PapelConvidavel; permissoes: Permissao[] }) =>
      chamarApi<Membro>({ caminho: `/api/familias/${familiaId}/membros/${membroUid}`, metodo: "PATCH", corpo: { papel, permissoes } }),
    onSuccess: invalidar,
  });
}
export function useMudarNotificacoesDoMembro({ familiaId }: { familiaId: string }) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["membros","notificacoes"] });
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
function useInvalidarFamilia({ familiaId, recursos }: { familiaId: string; recursos?: string[] }) {
  const clienteDeConsultas = useQueryClient();
  return () => {
    return clienteDeConsultas.invalidateQueries({ queryKey: ["familia", familiaId], refetchType: "active", predicate: q => (!recursos && !["membros","convites"].includes(String(q.queryKey[2]))) || q.queryKey[2] === "historico" || q.queryKey[2] === "analise" || !!recursos?.includes(String(q.queryKey[2])) });
  };
}

export type Permissao = NonNullable<Familia["permissoes"]>[number];
export function pode(familia: Familia, ...acoes: Permissao[]) {
  return familia.papel === "dono" || acoes.some(acao => familia.permissoes?.includes(acao));
}

// Uma nova tentativa com o mesmo formulário pode ter sido confirmada antes da queda da conexão.
export function useTentativaDeCriacao() {
  const anterior = useRef<{ dados: string; chave: string } | null>(null);
  return {
    chave(dados: object) {
      const texto = JSON.stringify(dados);
      if (anterior.current?.dados !== texto) anterior.current = { dados: texto, chave: crypto.randomUUID() };
      return anterior.current.chave;
    },
    concluir() { anterior.current = null; },
  };
}

export function useTransferir(familiaId: string) {
  const tentativa = useTentativaDeCriacao();
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["contas","resumo","extrato","plano"] });
  return useMutation({
    mutationFn: (dados: components["schemas"]["Transferencia"]) => chamarApi<{ id: string }>({
      caminho: "/api/familias/" + familiaId + "/transferencias", metodo: "POST", corpo: dados, chaveDeIdempotencia: tentativa.chave(dados),
    }),
    onSuccess: () => { tentativa.concluir(); return invalidar(); },
  });
}
export function useHistorico(familiaId: string, enabled: boolean) {
  return useInfiniteQuery({ queryKey: ["familia", familiaId, "historico"], enabled, staleTime: 60000,
    initialPageParam: "", getNextPageParam: (pagina: components["schemas"]["Historico"]) => pagina.length === 25 ? pagina.at(-1)?.id : undefined,
    queryFn: ({pageParam}) => chamarApi<components["schemas"]["Historico"]>({ caminho: "/api/familias/" + familiaId + "/historico" + (pageParam ? "?cursor=" + encodeURIComponent(pageParam) : ""), metodo: "GET" }) });
}
export function useEditarLancamento(familiaId: string, id: string) {
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["contas","extrato","resumo","lancamentos","categorias","sugestoes-de-descricao","metas","notificacoes","plano","lixeira"] });
  return useMutation({
    mutationFn: (dados: components["schemas"]["AlteracoesDoLancamento"]) => chamarApi<Lancamento>({
      caminho: "/api/familias/" + familiaId + "/lancamentos/" + id, metodo: "PATCH", corpo: dados,
    }), onSuccess: invalidar,
  });
}

export type Operacao = components["schemas"]["Operacao"];
export function useOperar(familiaId: string) {
  const cliente = useQueryClient();
  const tentativa = useTentativaDeCriacao();
  const invalidar = useInvalidarFamilia({ familiaId, recursos: ["contas","resumo","lancamentos","metas","lixeira","extrato","plano","notificacoes"] });
  return useMutation({
    mutationFn: (dados: Operacao) => chamarApi<{ id: string }>({
      caminho: "/api/familias/" + familiaId + "/operacoes", metodo: "POST", corpo: dados, chaveDeIdempotencia: tentativa.chave(dados),
    }),
    onSuccess: (resultado, op) => {
      tentativa.concluir();
      if (op.acao === "indexarFaturas") {
        if (resultado.id === "concluido") return cliente.invalidateQueries({queryKey:["familias"]});
        return Promise.resolve();
      }
      return invalidar();
    },
  });
}
export function useRitmo(familiaId:string,enabled:boolean){
  return useQuery({queryKey:["familia",familiaId,"plano","ritmo"],enabled,staleTime:60000,
    queryFn:()=>chamarApi<components["schemas"]["Ritmo"]>({caminho:"/api/familias/"+familiaId+"/ritmo",metodo:"GET"})});
}

export function usePainel<T extends "plano" | "lixeira" | "extrato">(familiaId: string, tipo: T, enabled: boolean, contaId = "", mes = "") {
  const caminho = tipo==="plano" && mes==="24"?"plano?meses=24":tipo === "extrato" ? "contas/" + contaId + "/extrato?mes=" + mes : tipo;
  return useQuery({ queryKey: ["familia", familiaId, tipo, contaId, mes], enabled, staleTime: 60000,
    queryFn: () => chamarApi<components["schemas"][Capitalize<T>]>({ caminho: "/api/familias/" + familiaId + "/" + caminho, metodo: "GET" }) });
}

export function useAnalise(familiaId: string, mes: string, anual = false) {
  const periodo = anual ? mes.slice(0,4) + "-01" : mes;
  return useQuery({
    queryKey: ["familia", familiaId, "analise", periodo, anual], staleTime: 60000,
    queryFn: () => chamarApi<components["schemas"]["Analise"]>({
      caminho: "/api/familias/" + familiaId + "/analise?mes=" + periodo + "&anual=" + (anual ? "sim" : "nao"),
      metodo: "GET",
    }),
  });
}
