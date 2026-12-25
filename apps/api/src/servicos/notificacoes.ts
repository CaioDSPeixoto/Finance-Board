import { ehFaturaAPagar } from "../dominio/cartoes.ts";
import { obterHojeNoFuso, somarDias } from "../dominio/datas.ts";
import { ACOES_DO_HISTORICO_DO_LANCAMENTO, ENTIDADES_DO_HISTORICO, PAPEIS_QUE_LEEM, TIPOS_DE_NOTIFICACAO, type TipoDeNotificacao } from "../dominio/tipos.ts";
import { Timestamp, type DocumentData } from "firebase-admin/firestore";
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
const DIAS_QUE_O_AVISO_DE_ACAO_FICA = 7;
const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;
const ACOES_QUE_AVISAM: Partial<Record<string, TipoDeNotificacao>> = {
  [ACOES_DO_HISTORICO_DO_LANCAMENTO.adiado]: TIPOS_DE_NOTIFICACAO.lancamentoAdiado,
  [ACOES_DO_HISTORICO_DO_LANCAMENTO.excluido]: TIPOS_DE_NOTIFICACAO.lancamentoExcluido,
};

export async function listarNotificacoes({ familiaId, uid }: { familiaId: string; uid: string }): Promise<NotificacaoDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const [familia, membro] = await Promise.all([
    obterBanco().doc(`familias/${familiaId}`).get(),
    obterBanco().doc(`familias/${familiaId}/membros/${uid}`).get(),
  ]);
  if (membro.data()?.recebeNotificacoes === false) return [];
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
  const notificacoesDeAcoes = await listarNotificacoesDeAcoes({ familiaId, nomesDasCategorias });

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
    [TIPOS_DE_NOTIFICACAO.lancamentoAdiado]: 3,
    [TIPOS_DE_NOTIFICACAO.lancamentoExcluido]: 3,
  };
  return [...notificacoesDeContas, ...notificacoesDeFaturas, ...notificacoesDeLimite, ...notificacoesDeAcoes].sort(
    (a, b) => prioridade[a.tipo] - prioridade[b.tipo] || a.data.localeCompare(b.data),
  );
}

async function listarNotificacoesDeAcoes({ familiaId, nomesDasCategorias }: { familiaId: string; nomesDasCategorias: Map<string, string> }): Promise<NotificacaoDto[]> {
  const banco = obterBanco();
  const desde = Timestamp.fromMillis(Date.now() - DIAS_QUE_O_AVISO_DE_ACAO_FICA * MILISSEGUNDOS_POR_DIA);
  const historico = await banco.collection(`familias/${familiaId}/historico`).where("em", ">=", desde).get();
  const acoes = historico.docs.filter((registro) => registro.data().entidade === ENTIDADES_DO_HISTORICO.lancamento && Object.hasOwn(ACOES_QUE_AVISAM, registro.data().acao));
  if (acoes.length === 0) return [];
  const lancamentos = await banco.getAll(...acoes.map((registro) => banco.doc(`familias/${familiaId}/lancamentos/${registro.data().entidadeId}`)));
  const lancamentoPorId = new Map(lancamentos.map((lancamento) => [lancamento.id, lancamento.data()]));
  return acoes.flatMap((registro): NotificacaoDto[] => {
    const dadosDoRegistro = registro.data();
    const lancamento: DocumentData | undefined = lancamentoPorId.get(dadosDoRegistro.entidadeId);
    const tipo = ACOES_QUE_AVISAM[dadosDoRegistro.acao];
    if (!lancamento || lancamento.cartaoId || !tipo) return [];
    return [
      {
        id: `${tipo}:${registro.id}`,
        tipo,
        titulo: lancamento.titulo ?? nomesDasCategorias.get(lancamento.categoriaId) ?? "",
        valorCentavos: lancamento.valorCentavos,
        data: tipo === TIPOS_DE_NOTIFICACAO.lancamentoAdiado ? dadosDoRegistro.depois.vencimento : lancamento.vencimento,
        lancamentoId: registro.data().entidadeId,
        cartaoId: null,
        mes: null,
        percentualDoLimite: null,
      },
    ];
  });
}
