import type { Query } from "firebase-admin/firestore";

// Mantém o filtro por família e período mesmo durante a construção do índice.
export async function consultarComIndice(
  nome: "pendencias" | "quitados" | "avisos",
  principal: Query,
  alternativa: Query,
) {
  try {
    return await principal.get();
  } catch (erro) {
    if (!(erro instanceof Error) || (erro as { code?: number }).code !== 9 ||
        !/\bindex(?:es)?\b/i.test(erro.message)) throw erro;
    console.warn(JSON.stringify({ nivel: "aviso", tipo: "indice_indisponivel", consulta: nome }));
    return alternativa.get();
  }
}
