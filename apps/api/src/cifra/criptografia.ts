import {
  constants,
  createCipheriv,
  createDecipheriv,
  createHmac,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  hkdfSync,
  privateDecrypt,
  publicEncrypt,
  randomBytes,
  scrypt,
  type KeyObject,
} from "node:crypto";

export type CofreDaChave = { sal: string; custo: number; cifra: string };

export type ParDeChaves = { publica: string; privada: KeyObject };

const PREFIXO_DO_VALOR_CIFRADO = "cfr2.";
const ALGORITMO = "aes-256-gcm";
const TAMANHO_DA_CHAVE = 32;
const TAMANHO_DO_VETOR = 12;
const TAMANHO_DA_ETIQUETA = 16;
const TAMANHO_DO_SAL = 16;
const TAMANHO_DA_CHAVE_RSA = 2048;
const BLOCOS_DO_SCRYPT = 8;
const PARALELISMO_DO_SCRYPT = 1;
const MEMORIA_MAXIMA_DO_SCRYPT = 512 * 1024 * 1024;

export function ehPacoteLegado(valor: unknown): boolean {
  return typeof valor === "string" && /^cfr1\.[A-Za-z0-9_-]{39,}$/.test(valor);
}

export function ehValorCifrado(valor: unknown): valor is string {
  return typeof valor === "string" && (valor.startsWith(PREFIXO_DO_VALOR_CIFRADO) || ehPacoteLegado(valor));
}

export function cifrarValor({ chave, valor, contexto }: { chave: Buffer; valor: unknown; contexto: string }): string {
  return PREFIXO_DO_VALOR_CIFRADO + cifrarBytes({ chave, bytes: Buffer.from(JSON.stringify(valor), "utf8"), contexto }).toString("base64url");
}

export function decifrarValor({ chave, valor, contexto }: { chave: Buffer; valor: string; contexto: string }): unknown {
  const bytes = decifrarBytes({ chave, pacote: Buffer.from(valor.slice(PREFIXO_DO_VALOR_CIFRADO.length), "base64url"), contexto });
  return JSON.parse(bytes.toString("utf8"));
}

export function gerarChaveDaFamilia(): Buffer {
  return randomBytes(TAMANHO_DA_CHAVE);
}

export function gerarParDeChaves(): ParDeChaves {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: TAMANHO_DA_CHAVE_RSA });
  return { publica: publicKey.export({ type: "spki", format: "pem" }).toString(), privada: privateKey };
}

