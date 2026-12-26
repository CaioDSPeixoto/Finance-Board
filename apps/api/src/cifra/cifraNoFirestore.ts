import { type QueryDocumentSnapshot, type DocumentSnapshot, FieldValue, type SetOptions, type DocumentData, type DocumentReference } from "firebase-admin/firestore";
import { CATEGORIAS_PADRAO } from "../dominio/categorias-padrao.ts";
import { ErroDeNegocio } from "../erros.ts";
import { contarLeitura, obterChaveDaFamilia } from "./chavesDaRequisicao.ts";
import { erroDeAcessoPendente } from "./errosDasChaves.ts";
import { cifrarValor, decifrarValor, ehValorCifrado, ehPacoteLegado } from "./criptografia.ts";

const CAMPOS_CIFRADOS = new Set(["motivo", "nome", "titulo", "titular", "observacao", "antes", "depois", "resultado", "assinatura"]);
const SUFIXO_DE_VALOR_EM_DINHEIRO = "Centavos";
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
  return familiaId ? cifrarDocumento({ dados, familiaId, caminho: ref.path }) : dados;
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
      if (campo.endsWith("Centavos") && !Number.isSafeInteger(valor)) throw new Error("Valor monetário inválido na gravação.");
      return [campo, cifrarValor({ chave, valor, contexto: `${caminho}|${campo}` })];
    }),
  );
}

function decifrarDocumento({ dados, familiaId, caminho }: { dados: DocumentData; familiaId: string; caminho: string }): DocumentData {
  const campos = Object.entries(dados);
  const ehCifradoNoLugarCerto = ([campo, valor]: [string, unknown]) => ehCampoCifrado({ campo }) && ehValorCifrado(valor);
  const chave = campos.some(ehCifradoNoLugarCerto) ? exigirChave({ familiaId }) : undefined;
  const obrigatorios: Record<string, string[]> = {
    assinaturas: ["valorCentavos"], transferencias: ["valorCentavos"], ajustes: ["saldoCentavos", "efeitoNoSaldoCentavos"],
    orcamentos: ["valorCentavos"], tetos: ["valorCentavos"], conferencias: ["totalCentavos", "valorCentavos", "diferencaCentavos"],
    contas: ["saldoInicialCentavos"], lancamentos: ["valorCentavos", "pagoCentavos"],
    pagamentos: ["valorCentavos", "efeitoNoSaldoCentavos"], faturas: ["totalCentavos"],
    cartoes: ["limiteCentavos"], metas: ["valorAlvoCentavos"], fixos: ["valorCentavos"],
  };
  const colecao = caminho.split("/")[2] ?? "";
  for (const campo of obrigatorios[colecao] ?? []) {
    if (dados[campo] == null) throw falhaDeLeitura("registro_incompleto", colecao, campo);
  }
  return Object.fromEntries(campos.map(([campo, valor]) => {
    if (!ehCampoCifrado({ campo })) return [campo, valor];
    // Recupera documentos gravados com mais de uma camada pelo interceptor.
    let aberto: unknown = valor;
    while (chave && ehValorCifrado(aberto) && /^cfr[12]\.[A-Za-z0-9_-]{39,}$/.test(aberto)) {
      // Só aceita a camada anterior se a chave e o contexto do campo autenticarem o pacote.
      try {
        aberto = decifrarValor({ chave, valor: aberto, contexto: caminho + "|" + campo });
      } catch {
        if (!ehPacoteLegado(aberto)) throw falhaDeLeitura("cifra_invalida", colecao, campo);
        if (colecao === "categorias" && campo === "nome") {
          const categoria = CATEGORIAS_PADRAO.find(c => c.id === caminho.split("/")[3] && c.tipo === dados.tipo);
          if (categoria) return [campo, categoria.nome];
        }
        // Preserve o conteúdo original em leituras internas e no histórico.
        if (campo === "nome" || campo === "titulo" || campo === "titular" || campo === "observacao") break;
        throw falhaDeLeitura("formato_legado", colecao, campo);
      }
    }
    if (campo.endsWith("Centavos") && aberto != null && !Number.isSafeInteger(aberto)) {
      throw falhaDeLeitura("valor_invalido", colecao, campo);
    }
    return [campo, aberto];
  }));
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

function falhaDeLeitura(codigo: string, colecao: string, campo: string) {
  console.error(JSON.stringify({ tipo: "leitura_financeira", codigo, colecao, campo }));
  return new ErroDeNegocio({ codigo, status: 409, mensagem: "Não foi possível validar um registro financeiro. Nenhum valor foi estimado." });
}
