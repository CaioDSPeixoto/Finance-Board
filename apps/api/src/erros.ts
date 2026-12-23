export class ErroDeNegocio extends Error {
  readonly codigo: string;
  readonly status: 400 | 401 | 403 | 404 | 409 | 429 | 502 | 503;

  constructor({ codigo, mensagem, status }: { codigo: string; mensagem: string; status: ErroDeNegocio["status"] }) {
    super(mensagem);
    this.codigo = codigo;
    this.status = status;
  }
}

export class ErroDeConfiguracao extends Error {}
