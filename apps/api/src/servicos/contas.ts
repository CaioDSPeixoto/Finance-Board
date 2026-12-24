import { FieldValue } from "firebase-admin/firestore";
import { CONTA_PADRAO, ID_DA_CONTA_PADRAO, PAPEIS_QUE_ESCREVEM, PAPEIS_QUE_LEEM, type TipoDeConta } from "../dominio/tipos.ts";
import { obterBanco } from "../firebase.ts";
import { registrarHistorico } from "./historico.ts";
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
      registrarHistorico({ transacao, familiaId, uid, entidade: "conta", entidadeId: contaRef.id, acao: "criada", antes: null, depois: dados });
      return { id: contaRef.id, nome, tipo, saldoInicialCentavos, saldoCentavos: saldoInicialCentavos, padrao: false };
    },
  });
}
