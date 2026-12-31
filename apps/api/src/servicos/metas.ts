import { vigente, saldosDesde } from "../repositorios/firestore/acompanhamento.ts";
import { consultas } from "../repositorios/index.ts";
import { considerar } from "./acompanhamento.ts";
import { listarContasDaFamilia } from "./contas.ts";
import { lerAssinaturas, projetarAssinaturas } from "./previsoes.ts";
import { gravarDocumento, atualizarDocumento } from "../cifra/cifraNoFirestore.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { FieldValue, type DocumentData, type DocumentReference, type Transaction } from "firebase-admin/firestore";
import { obterHojeNoFuso, obterIntervaloDoMes, obterMesDaData, somarMeses } from "../dominio/datas.ts";
import { calcularSugestaoDoMes, contarMesesEntre, type SugestaoDoMes } from "../dominio/metas.ts";
import {
  ACOES_DO_HISTORICO_DA_META,
  CATEGORIA_DE_METAS,
  ENTIDADES_DO_HISTORICO,
  ID_DA_CATEGORIA_DE_METAS,
  MOTIVOS_DO_PLANO_DA_META,
  ORIGENS_DE_LANCAMENTO,
  PAPEIS_QUE_ESCREVEM,
  PAPEIS_QUE_LEEM,
  SITUACOES_DA_META,
  type MotivoDoPlanoDaMeta,
  type SituacaoDaMeta,
} from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterBanco } from "../firebase.ts";
import { listarFaturasPorVencimento } from "./cartoes.ts";
import { registrarHistorico } from "./historico.ts";
import { exigirContaAtiva, listarLancamentosPorVencimento } from "./lancamentos.ts";
import { exigirPapel } from "./permissoes.ts";
import { executarEmTransacao } from "./transacoes.ts";

export type PlanoDoMesDto = {
  mes: string;
  recomendadoCentavos: number;
  sugestaoCentavos: number;
  baseCentavos: number;
  motivo: MotivoDoPlanoDaMeta;
  folgaDoMesCentavos: number;
  mediaDaFolgaCentavos: number | null;
  lancamentoId: string | null;
  guardadoNoMesCentavos: number;
};

export type MetaDto = {
  id: string;
  nome: string;
  regraMensal?:RegraMensal;
  reservaEmergencia?:boolean;
  valorAlvoCentavos: number;
  guardadoCentavos: number;
  faltaCentavos: number;
  primeiroMes: string;
  prazoMes: string | null;
  situacao: SituacaoDaMeta;
  contaId: string;
  contaOrigemId: string | null;
  prazoVencido: boolean;
  aportesPorVencimento: { mes: string; pagoCentavos: number }[];
  plano: PlanoDoMesDto | null;
};

type RegraMensal={valorCentavos?:number;pontosBase?:number;fixos?:string[]}|null;

async function validarRegra(tx:Transaction,familiaId:string,regra:RegraMensal|undefined,prazo?:string|null){
  if(!regra)return;
  if(prazo) throw new ErroDeNegocio({codigo:"regra_com_prazo",status:400,mensagem:"Escolha um aporte mensal ou um prazo."});
  if(!regra.fixos)return;
  const docs=await tx.getAll(...regra.fixos.map(id=>obterBanco().doc("familias/"+familiaId+"/fixos/"+id)));
  if(docs.some(d=>{
    if(!d.exists)return true;
    const f=lerDocumento(d);
    return !f || f.tipo!=="entrada" || f.excluidoEm || f.pausado;
  }))throw new ErroDeNegocio({codigo:"entrada_invalida",status:400,mensagem:"Escolha entradas fixas ativas desta família."});
}

export type DadosDaMeta = {
  nome: string;
  regraMensal?:RegraMensal;
  reservaEmergencia?:boolean;
  valorAlvoCentavos: number;
  prazoMes?: string | null;
  separarDoSaldo?: boolean;
  jaGuardadoCentavos: number;
  contaOrigemId: string | null | undefined;
};

export type AlteracoesDaMeta = {
  regraMensal?:RegraMensal;
  nome?: string;
  valorAlvoCentavos?: number;
  prazoMes?: string | null;
  contaOrigemId?: string | null;
};

