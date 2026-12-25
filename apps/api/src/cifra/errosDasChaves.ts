import { ErroDeNegocio } from "../erros.ts";

export function erroDeAcessoPendente(): ErroDeNegocio {
  return new ErroDeNegocio({ codigo: "acesso_pendente", mensagem: "Você ainda não tem acesso aos dados desta família.", status: 403 });
}

export function erroDeChavesAusentes(): ErroDeNegocio {
  return new ErroDeNegocio({ codigo: "chaves_ausentes", mensagem: "Entre novamente para continuar.", status: 401 });
}
