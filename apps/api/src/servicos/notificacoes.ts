import { considerar } from "./acompanhamento.ts";
import { vigente } from "../repositorios/firestore/acompanhamento.ts";
import { ehPacoteLegado } from "../cifra/criptografia.ts";
import { consultarComIndice } from "./consultaComIndice.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { ehFaturaAPagar } from "../dominio/cartoes.ts";
import { obterHojeNoFuso, somarDias } from "../dominio/datas.ts";
import { ACOES_DO_HISTORICO_DO_LANCAMENTO, ENTIDADES_DO_HISTORICO, PAPEIS_QUE_LEEM, TIPOS_DE_NOTIFICACAO, type TipoDeNotificacao } from "../dominio/tipos.ts";
import { Timestamp, type DocumentData } from "firebase-admin/firestore";
import { obterBanco } from "../firebase.ts";
import { lerCartoesComFaturas } from "./cartoes.ts";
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
  if (lerDocumento(membro)?.recebeNotificacoes === false) return [];
  const hoje = obterHojeNoFuso({ fuso: lerDocumento(familia)?.fuso });
  const limiteDoAviso = somarDias({ data: hoje, dias: DIAS_DE_ANTECEDENCIA_DO_AVISO });
  const corte=vigente(lerDocumento(familia)!);
  const [originais, painel, categorias, tetos] = await Promise.all([
    listarLancamentosPorVencimento({ familiaId, inicio: hoje, fim: limiteDoAviso, incluirAtrasados: true, somenteAbertos: true }),
    lerCartoesComFaturas({ familiaId, hoje, indexada: familia.get("indiceFaturas") === 1 }),
    obterBanco().collection(`familias/${familiaId}/categorias`).get(),
    obterBanco().collection("familias/" + familiaId + "/tetos").get(),
  ]);
  const lancamentos=originais.filter(l=>considerar(corte,l));
  const cartoes=painel.cartoes, faturas=painel.faturas.filter(f=>considerar(corte,f,"f"));
  const nomesDasCategorias = new Map(categorias.docs.map(categoria => {
    const { nome } = lerDocumento(categoria);
    return [categoria.id, ehPacoteLegado(nome) ? "Categoria indisponível" : nome as string] as const;
  }));
  const notificacoesDeAcoes = (await listarNotificacoesDeAcoes({ familiaId, nomesDasCategorias })).filter(a=>!corte || a.data>=corte.inicio || corte.manter.includes("l:"+a.lancamentoId));

  const notificacoesDeContas = lancamentos
    .filter((lancamento) => lancamento.tipo === "despesa" && !lancamento.quitado && lancamento.metaId === null)
    .map(
      (lancamento): NotificacaoDto => ({
        id: `${lancamento.vencimento < hoje ? TIPOS_DE_NOTIFICACAO.contaAtrasada : TIPOS_DE_NOTIFICACAO.contaVencendo}:${lancamento.id}:${lancamento.vencimento}`,
        tipo: lancamento.vencimento < hoje ? TIPOS_DE_NOTIFICACAO.contaAtrasada : TIPOS_DE_NOTIFICACAO.contaVencendo,
        titulo: (ehPacoteLegado(lancamento.titulo) ? null : lancamento.titulo) ?? nomesDasCategorias.get(lancamento.categoriaId) ?? "",
        valorCentavos: lancamento.abertoCentavos,
        data: lancamento.vencimento,
        lancamentoId: lancamento.id,
        cartaoId: null,
        mes: null,
        percentualDoLimite: null,
      }),
    );

  const notificacoesDeFaturas = faturas
    .filter((fatura) => fatura.vencimento <= limiteDoAviso && ehFaturaAPagar({ abertoCentavos: fatura.abertoCentavos, fechamento: fatura.fechamento, hoje }))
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

  const mes = hoje.slice(0,7);
  const alertas = tetos.docs.flatMap((doc): NotificacaoDto[] => {
    const d = lerDocumento(doc);
    const usado = faturas.reduce((s,f) => s + (f.vencimento.startsWith(mes) && (!d.cartaoId || d.cartaoId === f.cartaoId) ? f.totalCentavos - (f.roladoCentavos ?? 0) : 0),0);
    if (!d.valorCentavos || usado * 100 < d.valorCentavos * d.alerta) return [];
    return [{ id: "tetoMensal:" + doc.id + ":" + mes + ":" + d.alerta, tipo: "tetoMensal",
      titulo: cartoes.find(c => c.id === d.cartaoId)?.nome ?? "", valorCentavos: usado,
      data: hoje, lancamentoId: null, cartaoId: d.cartaoId, mes: null, percentualDoLimite: Math.round(100 * usado / d.valorCentavos) }];
  });
  const prioridade: Record<TipoDeNotificacao, number> = {
    [TIPOS_DE_NOTIFICACAO.contaAtrasada]: 0,
    [TIPOS_DE_NOTIFICACAO.faturaAtrasada]: 0,
    [TIPOS_DE_NOTIFICACAO.tetoMensal]: 1,
    [TIPOS_DE_NOTIFICACAO.limiteAlto]: 1,
    [TIPOS_DE_NOTIFICACAO.contaVencendo]: 2,
    [TIPOS_DE_NOTIFICACAO.faturaVencendo]: 2,
    [TIPOS_DE_NOTIFICACAO.lancamentoAdiado]: 3,
    [TIPOS_DE_NOTIFICACAO.lancamentoExcluido]: 3,
  };
  return [...alertas, ...notificacoesDeContas, ...notificacoesDeFaturas, ...notificacoesDeLimite, ...notificacoesDeAcoes].sort(
    (a, b) => prioridade[a.tipo] - prioridade[b.tipo] || a.data.localeCompare(b.data),
  );
}

