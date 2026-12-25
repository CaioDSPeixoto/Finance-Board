import { FieldValue } from "firebase-admin/firestore";
import {
  ACOES_DO_HISTORICO_DA_CONTA,
  CONTA_PADRAO,
  ENTIDADES_DO_HISTORICO,
  ID_DA_CONTA_PADRAO,
  PAPEIS_QUE_ESCREVEM,
  PAPEIS_QUE_EXCLUEM,
  PAPEIS_QUE_LEEM,
  type TipoDeConta,
} from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterBanco } from "../firebase.ts";
import { registrarHistorico } from "./historico.ts";
import { lerParaSomar } from "./somasNaTransacao.ts";
import { exigirPapel } from "./permissoes.ts";
import { executarEmTransacao } from "./transacoes.ts";

export type ContaDto = {
  id: string;
  nome: string;
  tipo: TipoDeConta;
  saldoInicialCentavos: number;
  saldoCentavos: number;
  padrao: boolean;
};

const MAXIMO_DE_ESCRITAS_POR_LOTE = 400;
const REFERENCIAS_DE_CONTA = [
  { colecao: "lancamentos", campo: "contaId" },
  { colecao: "pagamentos", campo: "contaId" },
  { colecao: "fixos", campo: "contaId" },
  { colecao: "cartoes", campo: "contaId" },
  { colecao: "metas", campo: "contaOrigemId" },
] as const;

export async function listarContas({ familiaId, uid }: { familiaId: string; uid: string }): Promise<ContaDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  return listarContasDaFamilia({ familiaId });
}

export async function listarContasDaFamilia({ familiaId }: { familiaId: string }): Promise<ContaDto[]> {
  const snapshot = await obterBanco().collection(`familias/${familiaId}/contas`).get();
  const contas = snapshot.docs
    .filter((documento) => documento.data().ativa === true)
    .map((documento): ContaDto => {
      const dados = documento.data();
      const saldoInicialCentavos = dados.saldoInicialCentavos as number;
      return {
        id: documento.id,
        nome: dados.nome as string,
        tipo: dados.tipo as TipoDeConta,
        saldoInicialCentavos,
        saldoCentavos: saldoInicialCentavos + ((dados.efeitosAcumuladosCentavos as number | undefined) ?? 0),
        padrao: documento.id === ID_DA_CONTA_PADRAO,
      };
    });
  if (!contas.some((conta) => conta.padrao)) {
    contas.push({ id: ID_DA_CONTA_PADRAO, nome: CONTA_PADRAO.nome, tipo: CONTA_PADRAO.tipo, saldoInicialCentavos: 0, saldoCentavos: 0, padrao: true });
  }
  return contas.sort((a, b) => Number(b.padrao) - Number(a.padrao) || a.nome.localeCompare(b.nome, "pt-BR"));
}

export async function criarConta({
  familiaId,
  uid,
  nome,
  tipo,
  saldoInicialCentavos,
  chaveDeIdempotencia,
}: {
  familiaId: string;
  uid: string;
  nome: string;
  tipo: TipoDeConta;
  saldoInicialCentavos: number;
  chaveDeIdempotencia: string | undefined;
}): Promise<ContaDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });

  const contaRef = obterBanco().collection(`familias/${familiaId}/contas`).doc();
  const dados = { nome, tipo, saldoInicialCentavos, efeitosAcumuladosCentavos: 0, ativa: true };

  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia,
    acao: async (transacao) => {
      transacao.set(contaRef, { ...dados, criadoPor: uid, criadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({ transacao, familiaId, uid, entidade: ENTIDADES_DO_HISTORICO.conta, entidadeId: contaRef.id, acao: ACOES_DO_HISTORICO_DA_CONTA.criada, antes: null, depois: dados });
      return { id: contaRef.id, nome, tipo, saldoInicialCentavos, saldoCentavos: saldoInicialCentavos, padrao: false };
    },
  });
}

export async function renomearConta({ familiaId, uid, contaId, nome }: { familiaId: string; uid: string; contaId: string; nome: string }): Promise<ContaDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });
  const banco = obterBanco();
  const contaRef = banco.doc(`familias/${familiaId}/contas/${contaId}`);
  await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const conta = await transacao.get(contaRef);
      if (contaId === ID_DA_CONTA_PADRAO && !conta.exists) {
        transacao.set(contaRef, { ...CONTA_PADRAO, nome, saldoInicialCentavos: 0, efeitosAcumuladosCentavos: 0, ativa: true, criadoPor: uid, criadoEm: FieldValue.serverTimestamp() });
      } else {
        if (conta.data()?.ativa !== true) throw erroDeContaNaoEncontrada();
        if (conta.data()?.tipo === "reserva") throw erroDeContaDeMeta();
        transacao.update(contaRef, { nome, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      }
      registrarHistorico({ transacao, familiaId, uid, entidade: ENTIDADES_DO_HISTORICO.conta, entidadeId: contaId, acao: ACOES_DO_HISTORICO_DA_CONTA.renomeada, antes: { nome: conta.data()?.nome ?? CONTA_PADRAO.nome }, depois: { nome } });
      return null;
    },
  });
  const renomeada = (await listarContasDaFamilia({ familiaId })).find((conta) => conta.id === contaId);
  if (!renomeada) throw erroDeContaNaoEncontrada();
  return renomeada;
}