type ContextoDeFolga = {
  entradas:Map<string,number>;
  salarioCentavos:number;
  caixaLivreCentavos: number;
  folgaDoMesCentavos: number;
  folgasAnterioresCentavos: number[];
  aportesPorMeta: Map<string, Map<string, number>>;
};

const MESES_ANTERIORES_DA_MEDIA = 3;

export async function listarMetas({ familiaId, uid }: { familiaId: string; uid: string }): Promise<MetaDto[]> {
  const papel = await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const hoje = await obterHojeDaFamilia({ familiaId });
  if (PAPEIS_QUE_ESCREVEM.includes(papel)) await completarMesesDasMetas({ familiaId, uid, hoje });
  const banco = obterBanco();
  const mesAtual = obterMesDaData({ data: hoje });
  const [metas, contexto] = await Promise.all([banco.collection(`familias/${familiaId}/metas`).get(), montarContextoDeFolga({ familiaId, mesAtual, hoje, incluirCaixa: true })]);
  const resultado = await Promise.all(
    metas.docs.map(async (documento) => {
      const dados = lerDocumento(documento);
      const [conta, lancamentoDoMes] = await Promise.all([
        banco.doc(`familias/${familiaId}/contas/${dados.contaId}`).get(),
        banco.doc(`familias/${familiaId}/lancamentos/${montarIdDoLancamentoDaMeta({ metaId: documento.id, mes: mesAtual })}`).get(),
      ]);
      const guardadoCentavos = lerSaldoDaConta({ dados: lerDocumento(conta) ?? {} });
      const lancamento = lancamentoDoMes.exists && lerDocumento(lancamentoDoMes)?.excluidoEm === null ? lancamentoDoMes : null;
      const guardadoNoMesCentavos = (lerDocumento(lancamento)?.pagoCentavos as number | undefined) ?? 0;
      return paraMetaDto({ id: documento.id, dados, guardadoCentavos, mesAtual, contexto, lancamentoId: lancamento?.id ?? null, guardadoNoMesCentavos });
    }),
  );
  const ordenadas = resultado.sort((a, b) => ordemDaSituacao(a.situacao) - ordemDaSituacao(b.situacao) || (a.prazoMes ?? "9999-12").localeCompare(b.prazoMes ?? "9999-12") || a.id.localeCompare(b.id));
  const jaGuardado = ordenadas.reduce((s,m) => s + (m.plano?.guardadoNoMesCentavos ?? 0),0);
  let disponivel = Math.max(0, Math.min(contexto.caixaLivreCentavos, contexto.folgaDoMesCentavos - jaGuardado));
  for (const meta of ordenadas) {
    if (!meta.plano) continue;
    const p = meta.plano;
    const recomendado = p.lancamentoId ? Math.min(disponivel, Math.max(0,p.sugestaoCentavos - p.guardadoNoMesCentavos)) : 0;
    p.recomendadoCentavos = recomendado;
    disponivel -= recomendado;
  }
  return ordenadas;
}

