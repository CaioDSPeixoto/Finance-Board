import { lerParcela } from "./conciliarFatura";

export function estabelecimento(titulo:string) {
  return (lerParcela(titulo)?.base ?? titulo).normalize("NFD").replace(/\p{M}/gu,"")
    .toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
}

const regras:[RegExp,string][] = [
  [/^99 (?:nupay|corrida|pop|taxi|mobilidade)\b/,"transporte"],
  [/\b(ifood|uber eats|restaurante|lanchonete|pizzaria|delivery|pasteis|pastelaria|hamburgueria|[a-z]*burg(?:u)?er(?:s)?|cafeteria|sorveteria)\b/,"restaurante-e-delivery"],
  [/\b(uber|99app|99pop|cabify|posto|shell|ipiranga|combustivel|estacionamento)\b/,"transporte"],
  [/\b(spotify|netflix|chatgpt|openai|disney plus|youtube premium|amazon prime|prime video|deezer)\b/,"assinaturas"],
  [/\b(amazon|shopee|mercado livre|magalu|renner|havan|c e a|riachuelo)\b/,"compras-pessoais"],
  [/\b(acougue|casa de carnes|supermercado|hipermercado|atacadao|hortifruti|carrefour)\b/,"mercado"],
  [/\b(farmacia|drogaria|hospital|clinica|drogasil)\b/,"saude"],
  [/\b(faculdade|escola|curso|universidade)\b/,"educacao"],
  [/\b(iof|anuidade|juros de mora|tarifa bancaria)\b/,"juros-e-taxas"],
  [/\b(energia|saneamento|internet|telefonia)\b/,"contas-da-casa"],
];

export function sugerirCategoria(titulo:string,entrada=false) {
  const nome = estabelecimento(titulo);
  if (entrada) return /\bsalario\b/.test(nome)?"salario":/\breembolso\b/.test(nome)?"reembolso":"";
  return regras.find(([regra])=>regra.test(nome))?.[1] ?? "";
}
