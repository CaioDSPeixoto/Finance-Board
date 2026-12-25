import { versoesDosMembros } from "../cifra/chavesDaRequisicao.ts";
import { registrarHistorico } from "./historico.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { autenticarComSenha, type UsuarioDaSessao } from "../autenticacao.ts";
import { obterAutenticacao, obterBanco } from "../firebase.ts";
import { obterConfiguracao } from "../configuracao.ts";
import { PAPEIS_QUE_LEEM } from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { exigirPapel } from "./permissoes.ts";
import { exigirDentroDoLimitePorConta } from "./limiteDeTentativas.ts";

export async function exportar(familiaId: string, usuario: UsuarioDaSessao, senha: string) {
  const { uid, email } = usuario;
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM, permissao: "exportar" });
  await exigirDentroDoLimitePorConta({ acao: "exportar", conta: uid, maximo: 5, janelaEmMinutos: 15 });
  const token = await autenticarComSenha({ email, senha, chaveWeb: obterConfiguracao().chaveWebFirebase });
  if ((await obterAutenticacao().verifyIdToken(token)).uid !== uid) {
    throw new ErroDeNegocio({ codigo: "credenciais_invalidas", mensagem: "Senha inválida.", status: 403 });
  }
  const banco = obterBanco();
  const raiz = banco.collection("familias").doc(familiaId);
  const familia = lerDocumento(await raiz.get())!;
  const meses: Record<string, Record<string, string[]>> = {};
  const dados: Record<string, unknown[]> = {};
  // Apenas coleções financeiras. Não incluir usuários, membros, convites ou chaves.
  for (const nome of ["contas","categorias","cartoes","faturas","fixos","metas","lancamentos","pagamentos","transferencias","ajustes","conferencias","tetos"]) {
    const consulta = await raiz.collection(nome).get();
    dados[nome] = consulta.docs.map(doc => {
      const d = lerDocumento(doc);
      if (nome === "transferencias" && !d.data) d.data = d.criadoEm.toDate().toLocaleDateString("sv-SE", { timeZone: familia.fuso });
      const mes = (d.vencimento ?? d.data)?.slice(0,7);
      if (mes && !d.excluidoEm) {
        const grupo = meses[mes] ??= {};
        (grupo[nome] ??= []).push(doc.id);
      }
      if (nome === "contas") d.saldoCentavos = d.saldoInicialCentavos + (d.efeitosAcumuladosCentavos ?? 0);
      if (nome === "faturas") d.abertoCentavos = d.totalCentavos - (d.pagoCentavos ?? 0) - (d.roladoCentavos ?? 0);
      return { id: doc.id, ...Object.fromEntries(Object.entries(d).map(([k,v]) => [k, v instanceof Timestamp ? v.toDate().toISOString() : v])) };
    });
  }
  const uso = new Map<string, number>();
  for (const f of dados.faturas as { cartaoId: string; abertoCentavos: number }[]) {
    uso.set(f.cartaoId, (uso.get(f.cartaoId) ?? 0) + Math.max(0, f.abertoCentavos));
  }
  for (const c of dados.cartoes as { id: string; limiteJaUsadoCentavos?: number; limiteCentavos: number; usadoCentavos: number; disponivelCentavos: number }[]) {
    c.usadoCentavos = (c.limiteJaUsadoCentavos ?? 0) + (uso.get(c.id) ?? 0);
    c.disponivelCentavos = c.limiteCentavos - c.usadoCentavos;
  }
  await banco.runTransaction(async tx => {
    const membro = raiz.collection("membros").doc(uid);
    const [atual, acesso] = await tx.getAll(raiz, membro);
    if (atual?.get("versao") !== familia.versao || !acesso?.exists || acesso.updateTime?.valueOf() !== versoesDosMembros().get(membro.path)) {
      throw new ErroDeNegocio({ codigo: "exportacao_desatualizada", status: 409, mensagem: "Os dados ou as permissões mudaram. Tente novamente." });
    }
    const registro = banco.collection("usuarios").doc(uid).collection("exportacoes").doc();
    tx.create(registro, { familiaId, em: FieldValue.serverTimestamp(), formato: "json" });
    registrarHistorico({ transacao: tx, familiaId, uid, entidade: "exportacao", entidadeId: registro.id, acao: "exportada", antes: null, depois: null });
  });
  return { geradoEm: new Date().toISOString(), familia: { id: familiaId, nome: familia.nome, moeda: familia.moeda, fuso: familia.fuso },
    orientacao: "Valores em centavos. Meses por vencimento ou data do pagamento, com IDs das coleções. Compras e parcelas estão em lancamentos com compraId e faturaId. Não some compras e faturas em duplicidade. Subtraia noCreditoCentavos do lançamento original para não repetir a parte cobrada na fatura. Transferências entre contas não alteram o patrimônio. Ignore excluídos e considere estornos. Metas são transferências. Inclui meses futuros já registrados.",
    meses: Object.fromEntries(Object.entries(meses).sort()), ...dados };
}