export async function criarMeta({
  familiaId,
  uid,
  dados,
  chaveDeIdempotencia,
}: {
  familiaId: string;
  uid: string;
  dados: DadosDaMeta;
  chaveDeIdempotencia: string | undefined;
}): Promise<MetaDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "metas" });
  const hoje = await obterHojeDaFamilia({ familiaId });
  const primeiroMes = obterMesDaData({ data: hoje });
  if (!dados.reservaEmergencia && dados.prazoMes && dados.prazoMes < primeiroMes) {
    throw new ErroDeNegocio({ codigo: "prazo_no_passado", mensagem: "O prazo da meta precisa ser este mês ou depois.", status: 400 });
  }
  const separar = dados.separarDoSaldo && dados.jaGuardadoCentavos > 0;
  if (separar) await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "transferir" });
  const contaOrigemId = dados.contaOrigemId ?? null;
  if (contaOrigemId) await exigirContaAtiva({ familiaId, contaId: contaOrigemId });
  const banco = obterBanco();
  const metaRef = banco.collection(`familias/${familiaId}/metas`).doc();
  const contaRef = banco.collection(`familias/${familiaId}/contas`).doc();
  const documento = {
    regraMensal:dados.regraMensal??null,
    reservaEmergencia:dados.reservaEmergencia===true,
    nome: dados.nome,
    valorAlvoCentavos: dados.valorAlvoCentavos,
    prazoMes: dados.reservaEmergencia ? null : dados.prazoMes ?? null,
    primeiroMes,
    contaId: contaRef.id,
    contaOrigemId,
    situacao: SITUACOES_DA_META.ativa,
  };
  const metaId = await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia,
    pedido: { operacao: "meta", dados },
    acao: async (transacao) => {
      if (contaOrigemId) await exigirContaAtiva({ familiaId, contaId: contaOrigemId, transacao });
      await validarRegra(transacao,familiaId,dados.regraMensal,dados.prazoMes);
      if (dados.reservaEmergencia) {
        const metas = await transacao.get(metaRef.parent);
        if (metas.docs.some(doc => {
          const meta = lerDocumento(doc);
          return meta.situacao !== SITUACOES_DA_META.encerrada && ehReserva(meta);
        })) throw new ErroDeNegocio({ codigo: "reserva_existente", status: 409,
          mensagem: "A família já tem uma reserva de emergência. Atualize a reserva existente." });
      }
      if (separar) {
        const origem = banco.collection("familias").doc(familiaId).collection("contas").doc(contaOrigemId ?? "padrao");
        const conta = lerDocumento(await transacao.get(origem));
        const raiz=banco.collection("familias").doc(familiaId);
        const corte=vigente(lerDocumento(await transacao.get(raiz)) ?? {});
        const acompanhado=corte?.saldosCentavos.some(c=>c.id===origem.id)
          ? (await saldosDesde(raiz,corte,transacao)).get(origem.id) : undefined;
        if (!conta?.ativa || conta.tipo==="reserva" || (acompanhado ?? lerSaldoDaConta({dados:conta})) < dados.jaGuardadoCentavos)
          throw new ErroDeNegocio({codigo:"operacao_indisponivel",status:409,mensagem:"Confira a conta de origem e o saldo disponível para separar esse valor."});
        const movimento = banco.collection("familias").doc(familiaId).collection("transferencias").doc();
        const transferencia = {origemId:origem.id,destinoId:contaRef.id,valorCentavos:dados.jaGuardadoCentavos,data:hoje};
        atualizarDocumento(transacao,origem,{efeitosAcumuladosCentavos:(conta.efeitosAcumuladosCentavos ?? 0)-dados.jaGuardadoCentavos});
        gravarDocumento(transacao,movimento,{...transferencia,criadoPor:uid,criadoEm:FieldValue.serverTimestamp()});
        registrarHistorico({transacao,familiaId,uid,entidade:"transferencia",entidadeId:movimento.id,acao:"criada",antes:null,depois:transferencia});
      }
      gravarDocumento(transacao, contaRef, {
        nome: dados.nome,
        tipo: "reserva",
        saldoInicialCentavos: separar ? 0 : dados.jaGuardadoCentavos,
        efeitosAcumuladosCentavos: separar ? dados.jaGuardadoCentavos : 0,
        ativa: true,
        metaId: metaRef.id,
        criadoPor: uid,
        criadoEm: FieldValue.serverTimestamp(),
      });
      gravarDocumento(transacao, metaRef, { ...documento, criadoPor: uid, criadoEm: FieldValue.serverTimestamp() });
      gravarDocumento(transacao, banco.doc(`familias/${familiaId}/categorias/${ID_DA_CATEGORIA_DE_METAS}`), CATEGORIA_DE_METAS, { merge: true });
      registrarHistorico({ transacao, familiaId, uid, entidade: "meta", entidadeId: metaRef.id, acao: "criada", antes: null, depois: documento });
      return metaRef.id;
    },
  });
  return obterMeta({ familiaId, uid, metaId });
}