/** Leva lançamentos, pagamentos, fixos, cartões, metas e o saldo para a conta de destino e desativa a conta. */
export async function excluirConta({ familiaId, uid, contaId, contaDestinoId }: { familiaId: string; uid: string; contaId: string; contaDestinoId: string }): Promise<void> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_EXCLUEM });
  if (contaId === ID_DA_CONTA_PADRAO) {
    throw new ErroDeNegocio({ codigo: "conta_padrao_protegida", mensagem: "A conta padrão não pode ser excluída. Você pode mudar o nome dela.", status: 409 });
  }
  if (contaId === contaDestinoId) {
    throw new ErroDeNegocio({ codigo: "conta_de_destino_invalida", mensagem: "Escolha outra conta para receber os lançamentos.", status: 400 });
  }
  const banco = obterBanco();
  const metasDaConta = await banco.collection(`familias/${familiaId}/metas`).where("contaId", "in", [contaId, contaDestinoId]).limit(1).get();
  if (!metasDaConta.empty) throw erroDeContaDeMeta();
  const contaRef = banco.doc(`familias/${familiaId}/contas/${contaId}`);
  const destinoRef = banco.doc(`familias/${familiaId}/contas/${contaDestinoId}`);
  const contaAtual = (await contaRef.get()).data();
  const retomandoExclusaoInterrompida = contaAtual?.ativa === false && contaAtual.movidaPara === contaDestinoId;

  if (!retomandoExclusaoInterrompida) await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const [conta, destino] = await Promise.all([transacao.get(contaRef), transacao.get(destinoRef)]);
      if (conta.data()?.ativa !== true) throw erroDeContaNaoEncontrada();
      const destinoEhPadraoAindaNaoCriada = contaDestinoId === ID_DA_CONTA_PADRAO && !destino.exists;
      if (!destinoEhPadraoAindaNaoCriada && destino.data()?.ativa !== true) {
        throw new ErroDeNegocio({ codigo: "conta_de_destino_invalida", mensagem: "Escolha outra conta para receber os lançamentos.", status: 400 });
      }
      const dados = conta.data() ?? {};
      const saldoInicialCentavos = dados.saldoInicialCentavos as number;
      const efeitosCentavos = (dados.efeitosAcumuladosCentavos as number | undefined) ?? 0;
      if (destinoEhPadraoAindaNaoCriada) {
        transacao.set(destinoRef, { ...CONTA_PADRAO, saldoInicialCentavos, efeitosAcumuladosCentavos: efeitosCentavos, ativa: true, criadoPor: uid, criadoEm: FieldValue.serverTimestamp() });
      } else {
        const destinoAtual = destino.data() ?? {};
        transacao.update(destinoRef, {
          saldoInicialCentavos: (destinoAtual.saldoInicialCentavos as number) + saldoInicialCentavos,
          efeitosAcumuladosCentavos: ((destinoAtual.efeitosAcumuladosCentavos as number | undefined) ?? 0) + efeitosCentavos,
        });
      }
      transacao.update(contaRef, {
        ativa: false,
        movidaPara: contaDestinoId,
        saldoInicialCentavos: 0,
        efeitosAcumuladosCentavos: 0,
        atualizadoPor: uid,
        atualizadoEm: FieldValue.serverTimestamp(),
      });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: ENTIDADES_DO_HISTORICO.conta,
        entidadeId: contaId,
        acao: ACOES_DO_HISTORICO_DA_CONTA.excluida,
        antes: { nome: dados.nome, saldoInicialCentavos, efeitosAcumuladosCentavos: efeitosCentavos },
        depois: { movidaPara: contaDestinoId },
      });
      return null;
    },
  });

  await moverReferencias({ familiaId, contaId, contaDestinoId });
  await moverEfeitosQueChegaramDepois({ familiaId, uid, contaId, contaDestinoId });
}

async function moverReferencias({ familiaId, contaId, contaDestinoId }: { familiaId: string; contaId: string; contaDestinoId: string }): Promise<void> {
  const banco = obterBanco();
  for (const { colecao, campo } of REFERENCIAS_DE_CONTA) {
    const documentos = await banco.collection(`familias/${familiaId}/${colecao}`).where(campo, "==", contaId).get();
    for (let inicio = 0; inicio < documentos.docs.length; inicio += MAXIMO_DE_ESCRITAS_POR_LOTE) {
      const lote = banco.batch();
      for (const documento of documentos.docs.slice(inicio, inicio + MAXIMO_DE_ESCRITAS_POR_LOTE)) lote.update(documento.ref, { [campo]: contaDestinoId });
      await lote.commit();
    }
  }
}

async function moverEfeitosQueChegaramDepois({ familiaId, uid, contaId, contaDestinoId }: { familiaId: string; uid: string; contaId: string; contaDestinoId: string }): Promise<void> {
  const banco = obterBanco();
  const contaRef = banco.doc(`familias/${familiaId}/contas/${contaId}`);
  await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const destinoRef = banco.doc(`familias/${familiaId}/contas/${contaDestinoId}`);
      const efeitosCentavos = ((await transacao.get(contaRef)).data()?.efeitosAcumuladosCentavos as number | undefined) ?? 0;
      if (efeitosCentavos === 0) return null;
      const somas = await lerParaSomar({ transacao, referencias: [destinoRef] });
      somas.somar({ referencia: destinoRef, deltas: { efeitosAcumuladosCentavos: efeitosCentavos } });
      somas.gravar();
      transacao.update(contaRef, { efeitosAcumuladosCentavos: 0 });
      return null;
    },
  });
}

function erroDeContaDeMeta(): ErroDeNegocio {
  return new ErroDeNegocio({ codigo: "conta_de_meta_protegida", mensagem: "A conta de uma meta é cuidada pela própria meta.", status: 409 });
}

function erroDeContaNaoEncontrada(): ErroDeNegocio {
  return new ErroDeNegocio({ codigo: "conta_nao_encontrada", mensagem: "Conta não encontrada.", status: 404 });
}