async function listarNotificacoesDeAcoes({ familiaId, nomesDasCategorias }: { familiaId: string; nomesDasCategorias: Map<string, string> }): Promise<NotificacaoDto[]> {
  const banco = obterBanco();
  const desde = Timestamp.fromMillis(Date.now() - DIAS_QUE_O_AVISO_DE_ACAO_FICA * MILISSEGUNDOS_POR_DIA);
  const recentes = banco.collection(`familias/${familiaId}/historico`).where("em", ">=", desde);
  const historico = await consultarComIndice("avisos", recentes.where("acao", "in", Object.keys(ACOES_QUE_AVISAM)), recentes);
  const acoes = historico.docs.filter((registro) => registro.get("entidade") === ENTIDADES_DO_HISTORICO.lancamento && Object.hasOwn(ACOES_QUE_AVISAM, registro.get("acao")));
  if (acoes.length === 0) return [];
  const lancamentos = await banco.getAll(...acoes.map((registro) => banco.doc(`familias/${familiaId}/lancamentos/${lerDocumento(registro).entidadeId}`)));
  const lancamentoPorId = new Map(lancamentos.map((lancamento) => [lancamento.id, lerDocumento(lancamento)]));
  return acoes.flatMap((registro): NotificacaoDto[] => {
    const dadosDoRegistro = lerDocumento(registro);
    const lancamento: DocumentData | undefined = lancamentoPorId.get(dadosDoRegistro.entidadeId);
    const tipo = ACOES_QUE_AVISAM[dadosDoRegistro.acao];
    if (!lancamento || lancamento.cartaoId || !tipo || (tipo === TIPOS_DE_NOTIFICACAO.lancamentoExcluido && !lancamento.excluidoEm)) return [];
    return [
      {
        id: `${tipo}:${registro.id}`,
        tipo,
        titulo: lancamento.titulo ?? nomesDasCategorias.get(lancamento.categoriaId) ?? "",
        valorCentavos: lancamento.valorCentavos,
        data: tipo === TIPOS_DE_NOTIFICACAO.lancamentoAdiado ? dadosDoRegistro.depois.vencimento : lancamento.vencimento,
        lancamentoId: lerDocumento(registro).entidadeId,
        cartaoId: null,
        mes: null,
        percentualDoLimite: null,
      },
    ];
  });
}
