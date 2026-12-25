import { ErroDeConfiguracao } from "./erros.ts";

export type Configuracao = {
  ambiente: "desenvolvimento" | "producao";
  projetoFirebaseEsperado: string;
  contaDeServicoBase64: string;
  chaveWebFirebase: string;
  segredoDoLimiteDeTentativas: string;
  origemPermitida: string;
  sessaoDuracaoSegundos: number;
  cookieSeguro: boolean;
  administradoresDoSistema: readonly string[];
  segredoDasChavesDaSessao: string;
  segredoDaRecuperacao: string;
};

const DURACAO_MAXIMA_DA_SESSAO_EM_DIAS = 14;
const SEGUNDOS_POR_DIA = 24 * 60 * 60;
const TAMANHO_MINIMO_DO_SEGREDO = 32;

let configuracaoEmCache: Configuracao | null = null;

export function obterConfiguracao(): Configuracao {
  configuracaoEmCache ??= montarConfiguracaoDoAmbiente();
  return configuracaoEmCache;
}

function montarConfiguracaoDoAmbiente(): Configuracao {
  const ambiente = obterVariavelObrigatoria("AMBIENTE");
  if (ambiente !== "desenvolvimento" && ambiente !== "producao") {
    throw new ErroDeConfiguracao("AMBIENTE deve ser 'desenvolvimento' ou 'producao'.");
  }

  const sessaoDuracaoDias = Number(obterVariavelObrigatoria("SESSAO_DURACAO_DIAS"));
  if (!Number.isInteger(sessaoDuracaoDias) || sessaoDuracaoDias < 1 || sessaoDuracaoDias > DURACAO_MAXIMA_DA_SESSAO_EM_DIAS) {
    throw new ErroDeConfiguracao(`SESSAO_DURACAO_DIAS deve ser um inteiro de 1 a ${DURACAO_MAXIMA_DA_SESSAO_EM_DIAS}.`);
  }

  const cookieSeguro = obterVariavelObrigatoria("COOKIE_SEGURO");
  if (cookieSeguro !== "true" && cookieSeguro !== "false") {
    throw new ErroDeConfiguracao("COOKIE_SEGURO deve ser 'true' ou 'false'.");
  }
  if (ambiente === "producao" && cookieSeguro !== "true") {
    throw new ErroDeConfiguracao("Em produção, COOKIE_SEGURO deve ser 'true'.");
  }

  exigirSegredosDiferentes({ nomes: ["SEGREDO_DO_LIMITE_DE_TENTATIVAS", "SEGREDO_DAS_CHAVES_DA_SESSAO", "SEGREDO_DA_RECUPERACAO"] });
  return {
    ambiente,
    projetoFirebaseEsperado: obterVariavelObrigatoria("PROJETO_FIREBASE_ESPERADO"),
    contaDeServicoBase64: obterVariavelObrigatoria("FIREBASE_SERVICE_ACCOUNT_KEY_BASE64"),
    chaveWebFirebase: obterVariavelObrigatoria("FIREBASE_WEB_API_KEY"),
    segredoDoLimiteDeTentativas: validarSegredo({ nome: "SEGREDO_DO_LIMITE_DE_TENTATIVAS" }),
    origemPermitida: validarOrigemPermitida({ origem: obterVariavelObrigatoria("ORIGEM_PERMITIDA"), ambiente }),
    sessaoDuracaoSegundos: sessaoDuracaoDias * SEGUNDOS_POR_DIA,
    cookieSeguro: cookieSeguro === "true",
    administradoresDoSistema: lerAdministradores({ lista: obterVariavelObrigatoria("ADMINISTRADORES_DO_SISTEMA") }),
    segredoDasChavesDaSessao: validarSegredo({ nome: "SEGREDO_DAS_CHAVES_DA_SESSAO" }),
    segredoDaRecuperacao: validarSegredo({ nome: "SEGREDO_DA_RECUPERACAO" }),
  };
}

function lerAdministradores({ lista }: { lista: string }): readonly string[] {
  const emails = lista
    .split(";")
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email !== "");
  if (emails.length === 0 || emails.some((email) => !email.includes("@"))) {
    throw new ErroDeConfiguracao("ADMINISTRADORES_DO_SISTEMA deve ser uma lista de e-mails separados por ponto e vírgula.");
  }
  return emails;
}

function validarOrigemPermitida({ origem, ambiente }: { origem: string; ambiente: Configuracao["ambiente"] }): string {
  let url: URL;
  try {
    url = new URL(origem);
  } catch {
    throw new ErroDeConfiguracao("ORIGEM_PERMITIDA não é uma URL válida.");
  }
  if (url.origin !== origem) {
    throw new ErroDeConfiguracao("ORIGEM_PERMITIDA deve conter só a origem (protocolo, host e porta), sem caminho nem barra final.");
  }
  if (ambiente === "producao" && url.protocol !== "https:") {
    throw new ErroDeConfiguracao("Em produção, ORIGEM_PERMITIDA deve usar https.");
  }
  return origem;
}

function validarSegredo({ nome }: { nome: string }): string {
  const segredo = obterVariavelObrigatoria(nome);
  if (segredo.length < TAMANHO_MINIMO_DO_SEGREDO) {
    throw new ErroDeConfiguracao(`${nome} deve ter pelo menos ${TAMANHO_MINIMO_DO_SEGREDO} caracteres.`);
  }
  return segredo;
}
function exigirSegredosDiferentes({ nomes }: { nomes: string[] }): void {
  const valores = nomes.map((nome) => obterVariavelObrigatoria(nome));
  if (new Set(valores).size !== valores.length) throw new ErroDeConfiguracao(`${nomes.join(", ")} precisam ter valores diferentes.`);
}

function obterVariavelObrigatoria(nome: string): string {
  const valor = process.env[nome]?.trim();
  if (!valor) throw new ErroDeConfiguracao(`Variável de ambiente ausente: ${nome}`);
  return valor;
}
