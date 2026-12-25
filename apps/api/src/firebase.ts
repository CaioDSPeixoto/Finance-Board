import { cert, getApps, initializeApp, type App, type ServiceAccount } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { instalarCifraNoFirestore } from "./cifra/cifraNoFirestore.ts";
import { obterConfiguracao } from "./configuracao.ts";
import { ErroDeConfiguracao } from "./erros.ts";

export function validarAmbienteNaPartida(): void {
  obterAplicativo();
}

export function obterAutenticacao(): Auth {
  return getAuth(obterAplicativo());
}

export function obterBanco(): Firestore {
  return getFirestore(obterAplicativo());
}

function obterAplicativo(): App {
  const existente = getApps()[0];
  if (existente) return existente;

  const configuracao = obterConfiguracao();
  const conta = obterContaDeServico({ base64: configuracao.contaDeServicoBase64 });
  if (conta.project_id !== configuracao.projetoFirebaseEsperado) {
    throw new ErroDeConfiguracao(
      `A credencial pertence ao projeto '${conta.project_id}', mas o esperado para este ambiente é '${configuracao.projetoFirebaseEsperado}'.`,
    );
  }

  instalarCifraNoFirestore();
  return initializeApp({ credential: cert(conta as ServiceAccount) });
}

function obterContaDeServico({ base64 }: { base64: string }): { project_id: string } & Record<string, unknown> {
  try {
    const conta = JSON.parse(Buffer.from(base64, "base64").toString("utf8")) as { project_id?: unknown };
    if (typeof conta.project_id !== "string") throw new Error("project_id ausente");
    return conta as { project_id: string };
  } catch {
    throw new ErroDeConfiguracao("FIREBASE_SERVICE_ACCOUNT_KEY_BASE64 não contém um JSON de conta de serviço válido.");
  }
}
