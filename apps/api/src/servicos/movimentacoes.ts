import type { z } from "@hono/zod-openapi";
import type { esquemaOperacao } from "../esquemas-financeiro.ts";
import type { Conta, EscritaFinanceira, Transferencia } from "../repositorios/financeiro.ts";
import { ErroDeNegocio } from "../erros.ts";

type Operacao = Extract<z.infer<typeof esquemaOperacao>, { acao: "ajustar" | "orcamento" | "resgatar" | "estornarTransferencia" }>;

function conflito(mensagem: string): never {
  throw new ErroDeNegocio({ codigo: "operacao_indisponivel", status: 409, mensagem });
}

function saldo(c: Conta) { return c.saldoInicialCentavos + (c.efeitosAcumuladosCentavos ?? 0); }

function somar(c: Conta, delta: number) {
  const total = (c.efeitosAcumuladosCentavos ?? 0) + delta;
  if (!Number.isSafeInteger(total)) throw new Error("Soma monetária inválida.");
  return total;
}

async function aplicar(tx: EscritaFinanceira, dados: Transferencia, origem: Conta, destino: Conta) {
  await tx.definirEfeitos(dados.origemId, somar(origem, -dados.valorCentavos));
  await tx.definirEfeitos(dados.destinoId, somar(destino, dados.valorCentavos));
  return { id: await tx.movimentar(dados, origem.nome + " → " + destino.nome) };
}

export async function transferirEntreContas(tx: EscritaFinanceira, dados: Pick<Transferencia, "origemId" | "destinoId" | "valorCentavos">) {
  const [origem, destino] = await Promise.all([tx.conta(dados.origemId), tx.conta(dados.destinoId)]);
  if (dados.origemId === dados.destinoId || !origem?.ativa || !destino?.ativa || origem.tipo === "reserva" || destino.tipo === "reserva") {
    throw new ErroDeNegocio({ codigo: "transferencia_invalida", status: 400, mensagem: "Escolha duas contas ativas fora das metas." });
  }
  return aplicar(tx, dados, origem, destino);
}

export async function movimentar(tx: EscritaFinanceira, op: Operacao) {
  async function conta(id: string) {
    const c = await tx.conta(id);
    if (!c?.ativa) conflito("Escolha uma conta ativa.");
    return c;
  }
  if (op.acao === "orcamento") {
    const { mes, categoriaId, valorCentavos } = op;
    const { despesaAtiva, anterior } = await tx.orcamento(mes, categoriaId);
    if (!despesaAtiva) conflito("Selecione uma categoria de despesa ativa.");
    if ((anterior ?? 0) !== op.esperado) conflito("O orçamento mudou. Atualize a página.");
    return { id: await tx.salvarOrcamento({ mes, categoriaId, valorCentavos }, anterior) };
  }
  if (op.acao === "ajustar") {
    const { contaId, motivo, saldoCentavos, esperado } = op;
    const c = await conta(contaId);
    if (c.tipo === "reserva" || saldo(c) !== esperado || esperado === saldoCentavos) conflito("Atualize o saldo e confira a conta.");
    const efeitoNoSaldoCentavos = saldoCentavos - esperado;
    await tx.definirEfeitos(contaId, somar(c, efeitoNoSaldoCentavos));
    return { id: await tx.ajustar({ contaId, motivo, saldoCentavos, efeitoNoSaldoCentavos }, esperado) };
  }

  const resgate = op.acao === "resgatar";
  const referenciaId = resgate ? null : op.id;
  const original = resgate ? null : await tx.transferencia(op.id);
  if (!resgate && (!original || original.estornada || original.referenciaId || original.resgate))
    conflito("Esta transferência não pode ser estornada.");
  const { origemId, destinoId, valorCentavos } = resgate ? op :
    { origemId: original!.destinoId, destinoId: original!.origemId, valorCentavos: original!.valorCentavos };
  if (origemId === destinoId) conflito("As contas precisam ser diferentes.");
  const origem = await conta(origemId);
  const destino = await conta(destinoId);
  if (destino.tipo === "reserva" || (origem.tipo === "reserva") !== resgate || (resgate && saldo(origem) < valorCentavos))
    conflito("Confira o saldo e as contas selecionadas.");
  return aplicar(tx, { origemId, destinoId, valorCentavos, resgate, referenciaId }, origem, destino);
}