export async function editarMeta({
  familiaId,
  uid,
  metaId,
  alteracoes,
}: {
  familiaId: string;
  uid: string;
  metaId: string;
  alteracoes: AlteracoesDaMeta;
}): Promise<MetaDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "editarMetas" });
  const hoje = await obterHojeDaFamilia({ familiaId });
  if (alteracoes.prazoMes && alteracoes.prazoMes < obterMesDaData({ data: hoje })) {
    throw new ErroDeNegocio({ codigo: "prazo_no_passado", mensagem: "O prazo da meta precisa ser este mês ou depois.", status: 400 });
  }
  if (alteracoes.contaOrigemId) await exigirContaAtiva({ familiaId, contaId: alteracoes.contaOrigemId });
  const banco = obterBanco();
  const metaRef = banco.doc(`familias/${familiaId}/metas/${metaId}`);
  await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      if (alteracoes.contaOrigemId) await exigirContaAtiva({ familiaId, contaId: alteracoes.contaOrigemId, transacao });
      const meta = await transacao.get(metaRef);
      const dados = lerDocumento(meta);
      if (!meta.exists || !dados) throw erroDeMetaNaoEncontrada();
      await validarRegra(transacao,familiaId,alteracoes.regraMensal===undefined?dados.regraMensal:alteracoes.regraMensal,alteracoes.prazoMes===undefined?dados.prazoMes:alteracoes.prazoMes);
      const reaberta = dados.situacao === SITUACOES_DA_META.concluida && alteracoes.valorAlvoCentavos !== undefined;
      atualizarDocumento(transacao, metaRef, {
        ...alteracoes,
        reservaEmergencia:ehReserva(dados),
        ...(ehReserva(dados)?{prazoMes:null}:{}),
        ...(reaberta ? { situacao: SITUACOES_DA_META.ativa } : {}),
        atualizadoPor: uid,
        atualizadoEm: FieldValue.serverTimestamp(),
      });
      if (alteracoes.nome) atualizarDocumento(transacao, banco.doc(`familias/${familiaId}/contas/${dados.contaId}`), { nome: alteracoes.nome });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: "meta",
        entidadeId: metaId,
        acao: "editada",
        antes: Object.fromEntries(Object.keys(alteracoes).map((campo) => [campo, dados[campo] ?? null])),
        depois: alteracoes,
      });
      return null;
    },
  });
  return obterMeta({ familiaId, uid, metaId });
}

export async function encerrarMeta({ familiaId, uid, metaId }: { familiaId: string; uid: string; metaId: string }): Promise<MetaDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "editarMetas" });
  const banco = obterBanco();
  const metaRef = banco.doc(`familias/${familiaId}/metas/${metaId}`);
  const consultaDosLancamentos = banco.collection(`familias/${familiaId}/lancamentos`).where("metaId", "==", metaId);
  await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const meta = await transacao.get(metaRef);
      if (!meta.exists) throw erroDeMetaNaoEncontrada();
      const lancamentos = await transacao.get(consultaDosLancamentos);
      for (const lancamento of lancamentos.docs) {
        fecharLancamentoEmAberto({ transacao, familiaId, referencia: lancamento.ref, dados: lerDocumento(lancamento), uid });
      }
      atualizarDocumento(transacao, metaRef, { situacao: SITUACOES_DA_META.encerrada, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({ transacao, familiaId, uid, entidade: "meta", entidadeId: metaId, acao: "encerrada", antes: null, depois: null });
      return null;
    },
  });
  return obterMeta({ familiaId, uid, metaId });
}

/** Fecha meses passados com o que foi guardado e cria ou ajusta o lançamento do mês atual com a sugestão. */
export async function completarMesesDasMetas({ familiaId, uid, hoje }: { familiaId: string; uid: string; hoje: string }): Promise<void> {
  const banco = obterBanco();
  const metas = await banco.collection(`familias/${familiaId}/metas`).where("situacao", "in", [SITUACOES_DA_META.ativa, SITUACOES_DA_META.concluida]).get();
  if (metas.empty) return;
  const mesAtual = obterMesDaData({ data: hoje });
  const contexto = await montarContextoDeFolga({ familiaId, mesAtual, hoje });
  for (const meta of metas.docs) {
    await completarMeta({ familiaId, uid, metaId: meta.id, mesAtual, contexto });
  }
}

async function obterMeta({ familiaId, uid, metaId }: { familiaId: string; uid: string; metaId: string }): Promise<MetaDto> {
  const meta = (await listarMetas({ familiaId, uid })).find((item) => item.id === metaId);
  if (!meta) throw erroDeMetaNaoEncontrada();
  return meta;
}

