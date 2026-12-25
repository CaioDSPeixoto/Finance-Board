import { DocumentSnapshot, FieldValue, WriteBatch, type DocumentData, type DocumentReference } from "firebase-admin/firestore";
import { obterChaveDaFamilia } from "./chavesDaRequisicao.ts";
import { erroDeAcessoPendente } from "./errosDasChaves.ts";
import { cifrarValor, decifrarValor, ehValorCifrado } from "./criptografia.ts";

const CAMPOS_CIFRADOS = new Set(["nome", "titulo", "titular", "observacao", "antes", "depois", "resultado"]);
const SUFIXO_DE_VALOR_EM_DINHEIRO = "Centavos";
const CAMINHO_DA_FAMILIA = /^familias\/([^/]+)(\/|$)/;
const lerDadosSemDecifrar = DocumentSnapshot.prototype.data;

let instalada = false;

/** Cifra os campos sensíveis de tudo o que é gravado dentro de uma família e decifra na leitura. */
export function instalarCifraNoFirestore(): void {
  if (instalada) return;
  instalada = true;
  DocumentSnapshot.prototype.data = function (this: DocumentSnapshot) {
    const dados = lerDadosSemDecifrar.call(this);
    const familiaId = extrairFamiliaId({ caminho: this.ref.path });
    return dados && familiaId ? decifrarDocumento({ dados, familiaId, caminho: this.ref.path }) : dados;
  } as typeof lerDadosSemDecifrar;

  const prototipo = WriteBatch.prototype as unknown as Record<"create" | "set" | "update", (referencia: DocumentReference, dados: unknown, ...resto: unknown[]) => WriteBatch>;
  for (const metodo of ["create", "set", "update"] as const) {
    const original = prototipo[metodo];
    prototipo[metodo] = function (this: WriteBatch, referencia: DocumentReference, dados: unknown, ...resto: unknown[]) {
      const familiaId = extrairFamiliaId({ caminho: referencia.path });
      if (!familiaId) return original.call(this, referencia, dados, ...resto);
      if (!dados || typeof dados !== "object") throw new Error(`Gravação sem objeto dentro de uma família: ${referencia.path}`);
      return original.call(this, referencia, cifrarDocumento({ dados: dados as DocumentData, familiaId, caminho: referencia.path }), ...resto);
    };
  }
}

/** Lê só os campos abertos, para quando a pessoa ainda não tem a chave da família. */
export function lerCamposAbertos({ documento }: { documento: DocumentSnapshot }): DocumentData | undefined {
  const dados = lerDadosSemDecifrar.call(documento);
  if (!dados) return dados;
  return Object.fromEntries(Object.entries(dados).filter(([, valor]) => !ehValorCifrado(valor)));
}

function cifrarDocumento({ dados, familiaId, caminho }: { dados: DocumentData; familiaId: string; caminho: string }): DocumentData {
  const campos = Object.entries(dados);
  const campoComPonto = campos.find(([campo]) => campo.includes("."));
  if (campoComPonto) throw new Error(`Campo com ponto dentro de uma família: ${campoComPonto[0]}`);
  if (!campos.some(([campo, valor]) => ehCampoCifrado({ campo }) && valor !== null && valor !== undefined)) return dados;
  const chave = exigirChave({ familiaId });
  return Object.fromEntries(
    campos.map(([campo, valor]) => {
      if (!ehCampoCifrado({ campo }) || valor === null || valor === undefined) return [campo, valor];
      if (valor instanceof FieldValue) {
        if (valor.isEqual(FieldValue.delete())) return [campo, valor];
        throw new Error(`Operação do Firestore em campo cifrado: ${campo}`);
      }
      return [campo, cifrarValor({ chave, valor, contexto: `${caminho}|${campo}` })];
    }),
  );
}

function decifrarDocumento({ dados, familiaId, caminho }: { dados: DocumentData; familiaId: string; caminho: string }): DocumentData {
  const campos = Object.entries(dados);
  const ehCifradoNoLugarCerto = ([campo, valor]: [string, unknown]) => ehCampoCifrado({ campo }) && ehValorCifrado(valor);
  if (!campos.some(ehCifradoNoLugarCerto)) return dados;
  const chave = exigirChave({ familiaId });
  return Object.fromEntries(
    campos.map(([campo, valor]) => [campo, ehCifradoNoLugarCerto([campo, valor]) ? decifrarValor({ chave, valor: valor as string, contexto: `${caminho}|${campo}` }) : valor]),
  );
}

function ehCampoCifrado({ campo }: { campo: string }): boolean {
  return CAMPOS_CIFRADOS.has(campo) || campo.endsWith(SUFIXO_DE_VALOR_EM_DINHEIRO);
}

function exigirChave({ familiaId }: { familiaId: string }): Buffer {
  const chave = obterChaveDaFamilia({ familiaId });
  if (!chave) throw erroDeAcessoPendente();
  return chave;
}

function extrairFamiliaId({ caminho }: { caminho: string }): string | null {
  return CAMINHO_DA_FAMILIA.exec(caminho)?.[1] ?? null;
}