export function envolverChaveDaFamilia({ chavePublica, chaveDaFamilia }: { chavePublica: string; chaveDaFamilia: Buffer }): string {
  return publicEncrypt({ key: createPublicKey(chavePublica), padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, chaveDaFamilia).toString("base64");
}

export function abrirChaveDaFamilia({ chavePrivada, chaveEnvolvida }: { chavePrivada: KeyObject; chaveEnvolvida: string }): Buffer {
  return privateDecrypt({ key: chavePrivada, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(chaveEnvolvida, "base64"));
}

/** Tranca a chave privada com um segredo de pessoa; a pimenta, quando há, vem do servidor e impede o ataque só com o banco. */
export async function trancarChavePrivada({
  chavePrivada,
  segredo,
  custo,
  pimenta,
}: {
  chavePrivada: KeyObject;
  segredo: string;
  custo: number;
  pimenta: string | null;
}): Promise<CofreDaChave> {
  const sal = randomBytes(TAMANHO_DO_SAL);
  const chave = await derivarChaveDoSegredo({ segredo: temperar({ segredo, pimenta }), sal, custo });
  const pacote = cifrarBytes({ chave, bytes: exportarChavePrivada({ chavePrivada }), contexto: "chave-privada" });
  return { sal: sal.toString("base64"), custo, cifra: pacote.toString("base64") };
}

export async function destrancarChavePrivada({ cofre, segredo, pimenta }: { cofre: CofreDaChave; segredo: string; pimenta: string | null }): Promise<KeyObject | null> {
  const chave = await derivarChaveDoSegredo({ segredo: temperar({ segredo, pimenta }), sal: Buffer.from(cofre.sal, "base64"), custo: cofre.custo });
  try {
    return importarChavePrivada({ bytes: decifrarBytes({ chave, pacote: Buffer.from(cofre.cifra, "base64"), contexto: "chave-privada" }) });
  } catch {
    return null;
  }
}

/** Gasta o mesmo tempo de uma tentativa real, para a resposta não revelar se a conta existe. */
export async function gastarTempoDeUmaTentativa({ custo }: { custo: number }): Promise<void> {
  await derivarChaveDoSegredo({ segredo: "", sal: randomBytes(TAMANHO_DO_SAL), custo });
}

export function cifrarChavePrivadaParaASessao({ chavePrivada, segredoDoServidor, uid }: { chavePrivada: KeyObject; segredoDoServidor: string; uid: string }): string {
  return cifrarBytes({ chave: derivarChaveDaSessao({ segredoDoServidor }), bytes: exportarChavePrivada({ chavePrivada }), contexto: `sessao:${uid}` }).toString("base64url");
}

export function decifrarChavePrivadaDaSessao({ valor, segredoDoServidor, uid }: { valor: string; segredoDoServidor: string; uid: string }): KeyObject | null {
  try {
    return importarChavePrivada({ bytes: decifrarBytes({ chave: derivarChaveDaSessao({ segredoDoServidor }), pacote: Buffer.from(valor, "base64url"), contexto: `sessao:${uid}` }) });
  } catch {
    return null;
  }
}

function cifrarBytes({ chave, bytes, contexto }: { chave: Buffer; bytes: Buffer; contexto: string }): Buffer {
  const vetor = randomBytes(TAMANHO_DO_VETOR);
  const cifrador = createCipheriv(ALGORITMO, chave, vetor);
  cifrador.setAAD(Buffer.from(contexto, "utf8"));
  const cifrado = Buffer.concat([cifrador.update(bytes), cifrador.final()]);
  return Buffer.concat([vetor, cifrador.getAuthTag(), cifrado]);
}

function decifrarBytes({ chave, pacote, contexto }: { chave: Buffer; pacote: Buffer; contexto: string }): Buffer {
  if (pacote.length < TAMANHO_DO_VETOR + TAMANHO_DA_ETIQUETA) throw new Error("Valor cifrado incompleto");
  const vetor = pacote.subarray(0, TAMANHO_DO_VETOR);
  const etiqueta = pacote.subarray(TAMANHO_DO_VETOR, TAMANHO_DO_VETOR + TAMANHO_DA_ETIQUETA);
  const decifrador = createDecipheriv(ALGORITMO, chave, vetor, { authTagLength: TAMANHO_DA_ETIQUETA });
  decifrador.setAAD(Buffer.from(contexto, "utf8"));
  decifrador.setAuthTag(etiqueta);
  return Buffer.concat([decifrador.update(pacote.subarray(TAMANHO_DO_VETOR + TAMANHO_DA_ETIQUETA)), decifrador.final()]);
}

function derivarChaveDoSegredo({ segredo, sal, custo }: { segredo: string; sal: Buffer; custo: number }): Promise<Buffer> {
  return new Promise((resolver, rejeitar) => {
    scrypt(segredo.normalize("NFC"), sal, TAMANHO_DA_CHAVE, { N: custo, r: BLOCOS_DO_SCRYPT, p: PARALELISMO_DO_SCRYPT, maxmem: MEMORIA_MAXIMA_DO_SCRYPT }, (erro, chave) =>
      erro ? rejeitar(erro) : resolver(chave),
    );
  });
}

function temperar({ segredo, pimenta }: { segredo: string; pimenta: string | null }): string {
  return pimenta ? createHmac("sha256", pimenta).update(segredo.normalize("NFC")).digest("hex") : segredo;
}

function derivarChaveDaSessao({ segredoDoServidor }: { segredoDoServidor: string }): Buffer {
  return Buffer.from(hkdfSync("sha256", segredoDoServidor, "", "chaves-da-sessao", TAMANHO_DA_CHAVE));
}

function exportarChavePrivada({ chavePrivada }: { chavePrivada: KeyObject }): Buffer {
  return chavePrivada.export({ type: "pkcs8", format: "der" });
}

function importarChavePrivada({ bytes }: { bytes: Buffer }): KeyObject {
  return createPrivateKey({ key: bytes, format: "der", type: "pkcs8" });
}
