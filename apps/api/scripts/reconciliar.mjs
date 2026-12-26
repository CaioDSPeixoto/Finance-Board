// Somente leitura. Não importa SDKs de banco nem abre conexões de rede.
import { readFileSync } from "node:fs";

const caminho = process.argv[2];
if (!caminho) throw new Error("Informe o caminho para a exportação JSON do Finance Board.");
let dados;
try { dados = JSON.parse(readFileSync(caminho, "utf8")); }
catch { throw new Error("Não foi possível ler a exportação JSON."); }

const problemas = [];
const registrar = (item, motivo) => problemas.push({ id: item.id, motivo });
const tabelas = {};
for (const nome of ["contas","cartoes","faturas","pagamentos","lancamentos","metas","categorias","fixos"]) {
  if (!Array.isArray(dados?.[nome])) throw new Error("Coleção ausente na exportação: " + nome);
  const indice = tabelas[nome] = new Map();
  for (const item of dados[nome]) {
    if (!item || typeof item.id !== "string" || !item.id) throw new Error("Registro sem identificação em " + nome);
    if (indice.has(item.id)) registrar(item, "ID duplicado em " + nome);
    indice.set(item.id, item);
    for (const [campo, valor] of Object.entries(item)) {
      if (campo.endsWith("Centavos") && valor !== null && !Number.isSafeInteger(valor)) registrar(item, "Valor inválido em " + campo);
    }
  }
}
const efeitos = new Map(), pagos = new Map(), totais = new Map(), rolados = new Map();
const uso = new Map(), estornos = new Set(), parcelas = new Set();
function somar(mapa, id, valor) { mapa.set(id, (mapa.get(id) ?? 0) + valor); }
function conferir(item, campo, esperado) {
  if (!Number.isSafeInteger(esperado) || item[campo] !== esperado) registrar(item, "Divergência em " + campo);
}
function referencia(item, tabela, id) {
  if (!tabelas[tabela].has(id)) registrar(item, "Referência ausente em " + tabela);
}
for (const a of dados.ajustes ?? []) somar(efeitos, a.contaId, a.efeitoNoSaldoCentavos);
for (const t of dados.transferencias ?? []) {
  somar(efeitos, t.origemId, -t.valorCentavos);
  somar(efeitos, t.destinoId, t.valorCentavos);
}
for (const p of dados.pagamentos) {
  if (p.tipo === "estorno") {
    const original = tabelas.pagamentos.get(p.referenciaId);
    if (!original?.estornado || original.tipo !== "pagamento" || estornos.has(p.referenciaId) ||
        original.valorCentavos !== p.valorCentavos || original.contaId !== p.contaId ||
        original.efeitoNoSaldoCentavos !== -p.efeitoNoSaldoCentavos) registrar(p, "Estorno incompatível");
    estornos.add(p.referenciaId);
    continue;
  }
  if (p.tipo !== "pagamento" || !(p.valorCentavos > 0)) registrar(p, "Pagamento inválido");
  if (p.estornado) continue;
  if (p.contaId) {
    referencia(p, "contas", p.contaId);
    somar(efeitos, p.contaId, p.efeitoNoSaldoCentavos);
  }
  if (p.contaDestinoId) {
    referencia(p, "contas", p.contaDestinoId);
    somar(efeitos, p.contaDestinoId, p.valorCentavos);
  }
  if (p.faturaId) {
    referencia(p, "faturas", p.faturaId);
    somar(pagos, p.faturaId, p.valorCentavos - (p.liberadoCentavos ?? 0));
    somar(rolados, p.faturaId, p.roladoCentavos ?? 0);
  } else {
    referencia(p, "lancamentos", p.lancamentoId);
    somar(pagos, p.lancamentoId, p.valorCentavos);
  }
}
for (const p of dados.pagamentos) if (p.estornado && !estornos.has(p.id)) registrar(p, "Estorno ausente");
for (const l of dados.lancamentos) {
  if (l.excluidoEm) continue;
  if (l.contaId) referencia(l, "contas", l.contaId);
  if (l.metaId) referencia(l, "metas", l.metaId);
  if (l.fixoId) referencia(l, "fixos", l.fixoId);
  if (l.categoriaId) referencia(l, "categorias", l.categoriaId);
  if (l.faturaId) {
    referencia(l, "faturas", l.faturaId);
    if (tabelas.faturas.get(l.faturaId)?.cartaoId !== l.cartaoId) registrar(l, "Cartão incompatível com a fatura");
    somar(totais, l.faturaId, l.tipo === "entrada" ? -l.valorCentavos : l.valorCentavos);
    if (l.compraId) {
      const chave = l.compraId + "/" + (l.parcelaNumero ?? 1);
      if (parcelas.has(chave)) registrar(l, "Parcela duplicada");
      parcelas.add(chave);
    }
  } else {
    conferir(l, "pagoCentavos", pagos.get(l.id) ?? 0);
    if (l.quitado !== (l.pagoCentavos >= l.valorCentavos) || l.pagoCentavos > l.valorCentavos) registrar(l, "Situação de pagamento incompatível");
  }
}
for (const f of dados.faturas) {
  referencia(f, "cartoes", f.cartaoId);
  conferir(f, "totalCentavos", totais.get(f.id) ?? 0);
  conferir(f, "pagoCentavos", pagos.get(f.id) ?? 0);
  conferir(f, "roladoCentavos", rolados.get(f.id) ?? 0);
  const aberto = f.totalCentavos - f.pagoCentavos - f.roladoCentavos;
  conferir(f, "abertoCentavos", aberto);
  somar(uso, f.cartaoId, Math.max(0, aberto));
}
for (const c of dados.cartoes) {
  const usado = (uso.get(c.id) ?? 0) + (c.limiteJaUsadoCentavos ?? 0);
  conferir(c, "usadoCentavos", usado);
  conferir(c, "disponivelCentavos", c.limiteCentavos - usado);
}
for (const c of dados.contas) {
  conferir(c, "efeitosAcumuladosCentavos", efeitos.get(c.id) ?? 0);
  conferir(c, "saldoCentavos", c.saldoInicialCentavos + (efeitos.get(c.id) ?? 0));
}
for (const m of dados.metas) {
  referencia(m, "contas", m.contaId);
  if (tabelas.contas.get(m.contaId)?.tipo !== "reserva") registrar(m, "Reserva da meta inválida");
}
if (dados.versaoFormato >= 3) {
  const competencias = new Set();
  const assinaturas = new Map(dados.assinaturas.map(a => [a.id, a]));
  for (const l of dados.lancamentos) {
    if (l.excluidoEm || !l.assinaturaId) continue;
    const chave = l.assinaturaId + "/" + l.competencia.slice(0,7);
    if (competencias.has(chave)) registrar(l, "Cobrança mensal duplicada");
    competencias.add(chave);
    if (assinaturas.get(l.assinaturaId)?.cartaoId !== l.cartaoId) registrar(l, "Assinatura sem cartão correspondente");
  }
  for (const p of dados.planejamento.previsoes) {
    if (competencias.has(p.assinaturaId + "/" + p.data.slice(0,7))) registrar({id:p.assinaturaId}, "Cobrança prevista e confirmada");
  }
  conferir(dados.indicadores, "dividaCartoesCentavos", dados.cartoes.reduce((s,c) => s + c.usadoCentavos,0));
  if (dados.planejamento.meses.length !== 12) registrar({id:"planejamento"}, "Horizonte incompleto");
}
console.log(JSON.stringify({ divergencias: problemas.length, problemas }, null, 2));
if (problemas.length) process.exitCode = 2;
