import { esquemaErro } from "../esquemas.ts";

export const respostaDeErro = { description: "Erro", content: { "application/json": { schema: esquemaErro } } };

export const respostasPadrao = {
  400: respostaDeErro,
  401: respostaDeErro,
  403: respostaDeErro,
  404: respostaDeErro,
  503: respostaDeErro,
};
