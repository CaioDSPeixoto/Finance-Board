import { versoesDosMembros } from "../cifra/chavesDaRequisicao.ts";
import { PERMISSOES, type Permissao } from "../dominio/tipos.ts";
import type { PapelNaFamilia } from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterBanco } from "../firebase.ts";
import { erroDeAcessoPendente } from "../cifra/errosDasChaves.ts";
import { carregarChaveDaFamilia } from "./chavesDoUsuario.ts";

export async function exigirPapel({
  familiaId,
  uid,
  papeisPermitidos, permissao,
}: {
  familiaId: string;
  uid: string;
  permissao?: Permissao;
  papeisPermitidos: readonly PapelNaFamilia[];
}): Promise<PapelNaFamilia> {
  const membro = await obterBanco().doc(`familias/${familiaId}/membros/${uid}`).get();
  if (!membro.exists || membro.data()?.familiaExcluida === true) {
    throw new ErroDeNegocio({ codigo: "familia_nao_encontrada", mensagem: "Família não encontrada.", status: 404 });
  }

  const papel = membro.data()?.papel as PapelNaFamilia;
  if (!papeisPermitidos.includes(papel) || (permissao && !permissoesDe(membro.data()).includes(permissao))) {
    throw new ErroDeNegocio({ codigo: "sem_permissao", mensagem: "Você não tem permissão para esta ação.", status: 403 });
  }
  if (!carregarChaveDaFamilia({ familiaId, membro: membro.data() })) {
    throw erroDeAcessoPendente();
  }
  const versoes = versoesDosMembros();
  if (!versoes.has(membro.ref.path)) versoes.set(membro.ref.path, membro.updateTime!.valueOf());
  return papel;
}

export function permissoesDe(dados?: { papel?: string; permissoes?: Permissao[] }): Permissao[] {
  if (dados?.papel === "dono") return [...PERMISSOES];
  if (dados?.papel !== "editor") return [];
  return dados.permissoes ?? [ "lancar", "editar", "pagar", "estornar", "contas", "renomear", "fixos", "editarFixos", "cartoes", "editarCartoes", "comprar", "faturas", "estornarFatura", "metas", "editarMetas" ];
}
