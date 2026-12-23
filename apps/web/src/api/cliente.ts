import type { components } from "./tipos-gerados";

type CorpoDeErro = components["schemas"]["Erro"];

export class ErroDaApi extends Error {
  readonly codigo: string;
  readonly status: number;
  readonly campos: CorpoDeErro["campos"];

  constructor({ codigo, mensagem, status, campos }: { codigo: string; mensagem: string; status: number; campos?: CorpoDeErro["campos"] }) {
    super(mensagem);
    this.codigo = codigo;
    this.status = status;
    this.campos = campos;
  }
}

export async function chamarApi<TResposta>({
  caminho,
  metodo,
  corpo,
  chaveDeIdempotencia,
}: {
  caminho: string;
  metodo: "GET" | "POST" | "PATCH" | "DELETE";
  corpo?: unknown;
  chaveDeIdempotencia?: string;
}): Promise<TResposta> {
  const cabecalhos: Record<string, string> = {};
  if (corpo !== undefined) cabecalhos["Content-Type"] = "application/json";
  if (chaveDeIdempotencia) cabecalhos["Idempotency-Key"] = chaveDeIdempotencia;

  let resposta: Response;
  try {
    resposta = await fetch(caminho, {
      method: metodo,
      credentials: "same-origin",
      headers: cabecalhos,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroDaApi({ codigo: "sem_conexao", mensagem: "Sem conexão com o servidor. Tente novamente.", status: 0 });
  }

  if (resposta.status === 204) return undefined as TResposta;

  if (!resposta.ok) {
    const erro = (await resposta.json().catch(() => null)) as CorpoDeErro | null;
    throw new ErroDaApi({
      codigo: erro?.codigo ?? "erro_desconhecido",
      mensagem: erro?.mensagem ?? "Erro inesperado.",
      status: resposta.status,
      campos: erro?.campos,
    });
  }

  return (await resposta.json()) as TResposta;
}
