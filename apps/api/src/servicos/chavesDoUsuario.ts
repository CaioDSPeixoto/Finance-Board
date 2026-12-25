import type { KeyObject } from "node:crypto";
import type { DocumentData, Transaction } from "firebase-admin/firestore";
import { guardarChaveDaFamilia, obterChaveDaFamilia, obterChavePrivada } from "../cifra/chavesDaRequisicao.ts";
import {
  abrirChaveDaFamilia,
  destrancarChavePrivada,
  envolverChaveDaFamilia,
  gastarTempoDeUmaTentativa,
  gerarChaveDaFamilia,
  gerarParDeChaves,
  trancarChavePrivada,
  type CofreDaChave,
} from "../cifra/criptografia.ts";
import { erroDeChavesAusentes } from "../cifra/errosDasChaves.ts";
import { obterConfiguracao } from "../configuracao.ts";
import type { ResponsavelDaRecuperacao } from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterBanco } from "../firebase.ts";

export type Recuperacao = { responsavel: ResponsavelDaRecuperacao; nome: string };

export type ChavesGravadas = {
  publica: string;
  pelaSenha: CofreDaChave;
  pelaSenhaNova?: CofreDaChave | null;
  pelaRecuperacao: CofreDaChave | null;
  responsavelDaRecuperacao: ResponsavelDaRecuperacao | null;
};

const CUSTO_DO_SCRYPT = 2 ** 17;
const TAMANHO_MINIMO_DO_NOME_DO_RESPONSAVEL = 8;
const PALAVRAS_MINIMAS_DO_NOME_DO_RESPONSAVEL = 2;

/** Gera o par de chaves de uma conta nova; a parte privada fica trancada pela senha e, se informado, pelo nome do responsável. */
export async function montarChavesNovas({ senha, recuperacao }: { senha: string; recuperacao: Recuperacao | null }): Promise<{ chaves: ChavesGravadas; chavePrivada: KeyObject }> {
  const { publica, privada } = gerarParDeChaves();
  return {
    chaves: {
      publica,
      pelaSenha: await trancarPelaSenha({ chavePrivada: privada, senha }),
      pelaRecuperacao: recuperacao ? await trancarPelaRecuperacao({ chavePrivada: privada, recuperacao }) : null,
      responsavelDaRecuperacao: recuperacao?.responsavel ?? null,
    },
    chavePrivada: privada,
  };
}

/** Abre a chave privada com a senha do login; quem entra pela primeira vez depois da criptografia ganha as chaves agora. */
export async function abrirChavesNoLogin({ uid, senha }: { uid: string; senha: string }): Promise<KeyObject> {
  const banco = obterBanco();
  const usuarioRef = banco.doc(`usuarios/${uid}`);
  let chaves = lerChavesGravadas({ dados: (await usuarioRef.get()).data() });
  if (!chaves) {
    const novas = await montarChavesNovas({ senha, recuperacao: null });
    chaves = await banco.runTransaction(async (transacao: Transaction) => {
      const existentes = lerChavesGravadas({ dados: (await transacao.get(usuarioRef)).data() });
      if (existentes) return existentes;
      transacao.set(usuarioRef, { chaves: novas.chaves }, { merge: true });
      return null;
    });
    if (!chaves) return novas.chavePrivada;
  }
  const pelaSenha = await destrancarChavePrivada({ cofre: chaves.pelaSenha, segredo: senha, pimenta: null });
  if (pelaSenha) return pelaSenha;
  const pelaSenhaNova = chaves.pelaSenhaNova ? await destrancarChavePrivada({ cofre: chaves.pelaSenhaNova, segredo: senha, pimenta: null }) : null;
  if (pelaSenhaNova) {
    await confirmarTrocaDeSenha({ uid });
    return pelaSenhaNova;
  }
  console.error(JSON.stringify({ nivel: "erro", tipo: "chave_privada_nao_abriu_com_a_senha", uid }));
  throw new ErroDeNegocio({
    codigo: "chaves_desencontradas",
    mensagem: "Sua senha entrou, mas não abriu seus dados. Use \"Esqueci a senha\" com o nome da mãe ou do pai.",
    status: 409,
  });
}

/** Primeira metade da troca de senha: grava a chave trancada pela senha nova sem apagar a antiga. */
export async function prepararTrocaDeSenha({ uid, chavePrivada, novaSenha }: { uid: string; chavePrivada: KeyObject; novaSenha: string }): Promise<void> {
  await obterBanco()
    .doc(`usuarios/${uid}`)
    .update({ "chaves.pelaSenhaNova": await trancarPelaSenha({ chavePrivada, senha: novaSenha }) });
}

export async function confirmarTrocaDeSenha({ uid }: { uid: string }): Promise<void> {
  const banco = obterBanco();
  const usuarioRef = banco.doc(`usuarios/${uid}`);
  await banco.runTransaction(async (transacao) => {
    const chaves = lerChavesGravadas({ dados: (await transacao.get(usuarioRef)).data() });
    if (!chaves?.pelaSenhaNova) return;
    transacao.update(usuarioRef, { "chaves.pelaSenha": chaves.pelaSenhaNova, "chaves.pelaSenhaNova": null });
  });
}

export async function desfazerTrocaDeSenha({ uid }: { uid: string }): Promise<void> {
  await obterBanco().doc(`usuarios/${uid}`).update({ "chaves.pelaSenhaNova": null });
}

