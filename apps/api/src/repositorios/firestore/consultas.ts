import { vigente,saldosDesde } from "./acompanhamento.ts";
import type { QuerySnapshot, QueryDocumentSnapshot } from "firebase-admin/firestore";
import { CONTA_PADRAO, ID_DA_CONTA_PADRAO, ORIGENS_DE_LANCAMENTO } from "../../dominio/tipos.ts";
import { consultarComIndice } from "../../servicos/consultaComIndice.ts";
import { Filter } from "firebase-admin/firestore";
import { obterBanco } from "../../firebase.ts";
import { lerDocumento } from "../../cifra/cifraNoFirestore.ts";
import type { ConsultasFinanceiras, Movimento, Periodos, Orcamento } from "../financeiro.ts";

// Compartilhar apenas snapshots cifrados em trânsito. Cada pedido usa as próprias chaves.
const pendencias = new Map<string, Promise<QuerySnapshot>>();
function item(doc: QueryDocumentSnapshot) {
  return { id: doc.id, dados: lerDocumento(doc) };
}

export const consultasFirestore: ConsultasFinanceiras = {
  async contas(familiaId) {
    const lote = await obterBanco().collection("familias/" + familiaId + "/contas").get();
    const raiz=obterBanco().doc("familias/"+familiaId);
    const corte=vigente(lerDocumento(await raiz.get())!);
    const contas=lote.docs.map(item);
    if(corte){
      const saldos=await saldosDesde(raiz,corte);
      for(const c of contas) if(saldos.has(c.id)) c.dados.saldoAcompanhadoCentavos=saldos.get(c.id);
      if(saldos.has(ID_DA_CONTA_PADRAO) && !contas.some(c=>c.id===ID_DA_CONTA_PADRAO))
        contas.push({id:ID_DA_CONTA_PADRAO,dados:{...CONTA_PADRAO,saldoAcompanhadoCentavos:saldos.get(ID_DA_CONTA_PADRAO)}});
    }
    return contas;
  },

  async vencimentos(familiaId, inicio, fim, incluirAtrasados, somenteAbertos) {
    const colecao = obterBanco().collection(`familias/${familiaId}/lancamentos`);
    const origens: readonly string[] = [ORIGENS_DE_LANCAMENTO.normal, ORIGENS_DE_LANCAMENTO.fixo, ORIGENS_DE_LANCAMENTO.meta];
    const intervalo = colecao.where("vencimento", ">=", inicio).where("vencimento", "<=", fim);
    let documentos;
    if (incluirAtrasados) {
      const chave = familiaId + "/" + fim;
      let abertas = pendencias.get(chave);
      if (!abertas) {
        const naoQuitadas = colecao.where("quitado", "==", false);
        abertas = consultarComIndice("pendencias",
          naoQuitadas.where("origem", "in", origens).where("excluidoEm", "==", null).where("vencimento","<=",fim),
          naoQuitadas.where("vencimento","<=",fim),
        ).finally(() => pendencias.delete(chave));
        pendencias.set(chave, abertas);
      }
      const [pendentes, pagas] = await Promise.all([abertas, somenteAbertos ? null :
        consultarComIndice("quitados", intervalo.where("quitado", "==", true), intervalo)]);
      const abertasValidas = pendentes.docs.filter(doc =>
        doc.get("excluidoEm") === null && origens.includes(doc.get("origem")) && doc.get("vencimento") <= fim);
      const quitadas = pagas?.docs.filter(doc => doc.get("quitado") === true) ?? [];
      documentos = [...new Map([...abertasValidas, ...quitadas].map(doc => [doc.id, doc])).values()];
    } else documentos = (await intervalo.get()).docs;
    return documentos.map(doc => ({ ...item(doc), revisao: doc.updateTime.valueOf() }));
  },

  async faturas(familiaId, inicio, fim, comPendencias) {
    const raiz = obterBanco().collection("familias").doc(familiaId);
    const colecao = raiz.collection("faturas");
    const [faturas, cartoes] = await Promise.all([
      (comPendencias ? colecao.where("consultarAte", ">=", inicio)
        : colecao.where("vencimento", ">=", inicio).where("vencimento", "<=", fim)).get(),
      raiz.collection("cartoes").get(),
    ]);
    return { cartoes: cartoes.docs.map(item), faturas: faturas.docs.filter(f => f.get("vencimento") <= fim).map(item) };
  },

  async analisar(familiaId, inicio, fim) {
    const raiz = obterBanco().collection("familias").doc(familiaId);
    async function intervalo(nome: string, campo: string) {
      const lote = await raiz.collection(nome).where(campo, ">=", inicio).where(campo, "<", fim).get();
      return lote.docs.map(d => lerDocumento(d));
    }
    const [lancamentos, faturas, pagamentos, ajustes, limites, familia] = await Promise.all([
      intervalo("lancamentos", "vencimento"), intervalo("faturas", "vencimento"),
      intervalo("pagamentos", "data"), intervalo("ajustes", "data"),
      intervalo("orcamentos","mesReferencia"), raiz.get(),
    ]);
    const corte=vigente(lerDocumento(familia)!);
    if(corte){
      for(const lista of [lancamentos,faturas,pagamentos,ajustes,limites]){
        for(let i=lista.length-1;i>=0;i--){
          const d=lista[i]!;
          if((d.vencimento??d.data??d.mesReferencia)<corte.inicio) lista.splice(i,1);
        }
      }
    }
    return {
      lancamentos: lancamentos as Periodos["lancamentos"], faturas: faturas as Periodos["faturas"],
      pagamentos: pagamentos as Periodos["pagamentos"], ajustes: ajustes as Periodos["ajustes"],
      limites: limites as Orcamento[], fuso: familia.get("fuso"),
    };
  },

  async lixeira(familiaId) {
    const itens = await obterBanco().collection("familias/" + familiaId + "/lancamentos").where("restauravel", "==", true).get();
    return itens.docs.map(doc => {
      const d = lerDocumento(doc);
      return { id: doc.id, titulo: String(d.titulo ?? d.categoriaId), vencimento: String(d.vencimento), valorCentavos: Number(d.valorCentavos) };
    });
  },

  async extrato(familiaId, id, inicio, fim) {
    const raiz = obterBanco().collection("familias").doc(familiaId);
    const linhas: Movimento[] = [];
    for (const [nome, campos] of [["pagamentos", ["contaId","contaDestinoId"]], ["transferencias", ["origemId","destinoId"]], ["ajustes", ["contaId"]]] as const) {
      const consulta = raiz.collection(nome).where(Filter.or(...campos.map(c => Filter.where(c,"==",id))))
        .where("data",">=",inicio).where("data","<=",fim);
      for (const doc of (await consulta.get()).docs) {
        const d = lerDocumento(doc);
        linhas.push({ ...d, data: d.data, id: doc.id, fonte: nome });
      }
    }
    return linhas;
  },

  async familia(familiaId) {
    const raiz = obterBanco().collection("familias").doc(familiaId);
    const familia = await raiz.get();
    return { corte:vigente(lerDocumento(familia)!), fuso: familia.get("fuso"), indexada: familia.get("indiceFaturas") === 1 };
  },

  async limites(familiaId) {
    const raiz = obterBanco().collection("familias").doc(familiaId);
    return (await raiz.collection("tetos").get()).docs.map(d => lerDocumento(d));
  },

  async parcelas(familiaId, mes) {
    const raiz = obterBanco().collection("familias").doc(familiaId);
    const lote = await raiz.collection("lancamentos").where("origem","==","compraNoCartao").where("vencimento",">=",mes+"-01").get();
    return lote.docs.map(d => lerDocumento(d));
  },

  async carregarRecorrencias(familiaId: string, mes: string, itens: { id: string }[]) {
    const raiz = obterBanco().collection("familias").doc(familiaId);
    const [fixos, metas] = await Promise.all([
      raiz.collection("fixos").where("excluidoEm","==",null).get(),
      raiz.collection("metas").where("situacao","in",["ativa","concluida"]).get(),
    ]);
    const ausentes = metas.docs.filter(d => !itens.some(i => i.id === "meta_" + d.id + "_" + mes));
    const ignoradas = ausentes.length ? await obterBanco().getAll(...ausentes.map(d =>
      raiz.collection("lancamentos").doc("meta_" + d.id + "_" + mes))) : [];
    return {
      fixos: fixos.docs.map(d => ({ ...lerDocumento(d), id: d.id })),
      objetivos: metas.docs.map(d => ({ ...lerDocumento(d), id: d.id })),
      excluidos: new Set(ignoradas.filter(d => d.exists).map(d => d.id)) };
  },

  async assinaturas(familiaId: string) {
    const docs = await obterBanco().collection("familias/" + familiaId + "/assinaturas").where("ativa","==",true).get();
    return docs.docs.map(d => ({ ...lerDocumento(d), id: d.id }));
  },
};
