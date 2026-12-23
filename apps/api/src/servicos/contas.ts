import { FieldValue } from "firebase-admin/firestore";
import { PAPEIS_QUE_ESCREVEM, PAPEIS_QUE_LEEM, type TipoDeConta } from "../dominio/tipos.ts";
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
};

export async function listarContas({ familiaId, uid }: { familiaId: string; uid: string }): Promise<ContaDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  return listarContasDaFamilia({ familiaId });
}

export async function listarContasDaFamilia({ familiaId }: { familiaId: string }): Promise<ContaDto[]> {
  const snapshot = await obterBanco().collection(`familias/${familiaId}/contas`).get();

  return snapshot.docs
    .filter((documento) => documento.data().ativa === true)
    .map((documento) => {
      const dados = documento.data();
      const saldoInicialCentavos = dados.saldoInicialCentavos as number;
      return {
        id: documento.id,
        nome: dados.nome as string,
        tipo: dados.tipo as TipoDeConta,
        saldoInicialCentavos,
        saldoCentavos: saldoInicialCentavos + ((dados.efeitosAcumuladosCentavos as number | undefined) ?? 0),
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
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
      return { id: contaRef.id, nome, tipo, saldoInicialCentavos, saldoCentavos: saldoInicialCentavos };
    },
  });
}
