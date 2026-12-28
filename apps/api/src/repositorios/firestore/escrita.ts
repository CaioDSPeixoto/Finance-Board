import { vigente,saldosDesde } from "./acompanhamento.ts";
import { FieldValue } from "firebase-admin/firestore";
import { atualizarDocumento, gravarDocumento, lerDocumento } from "../../cifra/cifraNoFirestore.ts";
import { obterHojeNoFuso } from "../../dominio/datas.ts";
import { CONTA_PADRAO, ID_DA_CONTA_PADRAO } from "../../dominio/tipos.ts";
import { obterBanco } from "../../firebase.ts";
import { registrarHistorico } from "../../servicos/historico.ts";
import { executarEmTransacao } from "../../servicos/transacoes.ts";
import type { Conta, Transferencia, UnidadeFinanceira } from "../financeiro.ts";

export const escritaFirestore: UnidadeFinanceira = {
  executar(contexto, acao) {
    const { familiaId, uid, acaoHistorico } = contexto;
    const raiz = obterBanco().collection("familias").doc(familiaId);
    return executarEmTransacao({ ...contexto, acao: async transacao => {
      const familia = lerDocumento(await transacao.get(raiz))!;
      const autor = { criadoPor: uid, criadoEm: FieldValue.serverTimestamp(), data: obterHojeNoFuso({ fuso: familia.fuso }) };
      const contas = raiz.collection("contas");
      const movimentos = raiz.collection("transferencias");
      const limites = raiz.collection("orcamentos");
      const existentes = new Map<string, boolean>();
      function registrar(entidade: string, entidadeId: string, depois: Record<string, unknown>, antes: Record<string, unknown> | null) {
        registrarHistorico({ transacao, familiaId, uid, entidade, entidadeId, antes, depois,
          acao: acaoHistorico });
        return entidadeId;
      }
      return acao({
        async conta(id) {
          const snap = await transacao.get(contas.doc(id));
          existentes.set(id, snap.exists);
          const conta=(lerDocumento(snap) ?? (id === ID_DA_CONTA_PADRAO ? CONTA_PADRAO : undefined)) as Conta | undefined;
          const corte=vigente(familia);
          if(conta && corte && acaoHistorico==="ajustar"){
            const saldo=(await saldosDesde(raiz,corte,transacao)).get(id);
            if(saldo!==undefined) return {...conta,saldoInicialCentavos:saldo-(conta.efeitosAcumuladosCentavos??0)};
          }
          return conta;
        },
        async definirEfeitos(id, efeitosAcumuladosCentavos) {
          if (existentes.get(id)) atualizarDocumento(transacao, contas.doc(id), { efeitosAcumuladosCentavos });
          else if (existentes.has(id) && id === ID_DA_CONTA_PADRAO)
            gravarDocumento(transacao, contas.doc(id), { ...CONTA_PADRAO, efeitosAcumuladosCentavos });
          else throw new Error("Conta não carregada na transação.");
        },
        async ajustar(dados, saldoCentavos) {
          const ref = raiz.collection("ajustes").doc();
          gravarDocumento(transacao, ref, { ...dados, ...autor });
          return registrar("conta", ref.id, dados, { saldoCentavos });
        },
        async transferencia(id) {
          return lerDocumento(await transacao.get(movimentos.doc(id))) as Transferencia | undefined;
        },
        async movimentar(dados, titulo) {
          const ref = movimentos.doc();
          if (dados.referenciaId) atualizarDocumento(transacao, movimentos.doc(dados.referenciaId), { estornada: true });
          gravarDocumento(transacao, ref, { ...dados, ...autor });
          return registrar("transferencia", ref.id, { ...dados, titulo }, null);
        },
        async orcamento(mes, categoriaId) {
          const [cat, existente] = await transacao.getAll(raiz.collection("categorias").doc(categoriaId), limites.doc(mes + "_" + categoriaId));
          const categoria = lerDocumento(cat);
          return { despesaAtiva: !!categoria?.ativa && categoria.tipo === "despesa", anterior: lerDocumento(existente)?.valorCentavos };
        },
        async salvarOrcamento(dados, anterior) {
          const ref = limites.doc(dados.mes + "_" + dados.categoriaId);
          if (dados.valorCentavos === 0) transacao.delete(ref);
          else gravarDocumento(transacao, ref, { ...dados, mesReferencia: dados.mes + "-01", ...autor });
          return registrar("orcamento", ref.id, dados, anterior == null ? null : { valorCentavos: anterior });
        },
      });
    } });
  },
};