async function completarMeta({
  familiaId,
  uid,
  metaId,
  mesAtual,
  contexto,
}: {
  familiaId: string;
  uid: string;
  metaId: string;
  mesAtual: string;
  contexto: ContextoDeFolga;
}): Promise<void> {
  const banco = obterBanco();
  const metaRef = banco.doc(`familias/${familiaId}/metas/${metaId}`);
  const lancamentoDoMesRef = banco.doc(`familias/${familiaId}/lancamentos/${montarIdDoLancamentoDaMeta({ metaId, mes: mesAtual })}`);
  const consultaDosLancamentos = banco.collection(`familias/${familiaId}/lancamentos`).where("metaId", "==", metaId);

  await banco.runTransaction(async (transacao) => {
    const meta = await transacao.get(metaRef);
    const dados = lerDocumento(meta);
    if (!dados || mesAtual < dados.primeiroMes) return;
    const [conta, lancamentos] = await Promise.all([
      transacao.get(banco.doc(`familias/${familiaId}/contas/${dados.contaId}`)),
      transacao.get(consultaDosLancamentos),
    ]);
    const reaberta = dados.situacao === SITUACOES_DA_META.concluida && lerSaldoDaConta({ dados: lerDocumento(conta) ?? {} }) < dados.valorAlvoCentavos;
    if (!reaberta && dados.situacao !== SITUACOES_DA_META.ativa) return;
    if (reaberta) {
      atualizarDocumento(transacao, metaRef, { situacao: SITUACOES_DA_META.ativa, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.meta,
        entidadeId: metaId,
        acao: ACOES_DO_HISTORICO_DA_META.reabertaPeloSaldo,
        antes: null,
        depois: null,
      });
    }
    const passadosEmAberto = lancamentos.docs.filter((lancamento) => {
      const item = lerDocumento(lancamento);
      return item.excluidoEm === null && !item.quitado && obterMesDaData({ data: item.vencimento }) < mesAtual;
    });
    const doMes = lancamentos.docs.find((lancamento) => lancamento.id === lancamentoDoMesRef.id && lerDocumento(lancamento).excluidoEm === null);
    const plano = planejarMes({ dados, guardadoCentavos: lerSaldoDaConta({ dados: lerDocumento(conta) ?? {} }), mesAtual, contexto, guardadoNoMesCentavos: lerDocumento(doMes)?.pagoCentavos ?? 0 });
    const livre = ehReserva(dados) || !dados.prazoMes;
    const valorDoMes = livre ? (lerDocumento(doMes)?.pagoCentavos ?? 0) : doMes ? Math.max(plano.sugestaoCentavos, lerDocumento(doMes).pagoCentavos as number) : plano.sugestaoCentavos;
    const concluida = plano.motivo === MOTIVOS_DO_PLANO_DA_META.concluida;
    const prazoVencido = !!dados.prazoMes && !ehReserva(dados) && mesAtual > dados.prazoMes;
    const mesJaFoiExcluido = !doMes && lancamentos.docs.some((lancamento) => lancamento.id === lancamentoDoMesRef.id);
    const mudaOMes = !concluida && !prazoVencido && !mesJaFoiExcluido && (!doMes ? livre || plano.sugestaoCentavos > 0 : lerDocumento(doMes).valorCentavos !== valorDoMes || livre !== !!lerDocumento(doMes).aporteLivre);
    if (passadosEmAberto.length === 0 && !mudaOMes && !concluida && !reaberta) return;

    for (const lancamento of passadosEmAberto) fecharLancamentoEmAberto({ transacao, familiaId, referencia: lancamento.ref, dados: lerDocumento(lancamento), uid });
    if (concluida) {
      if (doMes && !lerDocumento(doMes).quitado) fecharLancamentoEmAberto({ transacao, familiaId, referencia: doMes.ref, dados: lerDocumento(doMes), uid });
      atualizarDocumento(transacao, metaRef, { situacao: SITUACOES_DA_META.concluida, atualizadoEm: FieldValue.serverTimestamp() });
    } else if (mudaOMes && doMes) {
      const pago = lerDocumento(doMes).pagoCentavos as number;
      atualizarDocumento(transacao, doMes.ref, { aporteLivre:livre, valorCentavos: valorDoMes, quitado: pago >= valorDoMes, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.lancamento,
        entidadeId: doMes.id,
        acao: ACOES_DO_HISTORICO_DA_META.ajustadoPelaMeta,
        antes: { valorCentavos: lerDocumento(doMes).valorCentavos },
        depois: { valorCentavos: valorDoMes },
      });
    } else if (mudaOMes) {
      const { fim } = obterIntervaloDoMes({ mes: mesAtual });
      gravarDocumento(transacao, banco.doc(`familias/${familiaId}/categorias/${ID_DA_CATEGORIA_DE_METAS}`), CATEGORIA_DE_METAS, { merge: true });
      gravarDocumento(transacao, lancamentoDoMesRef, {
        tipo: "despesa",
        titulo: dados.nome,
        valorCentavos: valorDoMes,
        ...(livre?{aporteLivre:true}:{}),
        vencimento: fim,
        competencia: fim,
        categoriaId: ID_DA_CATEGORIA_DE_METAS,
        contaId: dados.contaOrigemId ?? null,
        contaDestinoId: dados.contaId,
        origem: ORIGENS_DE_LANCAMENTO.meta,
        metaId,
        fixoId: null,
        valorEstimado: false,
        pagoCentavos: 0,
        quitado: livre,
        observacao: null,
        excluidoEm: null,
        criadoPor: uid,
        criadoEm: FieldValue.serverTimestamp(),
      });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.lancamento,
        entidadeId: lancamentoDoMesRef.id,
        acao: ACOES_DO_HISTORICO_DA_META.criadoPelaMeta,
        antes: null,
        depois: { valorCentavos: valorDoMes },
      });
    }
    atualizarDocumento(transacao, banco.doc(`familias/${familiaId}`), { versao: FieldValue.increment(1) });
  });
}