export async function configurarRecuperacao({ uid, recuperacao }: { uid: string; recuperacao: Recuperacao }): Promise<void> {
  await obterBanco()
    .doc(`usuarios/${uid}`)
    .update({
      "chaves.pelaRecuperacao": await trancarPelaRecuperacao({ chavePrivada: obterChavePrivada(), recuperacao }),
      "chaves.responsavelDaRecuperacao": recuperacao.responsavel,
    });
}

/** Devolve nulo tanto para nome errado quanto para conta sem recuperação, gastando o mesmo tempo nos dois casos. */
export async function abrirChavesPelaRecuperacao({ uid, nomeDoResponsavel }: { uid: string | null; nomeDoResponsavel: string }): Promise<KeyObject | null> {
  const chaves = uid ? lerChavesGravadas({ dados: (await obterBanco().doc(`usuarios/${uid}`).get()).data() }) : null;
  if (!chaves?.pelaRecuperacao) {
    await gastarTempoDeUmaTentativa({ custo: CUSTO_DO_SCRYPT });
    return null;
  }
  return destrancarChavePrivada({
    cofre: chaves.pelaRecuperacao,
    segredo: normalizarNomeDoResponsavel({ nome: nomeDoResponsavel }),
    pimenta: obterConfiguracao().segredoDaRecuperacao,
  });
}

export async function lerResponsavelDaRecuperacao({ uid }: { uid: string }): Promise<ResponsavelDaRecuperacao | null> {
  const chaves = lerChavesGravadas({ dados: (await obterBanco().doc(`usuarios/${uid}`).get()).data() });
  return chaves?.pelaRecuperacao ? chaves.responsavelDaRecuperacao : null;
}

/** Cria a chave de uma família nova, deixa disponível nesta requisição e devolve a versão trancada para o dono. */
export async function criarChaveDaFamilia({ familiaId, uid }: { familiaId: string; uid: string }): Promise<string> {
  const chavePublica = await lerChavePublica({ uid });
  if (!chavePublica) throw erroDeChavesAusentes();
  const chave = gerarChaveDaFamilia();
  guardarChaveDaFamilia({ familiaId, chave });
  return envolverChaveDaFamilia({ chavePublica, chaveDaFamilia: chave });
}

/** Abre a chave da família que está no registro do membro; devolve falso quando o acesso ainda não foi liberado. */
export function carregarChaveDaFamilia({ familiaId, membro }: { familiaId: string; membro: DocumentData | undefined }): boolean {
  if (obterChaveDaFamilia({ familiaId })) return true;
  const chaveEnvolvida = membro?.chaveDaFamilia as string | null | undefined;
  if (!chaveEnvolvida) return false;
  guardarChaveDaFamilia({ familiaId, chave: abrirChaveDaFamilia({ chavePrivada: obterChavePrivada(), chaveEnvolvida }) });
  return true;
}

/** Libera a chave da família para quem entrou por convite e ainda espera acesso. */
export async function liberarAcessosPendentes({ familiaId }: { familiaId: string }): Promise<void> {
  const chave = obterChaveDaFamilia({ familiaId });
  if (!chave) return;
  const banco = obterBanco();
  const pendentes = await banco.collection(`familias/${familiaId}/membros`).where("chaveDaFamilia", "==", null).get();
  for (const pendente of pendentes.docs) {
    if (pendente.data().familiaExcluida === true) continue;
    const chavePublica = await lerChavePublica({ uid: pendente.id });
    if (!chavePublica) {
      console.warn(JSON.stringify({ nivel: "aviso", tipo: "acesso_pendente_sem_chave_publica", familiaId, membro: pendente.id }));
      continue;
    }
    await pendente.ref.update({ chaveDaFamilia: envolverChaveDaFamilia({ chavePublica, chaveDaFamilia: chave }) });
    console.info(JSON.stringify({ nivel: "info", tipo: "acesso_liberado", familiaId, membro: pendente.id }));
  }
}

export function normalizarNomeDoResponsavel({ nome }: { nome: string }): string {
  return nome
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function exigirNomeDoResponsavelValido({ nome }: { nome: string }): void {
  const normalizado = normalizarNomeDoResponsavel({ nome });
  if (normalizado.length < TAMANHO_MINIMO_DO_NOME_DO_RESPONSAVEL || normalizado.split(" ").length < PALAVRAS_MINIMAS_DO_NOME_DO_RESPONSAVEL) {
    throw new ErroDeNegocio({ codigo: "nome_do_responsavel_invalido", mensagem: "Informe o nome completo, com nome e sobrenome.", status: 400 });
  }
}

function trancarPelaSenha({ chavePrivada, senha }: { chavePrivada: KeyObject; senha: string }): Promise<CofreDaChave> {
  return trancarChavePrivada({ chavePrivada, segredo: senha, custo: CUSTO_DO_SCRYPT, pimenta: null });
}

function trancarPelaRecuperacao({ chavePrivada, recuperacao }: { chavePrivada: KeyObject; recuperacao: Recuperacao }): Promise<CofreDaChave> {
  exigirNomeDoResponsavelValido({ nome: recuperacao.nome });
  return trancarChavePrivada({
    chavePrivada,
    segredo: normalizarNomeDoResponsavel({ nome: recuperacao.nome }),
    custo: CUSTO_DO_SCRYPT,
    pimenta: obterConfiguracao().segredoDaRecuperacao,
  });
}

async function lerChavePublica({ uid }: { uid: string }): Promise<string | null> {
  return lerChavesGravadas({ dados: (await obterBanco().doc(`usuarios/${uid}`).get()).data() })?.publica ?? null;
}

function lerChavesGravadas({ dados }: { dados: DocumentData | undefined }): ChavesGravadas | null {
  return (dados?.chaves as ChavesGravadas | undefined) ?? null;
}
