import { ehPacoteLegado } from "../cifra/criptografia.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { obterHojeNoFuso, somarDias } from "../dominio/datas.ts";
import { ORIGENS_DE_LANCAMENTO, PAPEIS_QUE_LEEM, type TipoDeLancamento } from "../dominio/tipos.ts";
import { obterBanco } from "../firebase.ts";
import { exigirPapel } from "./permissoes.ts";

export type CategoriaDto = {
  id: string;
  nome: string;
  tipo: TipoDeLancamento;
  essencial: boolean;
  sistema: boolean;
  usosRecentes: number;
};

export type SugestaoDeDescricaoDto = {
  titulo: string;
  tipo: TipoDeLancamento;
  categoriaId: string;
  usos: number;
};

const DIAS_DO_HISTORICO_DE_USO = 90;
const QUANTIDADE_DE_SUGESTOES_DE_DESCRICAO = 30;
const ORIGENS_LANCADAS_A_MAO: readonly string[] = [ORIGENS_DE_LANCAMENTO.normal, ORIGENS_DE_LANCAMENTO.compraNoCartao];

export async function listarCategorias({ familiaId, uid }: { familiaId: string; uid: string }): Promise<CategoriaDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const [snapshot, lancamentos] = await Promise.all([
    obterBanco().collection(`familias/${familiaId}/categorias`).get(),
    listarLancamentosRecentesLancadosAMao({ familiaId }),
  ]);
  const usosPorCategoria = new Map<string, number>();
  for (const lancamento of lancamentos) {
    usosPorCategoria.set(lancamento.categoriaId, (usosPorCategoria.get(lancamento.categoriaId) ?? 0) + 1);
  }
  return snapshot.docs
    .filter((documento) => lerDocumento(documento).ativa === true)
    .map((documento) => {
      const dados = lerDocumento(documento);
      return {
        id: documento.id,
        nome: ehPacoteLegado(dados.nome) ? "Categoria indisponível" : dados.nome as string,
        tipo: dados.tipo as TipoDeLancamento,
        essencial: dados.essencial as boolean,
        sistema: dados.sistema as boolean,
        usosRecentes: usosPorCategoria.get(documento.id) ?? 0,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export async function listarSugestoesDeDescricao({ familiaId, uid }: { familiaId: string; uid: string }): Promise<SugestaoDeDescricaoDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const lancamentos = await listarLancamentosRecentesLancadosAMao({ familiaId });
  const sugestoes = new Map<string, SugestaoDeDescricaoDto & { categorias: Map<string, number> }>();
  for (const lancamento of lancamentos) {
    if (!lancamento.titulo || ehPacoteLegado(lancamento.titulo)) continue;
    const chave = `${lancamento.tipo}|${lancamento.titulo.trim().toLocaleLowerCase("pt-BR")}`;
    const sugestao = sugestoes.get(chave) ?? { titulo: lancamento.titulo.trim(), tipo: lancamento.tipo, categoriaId: lancamento.categoriaId, usos: 0, categorias: new Map() };
    sugestao.usos += 1;
    sugestao.categorias.set(lancamento.categoriaId, (sugestao.categorias.get(lancamento.categoriaId) ?? 0) + 1);
    sugestoes.set(chave, sugestao);
  }
  return [...sugestoes.values()]
    .map(({ categorias, ...sugestao }) => ({
      ...sugestao,
      categoriaId: [...categorias.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? sugestao.categoriaId,
    }))
    .sort((a, b) => b.usos - a.usos || a.titulo.localeCompare(b.titulo, "pt-BR"))
    .slice(0, QUANTIDADE_DE_SUGESTOES_DE_DESCRICAO);
}

async function listarLancamentosRecentesLancadosAMao({
  familiaId,
}: {
  familiaId: string;
}): Promise<{ titulo: string | null; tipo: TipoDeLancamento; categoriaId: string }[]> {
  const banco = obterBanco();
  const familia = await banco.doc(`familias/${familiaId}`).get();
  const desde = somarDias({ data: obterHojeNoFuso({ fuso: lerDocumento(familia)?.fuso }), dias: -DIAS_DO_HISTORICO_DE_USO });
  const snapshot = await banco.collection(`familias/${familiaId}/lancamentos`).where("competencia", ">=", desde).get();
  return snapshot.docs
    .map((documento) => lerDocumento(documento))
    .filter((dados) => dados.excluidoEm === null && ORIGENS_LANCADAS_A_MAO.includes(dados.origem) && (dados.parcelaNumero ?? 1) === 1)
    .map((dados) => ({ titulo: ehPacoteLegado(dados.titulo) ? null : (dados.titulo as string | null) ?? null, tipo: dados.tipo as TipoDeLancamento, categoriaId: dados.categoriaId as string }));
}
