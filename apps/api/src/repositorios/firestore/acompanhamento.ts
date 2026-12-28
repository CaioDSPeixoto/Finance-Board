import type { DocumentReference, Transaction } from "firebase-admin/firestore";
import { lerDocumento } from "../../cifra/cifraNoFirestore.ts";
import { obterHojeNoFuso } from "../../dominio/datas.ts";

export type Corte = { inicio:string; manter:string[] };
export type Configuracao = Corte & { saldosCentavos: {id:string;valor:number}[] };

export function vigente(familia: FirebaseFirestore.DocumentData): Configuracao | undefined {
  if (!familia.inicioAcompanhamento || familia.inicioAcompanhamento > obterHojeNoFuso({fuso:familia.fuso})) return;
  return {inicio:familia.inicioAcompanhamento, manter:familia.pendenciasMantidas??[], saldosCentavos:familia.saldosDeAbertura};
}

// Reconstrói a visão sem modificar os acumuladores históricos, inclusive em lançamentos retroativos.
export async function saldosDesde(raiz: DocumentReference, config:Configuracao, tx?:Transaction) {
  const saldos=new Map(config.saldosCentavos.map(c=>[c.id,c.valor]));
  function somar(id:string,valor:number) {
    if(!saldos.has(id)) return;
    const total=saldos.get(id)!+valor;
    if(!Number.isSafeInteger(total)) throw Error("Saldo inválido");
    saldos.set(id,total);
  }
  for(const nome of ["pagamentos","transferencias","ajustes"]){
    const q=raiz.collection(nome).where("data",">=",config.inicio);
    const lote=await (tx?tx.get(q):q.get());
    for(const doc of lote.docs){
      const d=lerDocumento(doc);
      if(nome==="transferencias"){
        somar(d.origemId,-d.valorCentavos);
        somar(d.destinoId,d.valorCentavos);
      } else {
        somar(d.contaId,d.efeitoNoSaldoCentavos);
        if(d.contaDestinoId) somar(d.contaDestinoId,d.tipo==="estorno"?-d.valorCentavos:d.valorCentavos);
      }
    }
  }
  return saldos;
}
