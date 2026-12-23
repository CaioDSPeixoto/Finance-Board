import { ID_DA_CATEGORIA_SEM_CATEGORIA, type TipoDeLancamento } from "./tipos.ts";

export type CategoriaPadrao = {
  id: string;
  nome: string;
  tipo: TipoDeLancamento;
  essencial: boolean;
  sistema: boolean;
};

export const CATEGORIAS_PADRAO: readonly CategoriaPadrao[] = [
  { id: "moradia", nome: "Moradia", tipo: "despesa", essencial: true, sistema: false },
  { id: "contas-da-casa", nome: "Contas da casa", tipo: "despesa", essencial: true, sistema: false },
  { id: "mercado", nome: "Mercado", tipo: "despesa", essencial: true, sistema: false },
  { id: "transporte", nome: "Transporte", tipo: "despesa", essencial: true, sistema: false },
  { id: "saude", nome: "Saúde", tipo: "despesa", essencial: true, sistema: false },
  { id: "educacao", nome: "Educação", tipo: "despesa", essencial: true, sistema: false },
  { id: "dividas-e-parcelas", nome: "Dívidas e parcelas", tipo: "despesa", essencial: true, sistema: false },
  { id: "restaurante-e-delivery", nome: "Restaurante e delivery", tipo: "despesa", essencial: false, sistema: false },
  { id: "lazer", nome: "Lazer", tipo: "despesa", essencial: false, sistema: false },
  { id: "assinaturas", nome: "Assinaturas", tipo: "despesa", essencial: false, sistema: false },
  { id: "compras-pessoais", nome: "Compras pessoais", tipo: "despesa", essencial: false, sistema: false },
  { id: "outros", nome: "Outros", tipo: "despesa", essencial: false, sistema: false },
  { id: "juros-e-taxas", nome: "Juros e taxas", tipo: "despesa", essencial: false, sistema: true },
  { id: ID_DA_CATEGORIA_SEM_CATEGORIA, nome: "Sem categoria", tipo: "despesa", essencial: false, sistema: true },
  { id: "salario", nome: "Salário", tipo: "entrada", essencial: false, sistema: false },
  { id: "extras", nome: "Extras", tipo: "entrada", essencial: false, sistema: false },
  { id: "reembolso", nome: "Reembolso", tipo: "entrada", essencial: false, sistema: false },
  { id: "beneficios", nome: "Benefícios", tipo: "entrada", essencial: false, sistema: false },
];
