import { ehPacoteLegado } from "../cifra/criptografia.ts";
import { obterHojeNoFuso } from "../dominio/datas.ts";
import { gravarDocumento, atualizarDocumento } from "../cifra/cifraNoFirestore.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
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

const REFERENCIAS_DE_CONTA = [
  { colecao: "ajustes", campo: "contaId" },
  { colecao: "transferencias", campo: "origemId" },
  { colecao: "transferencias", campo: "destinoId" },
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
    .filter((documento) => lerDocumento(documento).ativa === true)
    .map((documento): ContaDto => {
      const dados = lerDocumento(documento);
      const saldoInicialCentavos = dados.saldoInicialCentavos as number;
      return {
        id: documento.id,
        nome: ehPacoteLegado(dados.nome) ? (documento.id === ID_DA_CONTA_PADRAO ? CONTA_PADRAO.nome : "Conta indisponível") : dados.nome as string,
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
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "contas" });

  const contaRef = obterBanco().collection(`familias/${familiaId}/contas`).doc();
  if (tipo === "reserva") throw erroDeContaDeMeta();
  const dados = { nome, tipo, saldoInicialCentavos, efeitosAcumuladosCentavos: 0, ativa: true };

  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia,
    pedido: { operacao: "conta", dados },
    acao: async (transacao) => {
      gravarDocumento(transacao, contaRef, { ...dados, criadoPor: uid, criadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({ transacao, familiaId, uid, entidade: ENTIDADES_DO_HISTORICO.conta, entidadeId: contaRef.id, acao: ACOES_DO_HISTORICO_DA_CONTA.criada, antes: null, depois: dados });
      return { id: contaRef.id, nome, tipo, saldoInicialCentavos, saldoCentavos: saldoInicialCentavos, padrao: false };
    },
  });
}

export async function renomearConta({ familiaId, uid, contaId, nome }: { familiaId: string; uid: string; contaId: string; nome: string }): Promise<ContaDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "renomear" });
  const banco = obterBanco();
  const contaRef = banco.doc(`familias/${familiaId}/contas/${contaId}`);
  await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const conta = await transacao.get(contaRef);
      if (contaId === ID_DA_CONTA_PADRAO && !conta.exists) {
        gravarDocumento(transacao, contaRef, { ...CONTA_PADRAO, nome, saldoInicialCentavos: 0, efeitosAcumuladosCentavos: 0, ativa: true, criadoPor: uid, criadoEm: FieldValue.serverTimestamp() });
      } else {
        if (lerDocumento(conta)?.ativa !== true) throw erroDeContaNaoEncontrada();
        if (lerDocumento(conta)?.tipo === "reserva") throw erroDeContaDeMeta();
        atualizarDocumento(transacao, contaRef, { nome, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      }
      registrarHistorico({ transacao, familiaId, uid, entidade: ENTIDADES_DO_HISTORICO.conta, entidadeId: contaId, acao: ACOES_DO_HISTORICO_DA_CONTA.renomeada, antes: { nome: lerDocumento(conta)?.nome ?? CONTA_PADRAO.nome }, depois: { nome } });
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
  await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const [conta, destino] = await Promise.all([transacao.get(contaRef), transacao.get(destinoRef)]);
      const retomada = lerDocumento(conta)?.ativa === false && lerDocumento(conta)?.movidaPara === contaDestinoId;
      if (!retomada && lerDocumento(conta)?.ativa !== true) throw erroDeContaNaoEncontrada();
      if (lerDocumento(conta)?.tipo === "reserva" || lerDocumento(destino)?.tipo === "reserva") throw erroDeContaDeMeta();
      const destinoEhPadraoAindaNaoCriada = contaDestinoId === ID_DA_CONTA_PADRAO && !destino.exists;
      if (!destinoEhPadraoAindaNaoCriada && lerDocumento(destino)?.ativa !== true) {
        throw new ErroDeNegocio({ codigo: "conta_de_destino_invalida", mensagem: "Escolha outra conta para receber os lançamentos.", status: 400 });
      }
      // O saldo e as referências mudam juntos, inclusive em uma repetição após falha.
      const referencias = await Promise.all(REFERENCIAS_DE_CONTA.map(async ({ colecao, campo }) => {
        const consulta = contaRef.parent.parent!.collection(colecao).where(campo, "==", contaId);
        return { campo, documentos: (await transacao.get(consulta)).docs };
      }));
      for (const { campo, documentos } of referencias) {
        for (const doc of documentos) atualizarDocumento(transacao, doc.ref, { [campo]: contaDestinoId });
      }
      const dados = lerDocumento(conta) ?? {};
      const saldoInicialCentavos = dados.saldoInicialCentavos as number;
      const efeitosCentavos = (dados.efeitosAcumuladosCentavos as number | undefined) ?? 0;
      if (destinoEhPadraoAindaNaoCriada) {
        gravarDocumento(transacao, destinoRef, { ...CONTA_PADRAO, saldoInicialCentavos, efeitosAcumuladosCentavos: efeitosCentavos, ativa: true, criadoPor: uid, criadoEm: FieldValue.serverTimestamp() });
      } else {
        const destinoAtual = lerDocumento(destino) ?? {};
        atualizarDocumento(transacao, destinoRef, {
          saldoInicialCentavos: (destinoAtual.saldoInicialCentavos as number) + saldoInicialCentavos,
          efeitosAcumuladosCentavos: ((destinoAtual.efeitosAcumuladosCentavos as number | undefined) ?? 0) + efeitosCentavos,
        });
      }
      atualizarDocumento(transacao, contaRef, {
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

}

function erroDeContaDeMeta(): ErroDeNegocio {
  return new ErroDeNegocio({ codigo: "conta_de_meta_protegida", mensagem: "A conta de uma meta é cuidada pela própria meta.", status: 409 });
}

function erroDeContaNaoEncontrada(): ErroDeNegocio {
  return new ErroDeNegocio({ codigo: "conta_nao_encontrada", mensagem: "Conta não encontrada.", status: 404 });
}

export async function transferir(familiaId: string, uid: string, chaveDeIdempotencia: string,
  dados: { origemId: string; destinoId: string; valorCentavos: number }) {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "transferir" });
  const familia = obterBanco().collection("familias").doc(familiaId);
  const movimento = familia.collection("transferencias").doc();
  const refs = [dados.origemId, dados.destinoId].map(id => familia.collection("contas").doc(id));
  return executarEmTransacao({ familiaId, uid, chaveDeIdempotencia, pedido: { operacao: "transferir", dados },
    acao: async transacao => {
      const data = obterHojeNoFuso({ fuso: lerDocumento(await transacao.get(familia))?.fuso });
      const contas = await Promise.all(refs.map(ref => transacao.get(ref)));
      const [origem, destino] = contas.map(doc => lerDocumento(doc) ?? (doc.id === ID_DA_CONTA_PADRAO ? CONTA_PADRAO : undefined));
      if (!origem?.ativa || !destino?.ativa || origem.tipo === "reserva" || destino.tipo === "reserva") {
        throw new ErroDeNegocio({ codigo: "transferencia_invalida", status: 400, mensagem: "Escolha duas contas ativas fora das metas." });
      }
      const somas = await lerParaSomar({ transacao, referencias: refs });
      refs.forEach((referencia, i) => somas.somar({ referencia,
        deltas: { efeitosAcumuladosCentavos: i === 0 ? -dados.valorCentavos : dados.valorCentavos },
        dadosSeNaoExistir: referencia.id === ID_DA_CONTA_PADRAO ? CONTA_PADRAO : undefined }));
      somas.gravar();
      const descricao = origem.nome + " → " + destino.nome;
      gravarDocumento(transacao, movimento, { ...dados, data, criadoEm: FieldValue.serverTimestamp(), criadoPor: uid });
      registrarHistorico({ transacao, familiaId, uid, entidade: "transferencia", entidadeId: movimento.id,
        acao: "transferida", antes: null, depois: { ...dados, titulo: descricao } });
      return { id: movimento.id };
    }
  });
}
