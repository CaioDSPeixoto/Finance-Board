import { vigente,saldosDesde } from "../repositorios/firestore/acompanhamento.ts";
import { analisar } from "./analise.ts";
import { indicadores } from "./indicadores.ts";
import { montarPlano } from "./plano.ts";
import { obterHojeNoFuso } from "../dominio/datas.ts";
import { CONTA_PADRAO, ID_DA_CONTA_PADRAO } from "../dominio/tipos.ts";
import { ehValorCifrado } from "../cifra/criptografia.ts";
import type { DocumentData } from "firebase-admin/firestore";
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

const colecoes = ["contas","categorias","cartoes","faturas","fixos","metas","lancamentos","pagamentos",
  "transferencias","ajustes","conferencias","tetos","orcamentos","assinaturas","historico","importacoes"] as const;
const financeiras = new Set(["importacao","orcamento","cartao","compra","fatura","lancamento","meta","transferencia","assinatura","conta","fixo","categoria","pagamento","ajuste"]);

function serializar(valor: unknown): unknown {
  if (valor instanceof Timestamp) return valor.toDate().toISOString();
  if (Array.isArray(valor)) return valor.map(serializar);
  if (valor && typeof valor === "object")
    return Object.fromEntries(Object.entries(valor).map(([k,v]) => [k,serializar(v)]));
  if (ehValorCifrado(valor)) throw new ErroDeNegocio({ status: 409, codigo: "exportacao_incompleta",
    mensagem: "Há dados protegidos que não puderam ser lidos. A exportação foi interrompida." });
  return valor;
}

async function autorizar(familiaId: string, usuario: UsuarioDaSessao, senha: string) {
  const { uid, email } = usuario;
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM, permissao: "exportar" });
  await exigirDentroDoLimitePorConta({ acao: "exportar", conta: uid, maximo: 5, janelaEmMinutos: 15 });
  const token = await autenticarComSenha({ email, senha, chaveWeb: obterConfiguracao().chaveWebFirebase });
  if ((await obterAutenticacao().verifyIdToken(token)).uid !== uid) {
    throw new ErroDeNegocio({ codigo: "credenciais_invalidas", mensagem: "Senha inválida.", status: 403 });
  }
}

