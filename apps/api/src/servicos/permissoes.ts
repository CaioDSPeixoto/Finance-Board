import type { PapelNaFamilia } from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterBanco } from "../firebase.ts";
import { erroDeAcessoPendente } from "../cifra/errosDasChaves.ts";
import { carregarChaveDaFamilia } from "./chavesDoUsuario.ts";

export async function exigirPapel({
  familiaId,
  uid,
  papeisPermitidos,
}: {
  familiaId: string;
  uid: string;
  papeisPermitidos: readonly PapelNaFamilia[];
}): Promise<PapelNaFamilia> {
  const membro = await obterBanco().doc(`familias/${familiaId}/membros/${uid}`).get();
  if (!membro.exists || membro.data()?.familiaExcluida === true) {
    throw new ErroDeNegocio({ codigo: "familia_nao_encontrada", mensagem: "Família não encontrada.", status: 404 });
  }

  const papel = membro.data()?.papel as PapelNaFamilia;
  if (!papeisPermitidos.includes(papel)) {
    throw new ErroDeNegocio({ codigo: "sem_permissao", mensagem: "Você não tem permissão para esta ação.", status: 403 });
  }
  if (!carregarChaveDaFamilia({ familiaId, membro: membro.data() })) {
    throw erroDeAcessoPendente();
  }
  return papel;
}
