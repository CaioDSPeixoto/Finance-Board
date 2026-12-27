import { ErroDeNegocio } from "../erros.ts";

// Formato persistido. A ordem de listas é significativa e a de propriedades não é.
export function identificarPedido(chaveDeIdempotencia?: string, pedido?: Record<string, unknown>) {
  if (chaveDeIdempotencia && !pedido) throw new Error("Operação sem identificação.");
  return JSON.stringify(pedido, (_, valor) =>
    valor && typeof valor === "object" && !Array.isArray(valor)
      ? Object.fromEntries(Object.entries(valor).sort(([a], [b]) => a.localeCompare(b))) : valor);
}

export function recuperarResultado<T>(salvo: { assinatura?: string; resultado?: unknown } | undefined, assinatura: string) {
  if (!salvo || salvo.assinatura !== assinatura) throw new ErroDeNegocio({
    codigo: "idempotencia_conflitante", status: 409,
    mensagem: "Esta operação já foi registrada. Confira os dados antes de tentar novamente.",
  });
  return salvo.resultado as T;
}
