import { obterMensagemDeErro } from "../textos";
import type { components } from "./tipos-gerados";

type CorpoDeErro = components["schemas"]["Erro"];
const CODIGO_SEM_CONEXAO = "sem_conexao";
const CODIGO_DESCONHECIDO = "erro_desconhecido";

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

  if(!navigator.onLine && metodo!=="GET") throw new ErroDaApi({
    codigo:CODIGO_SEM_CONEXAO, status:0, mensagem:"Sem conexão. Nada foi enviado. Reconecte e tente novamente."
  });
  let resposta: Response;
  try {
    if (!navigator.onLine) throw new Error(CODIGO_SEM_CONEXAO);
    resposta = await fetch(caminho, {
      method: metodo,
      credentials: "same-origin",
      headers: cabecalhos,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroDaApi({ codigo: CODIGO_SEM_CONEXAO, mensagem: obterMensagemDeErro({ codigo: CODIGO_SEM_CONEXAO, mensagemDoServidor: undefined }), status: 0 });
  }

  if (resposta.status === 204) return undefined as TResposta;

  if (!resposta.ok) {
    const erro = (await resposta.json().catch(() => null)) as CorpoDeErro | null;
    const codigo = erro?.codigo ?? CODIGO_DESCONHECIDO;
    throw new ErroDaApi({
      codigo,
      mensagem: obterMensagemDeErro({ codigo, mensagemDoServidor: erro?.mensagem }),
      status: resposta.status,
      campos: erro?.campos,
    });
  }

  return (await resposta.json()) as TResposta;
}
