import { PAPEIS_QUE_LEEM, type TipoDeLancamento } from "../dominio/tipos.ts";
import { obterBanco } from "../firebase.ts";
import { exigirPapel } from "./permissoes.ts";

export type CategoriaDto = {
  id: string;
  nome: string;
  tipo: TipoDeLancamento;
  essencial: boolean;
  sistema: boolean;
};

export async function listarCategorias({ familiaId, uid }: { familiaId: string; uid: string }): Promise<CategoriaDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });

  const snapshot = await obterBanco().collection(`familias/${familiaId}/categorias`).get();
  return snapshot.docs
    .filter((documento) => documento.data().ativa === true)
    .map((documento) => {
      const dados = documento.data();
      return {
        id: documento.id,
        nome: dados.nome as string,
        tipo: dados.tipo as TipoDeLancamento,
        essencial: dados.essencial as boolean,
        sistema: dados.sistema as boolean,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