export async function exportar(familiaId: string, usuario: UsuarioDaSessao, senha: string) {
  await autorizar(familiaId, usuario, senha);
  const uid = usuario.uid;
  const banco = obterBanco();
  const raiz = banco.collection("familias").doc(familiaId);
  const familia = lerDocumento(await raiz.get())!;
  const meses: Record<string, Record<string, string[]>> = {};
  const dados = {} as Record<typeof colecoes[number], DocumentData[]>;
  // Apenas coleções financeiras. Não incluir usuários, membros, convites ou chaves.
  for (const nome of colecoes) {
    const consulta = await raiz.collection(nome).get();
    dados[nome] = consulta.docs.filter(doc => nome !== "historico" || financeiras.has(doc.get("entidade"))).map(doc => {
      const d = lerDocumento(doc);
      if (nome === "importacoes") { d.quantidade=d.resultado.length; delete d.resultado; }
      if (nome === "transferencias" && !d.data) d.data = d.criadoEm.toDate().toLocaleDateString("sv-SE", { timeZone: familia.fuso });
      const evento = d.em ?? d.criadoEm;
      const data = (nome === "orcamentos" ? d.mes : null) ?? d.vencimento ?? (nome === "conferencias" ? d.mes : null) ?? (nome === "assinaturas" ? d.inicio : d.data) ?? d.mes ?? d.inicio ??
        (evento instanceof Timestamp ? evento.toDate().toLocaleDateString("sv-SE", { timeZone: familia.fuso }) : null);
      const mes = typeof data === "string" ? data.slice(0,7) : null;
      if (mes && !d.excluidoEm) {
        const grupo = meses[mes] ??= {};
        (grupo[nome] ??= []).push(doc.id);
      }
      if (nome === "contas") d.saldoCentavos = d.saldoInicialCentavos + (d.efeitosAcumuladosCentavos ?? 0);
      if (nome === "faturas") delete d.consultarAte;
      if (nome === "faturas") d.abertoCentavos = d.totalCentavos - (d.pagoCentavos ?? 0) - (d.roladoCentavos ?? 0);
      return { ...d, id: doc.id };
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
  if (!dados.contas.some(c => c.id === ID_DA_CONTA_PADRAO))
    dados.contas.push({ ...CONTA_PADRAO, id: ID_DA_CONTA_PADRAO, saldoCentavos: 0 });
  const nomes = (lista: DocumentData[]) => new Map(lista.map(d => [d.id, d.nome]));
  const referencias = { cartao: nomes(dados.cartoes), conta: nomes(dados.contas), categoria: nomes(dados.categorias),
    contaDestino: nomes(dados.contas), contaOrigem: nomes(dados.contas), origem: nomes(dados.contas), destino: nomes(dados.contas) };
  for (const lista of Object.values(dados)) for (const item of lista)
    for (const [campo, mapa] of Object.entries(referencias)) {
      const id = item[campo + "Id"];
      if (id && mapa.has(id)) item[campo + "Nome"] = mapa.get(id);
    }
  // A reserva cria um registro interno antes do primeiro aporte. Preserve estornos com histórico.
  const movimentados = new Set(dados.pagamentos.map(p => p.lancamentoId));
  dados.lancamentos = dados.lancamentos.filter(l => !l.aporteLivre || l.pagoCentavos || movimentados.has(l.id));
  const ids = new Set(dados.lancamentos.map(l => l.id));
  for (const grupo of Object.values(meses)) {
    if (grupo.lancamentos) grupo.lancamentos = grupo.lancamentos.filter(id => ids.has(id));
  }
  const ativos = dados.lancamentos.filter(l => !l.excluidoEm);
  const itens = ativos.filter(l => ["normal","fixo","meta"].includes(l.origem)).map(l => ({
    ...l, id:l.id, noCreditoCentavos: l.noCreditoCentavos ?? 0, abertoCentavos: l.valorCentavos - (l.pagoCentavos ?? 0),
  }));
  const parcelas = ativos.filter(l => l.origem === "compraNoCartao").sort((a,b) => a.vencimento.localeCompare(b.vencimento));
  const grupos = new Map<string, DocumentData[]>();
  for (const p of parcelas) {
    const grupo = grupos.get(p.compraId) ?? [];
    grupo.push(p);
    grupos.set(p.compraId, grupo);
  }
  const compras = Array.from(grupos, ([id, grupo]) => {
    const p = grupo[0]!;
    return { id, titulo: p.titulo, data: p.competencia, cartaoId: p.cartaoId, categoriaId: p.categoriaId,
      assinaturaId: p.assinaturaId ?? null, parcelasPagasAntesDoCadastro: (p.parcelaNumero ?? 1) - 1,
      totalRegistradoCentavos: grupo.reduce((s,l) => s + l.valorCentavos,0),
      ultimoVencimento: grupo.at(-1)!.vencimento, lancamentos: grupo.map(l => l.id) };
  });
  const corte=vigente(familia);
  if(corte){
    const saldos=await saldosDesde(raiz,corte);
    for(const c of dados.contas) if(saldos.has(c.id)) c.saldoCentavos=saldos.get(c.id);
  }
  const dentro=(d:DocumentData)=>!corte || (d.vencimento??d.data)>=corte.inicio;
  const planejamento = montarPlano({ corte:corte?.inicio, mes: obterHojeNoFuso({ fuso: familia.fuso }).slice(0,7),
    contas: dados.contas.filter(c => c.ativa), itens:itens.filter(l=>dentro(l)||corte?.manter.includes("l:"+l.id)), faturas: dados.faturas.filter(f => f.totalCentavos > 0 && (dentro(f)||corte?.manter.includes("f:"+f.id)))
      .map(f => ({ ...f, roladoCentavos: f.roladoCentavos ?? 0 })), limites: dados.tetos, compras: parcelas,
    recorrencias: dados.assinaturas, fixos: dados.fixos, objetivos: dados.metas,
    excluidos: new Set(dados.lancamentos.filter(l => l.excluidoEm).map(l => l.id)) });
  for (const m of planejamento.meses) meses[m.mes] ??= {};
  const resultado = serializar({ versaoFormato: 3, indicadores: indicadores({...dados,lancamentos:dados.lancamentos.filter(dentro),faturas:dados.faturas.filter(dentro),pagamentos:dados.pagamentos.filter(dentro),ajustes:dados.ajustes.filter(dentro)}, planejamento), compras, planejamento, ...dados,
    acompanhamento: {inicio:familia.inicioAcompanhamento??null,ativo:!!corte,manter:familia.pendenciasMantidas??[],saldosCentavos:familia.saldosDeAbertura??[]}, familia: { id: familiaId, nome: familia.nome, moeda: familia.moeda, fuso: familia.fuso } }) as DocumentData;
  await registrar(familiaId, uid, familia.versao, "json");
  return { geradoEm: new Date().toISOString(), ...resultado,
    orientacao: "Valores em centavos. Meses por vencimento ou data do pagamento, com IDs das coleções. Compras e parcelas estão em lancamentos com compraId e faturaId. Não some compras e faturas em duplicidade. Subtraia noCreditoCentavos do lançamento original para não repetir a parte cobrada na fatura. Transferências entre contas não alteram o patrimônio. Ignore excluídos e considere estornos. Metas são transferências. Inclui meses futuros já registrados. Compras agrupam parcelas ativas. O total registrado exclui parcelas pagas antes do cadastro. Planejamento de 12 meses com previsões mensais de assinaturas já incluídas nas despesas. Confirmações aparecem nas faturas. Histórico e índices não são novos movimentos.",
    meses: Object.fromEntries(Object.entries(meses).sort()) };
}

export async function gerarRelatorio(familiaId: string, usuario: UsuarioDaSessao,
  pedido: { senha: string; mes: string; anual: "sim" | "nao"; formato: "pdf" | "excel" }) {
  await autorizar(familiaId, usuario, pedido.senha);
  const raiz = obterBanco().collection("familias").doc(familiaId);
  const versao = (await raiz.get()).get("versao");
  const dados = await analisar(familiaId, usuario.uid, pedido);
  await registrar(familiaId, usuario.uid, versao, pedido.formato);
  return dados;
}

async function registrar(familiaId: string, uid: string, versao: unknown, formato: string) {
  const banco = obterBanco();
  const raiz = banco.collection("familias").doc(familiaId);
  await banco.runTransaction(async tx => {
    const membro = raiz.collection("membros").doc(uid);
    const [atual, acesso] = await tx.getAll(raiz, membro);
    if (atual?.get("versao") !== versao || !acesso?.exists || acesso.updateTime?.valueOf() !== versoesDosMembros().get(membro.path)) {
      throw new ErroDeNegocio({ codigo: "exportacao_desatualizada", status: 409, mensagem: "Os dados ou as permissões mudaram. Tente novamente." });
    }
    const registro = banco.collection("usuarios").doc(uid).collection("exportacoes").doc();
    tx.create(registro, { familiaId, em: FieldValue.serverTimestamp(), formato });
    registrarHistorico({ transacao: tx, familiaId, uid, entidade: "exportacao", entidadeId: registro.id, acao: "exportada", antes: null, depois: null });
  });
}
