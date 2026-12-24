import { ehFaturaAPagar } from "../dominio/cartoes.ts";
import { obterHojeNoFuso, somarDias } from "../dominio/datas.ts";
import { PAPEIS_QUE_LEEM, TIPOS_DE_NOTIFICACAO, type TipoDeNotificacao } from "../dominio/tipos.ts";
import { obterBanco } from "../firebase.ts";
import { listarCartoes, listarFaturasPorVencimento } from "./cartoes.ts";
import { listarLancamentosPorVencimento } from "./lancamentos.ts";
import { exigirPapel } from "./permissoes.ts";

export type NotificacaoDto = {
  id: string;
  tipo: TipoDeNotificacao;
  titulo: string;
  valorCentavos: number;
  data: string;
  lancamentoId: string | null;
  cartaoId: string | null;
  mes: string | null;
  percentualDoLimite: number | null;
};

const DIAS_DE_ANTECEDENCIA_DO_AVISO = 3;
const DIAS_PARA_TRAS_DOS_ATRASADOS = 365;
const PERCENTUAL_DE_ALERTA_DO_LIMITE = 80;

export async function listarNotificacoes({ familiaId, uid }: { familiaId: string; uid: string }): Promise<NotificacaoDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const familia = await obterBanco().doc(`familias/${familiaId}`).get();
  const hoje = obterHojeNoFuso({ fuso: familia.data()?.fuso });
  const inicio = somarDias({ data: hoje, dias: -DIAS_PARA_TRAS_DOS_ATRASADOS });
  const limiteDoAviso = somarDias({ data: hoje, dias: DIAS_DE_ANTECEDENCIA_DO_AVISO });
  const [lancamentos, faturas, cartoes, categorias] = await Promise.all([
    listarLancamentosPorVencimento({ familiaId, inicio, fim: limiteDoAviso }),
    listarFaturasPorVencimento({ familiaId, inicio, fim: limiteDoAviso, hoje }),
    listarCartoes({ familiaId, uid }),
    obterBanco().collection(`familias/${familiaId}/categorias`).get(),
  ]);
  const nomesDasCategorias = new Map(categorias.docs.map((categoria) => [categoria.id, categoria.data().nome as string]));

  const notificacoesDeContas = lancamentos
    .filter((lancamento) => lancamento.tipo === "despesa" && !lancamento.quitado && lancamento.metaId === null)
    .map(
      (lancamento): NotificacaoDto => ({
        id: `${lancamento.vencimento < hoje ? TIPOS_DE_NOTIFICACAO.contaAtrasada : TIPOS_DE_NOTIFICACAO.contaVencendo}:${lancamento.id}:${lancamento.vencimento}`,
        tipo: lancamento.vencimento < hoje ? TIPOS_DE_NOTIFICACAO.contaAtrasada : TIPOS_DE_NOTIFICACAO.contaVencendo,
        titulo: lancamento.titulo ?? nomesDasCategorias.get(lancamento.categoriaId) ?? "",
        valorCentavos: lancamento.abertoCentavos,
        data: lancamento.vencimento,
        lancamentoId: lancamento.id,
        cartaoId: null,
        mes: null,
        percentualDoLimite: null,
      }),
    );

  const notificacoesDeFaturas = faturas
    .filter((fatura) => ehFaturaAPagar({ abertoCentavos: fatura.abertoCentavos, fechamento: fatura.fechamento, hoje }))
    .map((fatura): NotificacaoDto => {
      const tipo = fatura.vencimento < hoje ? TIPOS_DE_NOTIFICACAO.faturaAtrasada : TIPOS_DE_NOTIFICACAO.faturaVencendo;
      return {
        id: `${tipo}:${fatura.id}:${fatura.vencimento}`,
        tipo,
        titulo: fatura.cartaoNome,
        valorCentavos: fatura.abertoCentavos,
        data: fatura.vencimento,
        lancamentoId: null,
        cartaoId: fatura.cartaoId,
        mes: fatura.mes,
        percentualDoLimite: null,
      };
    });

  const notificacoesDeLimite = cartoes
    .filter((cartao) => cartao.limiteCentavos > 0 && (cartao.usadoCentavos / cartao.limiteCentavos) * 100 >= PERCENTUAL_DE_ALERTA_DO_LIMITE)
    .map((cartao): NotificacaoDto => {
      const percentualDoLimite = Math.round((cartao.usadoCentavos / cartao.limiteCentavos) * 100);
      return {
        id: `${TIPOS_DE_NOTIFICACAO.limiteAlto}:${cartao.id}:${Math.floor(percentualDoLimite / 10) * 10}`,
        tipo: TIPOS_DE_NOTIFICACAO.limiteAlto,
        titulo: cartao.nome,
        valorCentavos: cartao.disponivelCentavos,
        data: hoje,
        lancamentoId: null,
        cartaoId: cartao.id,
        mes: null,
        percentualDoLimite,
      };
    });

  const prioridade: Record<TipoDeNotificacao, number> = {
    [TIPOS_DE_NOTIFICACAO.contaAtrasada]: 0,
    [TIPOS_DE_NOTIFICACAO.faturaAtrasada]: 0,
    [TIPOS_DE_NOTIFICACAO.limiteAlto]: 1,
    [TIPOS_DE_NOTIFICACAO.contaVencendo]: 2,
    [TIPOS_DE_NOTIFICACAO.faturaVencendo]: 2,
  };
  return [...notificacoesDeContas, ...notificacoesDeFaturas, ...notificacoesDeLimite].sort(
    (a, b) => prioridade[a.tipo] - prioridade[b.tipo] || a.data.localeCompare(b.data),
  );
}