function fecharLancamentoEmAberto({
  transacao,
  familiaId,
  referencia,
  dados,
  uid,
}: {
  transacao: Transaction;
  familiaId: string;
  referencia: DocumentReference;
  dados: DocumentData;
  uid: string;
}): void {
  if (dados.excluidoEm !== null || dados.quitado) return;
  const pago = dados.pagoCentavos as number;
  if (pago > 0) {
    atualizarDocumento(transacao, referencia, { valorCentavos: pago, quitado: true, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
  } else {
    atualizarDocumento(transacao, referencia, { excluidoEm: FieldValue.serverTimestamp(), atualizadoPor: uid });
  }
  registrarHistorico({
    transacao,
    familiaId,
    uid,
    entidade: ENTIDADES_DO_HISTORICO.lancamento,
    entidadeId: referencia.id,
    acao: ACOES_DO_HISTORICO_DA_META.fechadoPelaMeta,
    antes: { valorCentavos: dados.valorCentavos, pagoCentavos: pago },
    depois: pago > 0 ? { valorCentavos: pago } : { excluido: true },
  });
}

function planejarMes({
  dados,
  guardadoCentavos,
  mesAtual,
  contexto,
  guardadoNoMesCentavos,
}: {
  dados: DocumentData;
  guardadoCentavos: number;
  mesAtual: string;
  contexto: ContextoDeFolga;
  guardadoNoMesCentavos: number;
}): SugestaoDoMes {
  const guardadoAntesDoMes = guardadoCentavos - guardadoNoMesCentavos;
  if (guardadoCentavos >= dados.valorAlvoCentavos) return calcularSugestaoDoMes({ faltaCentavos: 0, mesesRestantes: 1, folgaDoMesCentavos: 0, folgasAnterioresCentavos: [] });
  const regra:RegraMensal=dados.regraMensal;
  if(regra && !dados.prazoMes){
    const baseCentavos=regra.valorCentavos??
      Number((BigInt(regra.fixos!.reduce((s,id)=>s+(contexto.entradas.get(id)??0),0))*BigInt(regra.pontosBase!)+5000n)/10000n);
    return {baseCentavos,sugestaoCentavos:Math.min(baseCentavos,dados.valorAlvoCentavos-guardadoAntesDoMes),motivo:MOTIVOS_DO_PLANO_DA_META.mesNormal};
  }
  if (!dados.prazoMes && !ehReserva(dados)) return {baseCentavos:0,sugestaoCentavos:0,motivo:MOTIVOS_DO_PLANO_DA_META.mesNormal};
  if (ehReserva(dados)) {
    const baseCentavos = Math.ceil(contexto.salarioCentavos / 10);
    return { baseCentavos, sugestaoCentavos: Math.min(baseCentavos, dados.valorAlvoCentavos-guardadoAntesDoMes), motivo:MOTIVOS_DO_PLANO_DA_META.mesNormal };
  }
  return calcularSugestaoDoMes({
    faltaCentavos: dados.valorAlvoCentavos - guardadoAntesDoMes,
    mesesRestantes: contarMesesEntre({ primeiro: mesAtual, ultimo: dados.prazoMes }),
    folgaDoMesCentavos: contexto.folgaDoMesCentavos,
    folgasAnterioresCentavos: contexto.folgasAnterioresCentavos,
  });
}

async function montarContextoDeFolga({ familiaId, mesAtual, hoje, incluirCaixa = false }: { familiaId: string; mesAtual: string; hoje: string; incluirCaixa?: boolean }): Promise<ContextoDeFolga> {
  const primeiroMes = somarMeses({ mes: mesAtual, meses: -MESES_ANTERIORES_DA_MEDIA });
  const inicio = obterIntervaloDoMes({ mes: primeiroMes }).inicio;
  const fim = obterIntervaloDoMes({ mes: mesAtual }).fim;
  const {indexada,corte}=await consultas.familia(familiaId);
  const [originais, cobrancas, recorrencias, contas] = await Promise.all([
    listarLancamentosPorVencimento({ familiaId, inicio, fim, incluirAtrasados: incluirCaixa }),
    listarFaturasPorVencimento({ familiaId, inicio: incluirCaixa && !indexada ? "0001-01-01" : inicio, fim, hoje, comPendencias: indexada }),
    lerAssinaturas(familiaId),
    incluirCaixa ? listarContasDaFamilia({ familiaId }) : [],
  ]);
  const lancamentos=originais.filter(l=>considerar(corte,l));
  const faturas=cobrancas.filter(f=>considerar(corte,f,"f"));
  const aportesPorMeta = new Map<string, Map<string, number>>();
  const folgaPorMes = new Map<string, number>();
  for (const lancamento of lancamentos) {
    if(corte && lancamento.vencimento<corte.inicio) continue;
    const mes = obterMesDaData({ data: lancamento.vencimento });
    if (lancamento.metaId !== null) {
      const pagos = aportesPorMeta.get(lancamento.metaId) ?? new Map<string, number>();
      pagos.set(mes, (pagos.get(mes) ?? 0) + lancamento.pagoCentavos);
      aportesPorMeta.set(lancamento.metaId, pagos);
      continue;
    }
    folgaPorMes.set(mes, (folgaPorMes.get(mes) ?? 0) + (lancamento.tipo === "entrada" ? lancamento.valorCentavos : -lancamento.valorCentavos + lancamento.noCreditoCentavos));
  }
  for (const fatura of faturas) {
    if(corte && fatura.vencimento<corte.inicio) continue;
    const mes = obterMesDaData({ data: fatura.vencimento });
    folgaPorMes.set(mes, (folgaPorMes.get(mes) ?? 0) - (fatura.totalCentavos - fatura.roladoCentavos));
  }
  const folgasAnterioresCentavos: number[] = [];
  for (let indice = MESES_ANTERIORES_DA_MEDIA; indice >= 1; indice--) {
    const mes = somarMeses({ mes: mesAtual, meses: -indice });
    if (folgaPorMes.has(mes)) folgasAnterioresCentavos.push(folgaPorMes.get(mes) ?? 0);
  }
  const estimado = projetarAssinaturas(mesAtual, recorrencias,corte?.inicio).previsto(mesAtual);
  const caixaLivreCentavos = contas.reduce((s,c) => s + (c.tipo === "reserva" ? 0 : c.saldoCentavos),0)
    - lancamentos.reduce((s,l) => s + (!l.metaId && l.tipo === "despesa" ? l.abertoCentavos : 0),0)
    - faturas.reduce((s,f) => s + Math.max(0,f.abertoCentavos),0) - estimado;
  const salarioCentavos = lancamentos.filter(l=>l.tipo==="entrada" && l.categoriaId==="salario" && l.vencimento.startsWith(mesAtual) && !/^13[º°]/.test(l.titulo??"")).reduce((s,l)=>s+l.valorCentavos,0);
  const entradas=new Map<string,number>();
  for(const l of lancamentos) if(l.fixoId && l.tipo==="entrada" && l.vencimento.startsWith(mesAtual) && (!corte || l.vencimento>=corte.inicio))
    entradas.set(l.fixoId,(entradas.get(l.fixoId)??0)+l.valorCentavos);
  return { entradas,salarioCentavos, caixaLivreCentavos, aportesPorMeta, folgaDoMesCentavos: (folgaPorMes.get(mesAtual) ?? 0) - estimado, folgasAnterioresCentavos };
}

function paraMetaDto({
  id,
  dados,
  guardadoCentavos,
  mesAtual,
  contexto,
  lancamentoId,
  guardadoNoMesCentavos,
}: {
  id: string;
  dados: DocumentData;
  guardadoCentavos: number;
  mesAtual: string;
  contexto: ContextoDeFolga;
  lancamentoId: string | null;
  guardadoNoMesCentavos: number;
}): MetaDto {
  const prazoVencido = !!dados.prazoMes && !ehReserva(dados) && mesAtual > dados.prazoMes;
  const ativa = dados.situacao === SITUACOES_DA_META.ativa;
  const sugestao = planejarMes({ dados, guardadoCentavos, mesAtual, contexto, guardadoNoMesCentavos });
  const media =
    contexto.folgasAnterioresCentavos.length > 0
      ? Math.round(contexto.folgasAnterioresCentavos.reduce((total, folga) => total + folga, 0) / contexto.folgasAnterioresCentavos.length)
      : null;
  return {
    id,
    regraMensal:dados.regraMensal??null,
    nome: dados.nome, reservaEmergencia:ehReserva(dados),
    valorAlvoCentavos: dados.valorAlvoCentavos,
    guardadoCentavos,
    faltaCentavos: Math.max(0, dados.valorAlvoCentavos - guardadoCentavos),
    primeiroMes: dados.primeiroMes,
    prazoMes: ehReserva(dados) ? null : dados.prazoMes,
    situacao: dados.situacao,
    contaId: dados.contaId,
    contaOrigemId: dados.contaOrigemId ?? null,
    aportesPorVencimento: Array.from({ length: MESES_ANTERIORES_DA_MEDIA + 1 }, (_, indice) => {
      const mes = somarMeses({ mes: mesAtual, meses: indice - MESES_ANTERIORES_DA_MEDIA });
      return { mes, pagoCentavos: contexto.aportesPorMeta.get(id)?.get(mes) ?? 0 };
    }),
    prazoVencido: ativa && prazoVencido,
    plano:
      ativa && !prazoVencido && mesAtual >= dados.primeiroMes
        ? {
            mes: mesAtual,
            recomendadoCentavos: 0,
            sugestaoCentavos: sugestao.sugestaoCentavos,
            baseCentavos: sugestao.baseCentavos,
            motivo: sugestao.motivo,
            folgaDoMesCentavos: contexto.folgaDoMesCentavos,
            mediaDaFolgaCentavos: media,
            lancamentoId,
            guardadoNoMesCentavos,
          }
        : null,
  };
}

function montarIdDoLancamentoDaMeta({ metaId, mes }: { metaId: string; mes: string }): string {
  return `meta_${metaId}_${mes}`;
}

function lerSaldoDaConta({ dados }: { dados: DocumentData }): number {
  return ((dados.saldoInicialCentavos as number | undefined) ?? 0) + ((dados.efeitosAcumuladosCentavos as number | undefined) ?? 0);
}

function ordemDaSituacao(situacao: SituacaoDaMeta): number {
  return situacao === SITUACOES_DA_META.ativa ? 0 : situacao === SITUACOES_DA_META.concluida ? 1 : 2;
}

async function obterHojeDaFamilia({ familiaId }: { familiaId: string }): Promise<string> {
  const familia = await obterBanco().doc(`familias/${familiaId}`).get();
  return obterHojeNoFuso({ fuso: lerDocumento(familia)?.fuso });
}

function erroDeMetaNaoEncontrada(): ErroDeNegocio {
  return new ErroDeNegocio({ codigo: "meta_nao_encontrada", mensagem: "Meta não encontrada.", status: 404 });
}

export function ehReserva(dados:{nome?:string;reservaEmergencia?:boolean}){
  return dados.reservaEmergencia ?? /^reserva (de )?emerg[eê]ncia$/i.test(dados.nome?.trim()??"");
}
