import { type QueryDocumentSnapshot, type DocumentSnapshot, FieldValue, type SetOptions, type DocumentData, type DocumentReference } from "firebase-admin/firestore";
import { contarLeitura } from "./chavesDaRequisicao.ts";
import { ehValorCifrado } from "./criptografia.ts";
import { cifrarDocumento, decifrarDocumento } from "./camposDaFamilia.ts";

function excluir(valor: unknown, campo: string) {
  if (!(valor instanceof FieldValue)) return false;
  if (valor.isEqual(FieldValue.delete())) return true;
  throw new Error("Operação do Firestore em campo cifrado: " + campo);
}

const CAMINHO_DA_FAMILIA = /^familias\/([^/]+)(\/|$)/;
// Leitura explícita também para snapshots de consultas e transações.
export function lerDocumento(doc: QueryDocumentSnapshot): DocumentData;
export function lerDocumento(doc: DocumentSnapshot | undefined | null): DocumentData | undefined;
export function lerDocumento(doc: DocumentSnapshot | undefined | null): DocumentData | undefined {
  if (!doc) return;
  contarLeitura(doc);
  const dados = doc.data();
  const caminho = doc.ref.path;
  const familiaId = extrairFamiliaId({ caminho });
  return dados && familiaId ? decifrarDocumento({ dados, familiaId, caminho }) : dados;
}

// Cifra antes de entregar os dados ao SDK, sem modificar protótipos globais.
function preparar(ref: DocumentReference, dados: DocumentData) {
  const familiaId = extrairFamiliaId({ caminho: ref.path });
  return familiaId ? cifrarDocumento({ excluir, dados, familiaId, caminho: ref.path }) : dados;
}

interface Escrita {
  set(ref: DocumentReference, dados: DocumentData): unknown;
  set(ref: DocumentReference, dados: DocumentData, opcoes: SetOptions): unknown;
  update(ref: DocumentReference, dados: DocumentData): unknown;
}

export function gravarDocumento(escrita: Escrita, ref: DocumentReference, dados: DocumentData, opcoes?: SetOptions) {
  const campos = preparar(ref, dados);
  if (opcoes) escrita.set(ref, campos, opcoes);
  else escrita.set(ref, campos);
}

export function atualizarDocumento(escrita: Escrita, ref: DocumentReference, dados: DocumentData) {
  escrita.update(ref, preparar(ref, dados));
}

/** Lê só os campos abertos, para quando a pessoa ainda não tem a chave da família. */
export function lerCamposAbertos({ documento }: { documento: DocumentSnapshot }): DocumentData | undefined {
  const dados = documento.data();
  if (!dados) return dados;
  return Object.fromEntries(Object.entries(dados).filter(([, valor]) => !ehValorCifrado(valor)));
}

function extrairFamiliaId({ caminho }: { caminho: string }): string | null {
  return CAMINHO_DA_FAMILIA.exec(caminho)?.[1] ?? null;
}
