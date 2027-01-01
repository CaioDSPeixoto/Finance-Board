import type { Movimento } from "./importarExtrato";
import type { DetalheDaFatura } from "../api/financeiro";

function normalizar(t:string) {
  return t.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
}

export function ehEstorno(m:Movimento) {
  return /^(estorno|reembolso|devolucao|refund|chargeback|desconto|cashback|credito)\b/.test(normalizar(m.titulo));
}

export function ehPagamento(m:Movimento) {
  return /^(pagamento|pagto|pgto|pag fatura)\b/.test(normalizar(m.titulo));
}

export function lerParcela(titulo:string) {
  const trecho = /(?:\bparc(?:ela)?\.?\s*|\s+(?=\d{1,3}\s+de\s+\d{1,3}$)|\s+[-\u2013\u2014]\s*)(\d{1,3})\s*(?:\/|de)\s*(\d{1,3})\s*$/i.exec(titulo);
  if (!trecho) return null;
  const numero = Number(trecho[1]), total = Number(trecho[2]);
  if (numero<1 || total<2 || numero>total || total>120) return null;
  const base = titulo.slice(0,trecho.index).replace(/[\s–—-]+$/u,"");
  return {numero,total,futuras:total-numero,base:base || "Compra parcelada"};
}

export function compraImportada(m:Movimento, mes:string, esperado:number, projetar:boolean) {
  const parcela = lerParcela(m.titulo);
  const reconstruir = parcela && (projetar || !parcela.futuras) && parcela.futuras<24;
  const parcelas = reconstruir ? parcela.futuras+1 : 1;
  return {titulo:reconstruir ? parcela.base : m.titulo, data:m.data, parcelas,
    parcelasPagas:reconstruir ? parcela.numero-1 : undefined, valorCentavos:Math.abs(m.valor)*parcelas,
    primeiroFechamento:mes,saldoFaturaEsperadoCentavos:esperado};
}

export function conciliarFatura(linhas:(Movimento & {chave:string})[], negativo:boolean,
  {fatura,itens,pagamentos}:DetalheDaFatura, hoje:string, feitas:string[] = []) {
  const vistos = new Set<string>();
  return linhas.map(m=>{
    const valor = Math.abs(m.valor);
    const titulo = normalizar(m.titulo);
    const chave = m.data+"|"+valor+"|"+titulo;
    const repetido = vistos.has(chave) || !!(m.referencia && vistos.has("ofx:"+m.referencia));
    const candidatos = itens.filter(i=>i.tipo==="despesa" && i.valorCentavos===valor);
    const parcela = lerParcela(m.titulo);
    const prevista = parcela && itens.find(i=>{
      const anterior=lerParcela(i.titulo??"");
      return i.tipo==="despesa" && (i.parcelaNumero??anterior?.numero)===parcela.numero &&
        (i.parcelaTotal??anterior?.total)===parcela.total &&
        normalizar(anterior?.base??i.titulo??"")===normalizar(parcela.base);
    });
    const existe = (m.referencia && itens.some(i=>i.referenciaOfx===m.referencia)) || candidatos.some(i=>normalizar(i.titulo??"")===titulo && (i.competencia===m.data || !!parcela));
    const ignorar = ehPagamento(m) || ehEstorno(m) || (m.valor<0)!==negativo || /^(saldo anterior|total da fatura)\b/.test(titulo);
    if (!ignorar) {
      vistos.add(chave);
      if (m.referencia) vistos.add("ofx:"+m.referencia);
    }
    const motivo = feitas.includes(m.chave)?"Importada":
      ehPagamento(m) ? (pagamentos.some(p=>!p.estornado && p.data===m.data && p.valorCentavos===valor)
        ? "Pagamento já registrado" : "Confira em Conciliar pagamentos") :
      ehEstorno(m)?(itens.some(i=>i.tipo==="entrada" && i.competencia===m.data && i.valorCentavos===valor)?"Possível crédito já registrado":"Confira o crédito ou estorno no cartão"):ignorar?"Crédito, pagamento ou resumo":
      m.data>hoje || m.data>fatura.fechamento?"Data posterior a hoje ou ao fechamento":
      !parcela && /\bparcela\s+\d+\s*\//i.test(m.titulo)?"Numeração de parcela inválida":
      prevista && prevista.valorCentavos!==valor?"Parcela prevista com valor diferente. Confira no cartão":
      prevista || existe?"Já consta nesta fatura":repetido?"Repetida no arquivo":"";
    return {m,valor,parcela,motivo,parecida:!motivo && candidatos.length>0};
  });
}

export function saldoOfxCartao(texto:string) {
  const saldo = /<LEDGERBAL>\s*<BALAMT>\s*(-?\d+(?:\.\d{1,2})?)\s*</i.exec(texto)?.[1];
  if (!saldo) return null;
  const centavos = Math.round(Number(saldo)*100);
  return Number.isSafeInteger(centavos) ? centavos : null;
}
