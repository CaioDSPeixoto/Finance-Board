// Cenário de integração chamado exclusivamente por conferencia-local.mjs.
import { somarMeses } from "../src/dominio/datas.ts";

export async function medir({ chamar, banco, familia, mes, data, senha, documentos }) {
  if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8080" || process.env.GCLOUD_PROJECT !== "demo-finance-board")
    throw Error("Somente emulador");
  const cartao = await chamar("/cartoes",{nome:"Volume",titular:"Demo",emissor:"outro",bandeira:"semBandeira",
    limiteCentavos:500000,limiteJaUsadoCentavos:0,diaDeFechamento:20,diaDeVencimento:28});
  const raiz = banco.collection("familias").doc(familia.id);
  const prefixo = "/cartoes/"+cartao.id;
  for (let i=0;i<36;i++) {
    const ciclo = somarMeses({mes,meses:-i});
    const dia = i ? ciclo+"-01" : data;
    await chamar(prefixo+"/compras",{data:dia,parcelas:1,primeiroFechamento:ciclo,valorCentavos:10000});
    if (i !== 0) await chamar(prefixo+"/faturas/"+ciclo+"/pagamentos",{
      modo:"total",abertoEsperadoCentavos:10000,valorCentavos:10000,data:dia});
    if (![1,12,36].includes(i+1)) continue;
    for (const indiceFaturas of [0,1]) {
      await raiz.update({indiceFaturas});
      const leituras = {};
      for (const rota of ["resumo","plano","notificacoes","cartoes"]) {
        const resposta = await chamar("/"+rota);
        leituras[rota] = documentos();
        if (rota === "cartoes" && resposta.cartoes[0].usadoCentavos !== 10000) throw Error("Limite divergente");
        if (rota === "resumo" && resposta.mes.saldoPrevistoNoFimDoMesCentavos !== -(i+1)*10000) throw Error("Saldo divergente");
      }
      console.log("AMOSTRA",i+1,indiceFaturas,JSON.stringify(leituras));
    }
    const arquivo = await chamar("/exportacao",{senha});
    console.log("TAMANHO",i+1,Buffer.byteLength(JSON.stringify(arquivo)));
  }
  // Verifica que uma dívida antiga continua visível fora da janela.
  const antigo = somarMeses({mes,meses:-40});
  await chamar(prefixo+"/compras",{data:antigo+"-01",parcelas:1,valorCentavos:3000});
  if ((await chamar("/cartoes")).cartoes[0].usadoCentavos !== 13000 ||
      (await chamar("/resumo")).mes.saldoPrevistoNoFimDoMesCentavos !== -363000) throw Error("Dívida antiga ausente");
}
