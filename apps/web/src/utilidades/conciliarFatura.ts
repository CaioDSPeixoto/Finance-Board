import type { Movimento } from "./importarExtrato";
import type { DetalheDaFatura } from "../api/financeiro";

function normalizar(t:string) {
  return t.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/\s+/g," ").trim();
}

export function conciliarFatura(linhas:(Movimento & {chave:string})[], negativo:boolean,
  {fatura,itens}:DetalheDaFatura, hoje:string, feitas:string[] = []) {
  const vistos = new Set<string>();
  return linhas.map(m=>{
    const valor = Math.abs(m.valor);
    const titulo = normalizar(m.titulo);
    const chave = m.data+"|"+valor+"|"+titulo;
    const repetido = vistos.has(chave) || !!(m.referencia && vistos.has("ofx:"+m.referencia));
    const candidatos = itens.filter(i=>i.tipo==="despesa" && i.valorCentavos===valor);
    const existe = candidatos.some(i=>normalizar(i.titulo??"")===titulo && i.competencia===m.data);
    const ignorar = (m.valor<0)!==negativo || /^(pagamento|pagto|pgto|estorno|credito|saldo anterior|total da fatura)\b/.test(titulo);
    if (!ignorar) {
      vistos.add(chave);
      if (m.referencia) vistos.add("ofx:"+m.referencia);
    }
    const motivo = feitas.includes(m.chave)?"Importada":ignorar?"Crédito, pagamento ou resumo":
      m.data>hoje || m.data>fatura.fechamento?"Data posterior a hoje ou ao fechamento":
      existe?"Já consta nesta fatura":repetido?"Repetida no arquivo":"";
    return {m,valor,motivo,parecida:!motivo && candidatos.length>0};
  });
}

export function saldoOfxCartao(texto:string) {
  const saldo = /<LEDGERBAL>\s*<BALAMT>\s*(-?\d+(?:\.\d{1,2})?)\s*</i.exec(texto)?.[1];
  if (!saldo) return null;
  const centavos = Math.round(Number(saldo)*100);
  return Number.isSafeInteger(centavos) ? centavos : null;
}
