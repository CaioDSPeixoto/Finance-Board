import { criarSessaoComEmailESenha } from "../autenticacao.ts";
import { PREFERENCIAS_PADRAO, type CorDeDestaque, type TamanhoDaFonte, type TemaDoApp } from "../dominio/tipos.ts";
import type { KeyObject } from "node:crypto";
import { obterChavePrivada } from "../cifra/chavesDaRequisicao.ts";
import { ErroDeNegocio } from "../erros.ts";
import { confirmarTrocaDeSenha, desfazerTrocaDeSenha, prepararTrocaDeSenha } from "./chavesDoUsuario.ts";
import { obterAutenticacao, obterBanco } from "../firebase.ts";

export const ESPERA_DEPOIS_DE_REVOGAR_EM_MS = 1100;

import { obterConfiguracao } from "../configuracao.ts";

export function donoDosCodigos(email: string) {
  const admins = obterConfiguracao().administradoresDoSistema;
  const dono = process.env.DONO_DOS_CODIGOS?.trim().toLowerCase() || (admins.length === 1 ? admins[0] : undefined);
  return admins.includes(email.toLowerCase()) && email.toLowerCase() === dono;
}

export type PreferenciasDto = {
  tema: TemaDoApp;
  corDeDestaque: CorDeDestaque;
  tamanhoDaFonte: TamanhoDaFonte;
  ocultarValores: boolean;
  reduzirAnimacoes: boolean;
};

export async function obterPreferencias({ uid }: { uid: string }): Promise<PreferenciasDto & { radical: boolean }> {
  const usuario = await obterBanco().doc(`usuarios/${uid}`).get();
  return { ...PREFERENCIAS_PADRAO, ...((usuario.data()?.preferencias as Partial<PreferenciasDto> | undefined) ?? {}), radical: usuario.data()?.recursos?.radical === true };
}

export async function salvarPreferencias({ uid, alteracoes }: { uid: string; alteracoes: Partial<PreferenciasDto> }): Promise<PreferenciasDto & { radical: boolean }> {
  await obterBanco().doc(`usuarios/${uid}`).set({ preferencias: alteracoes }, { merge: true });
  return obterPreferencias({ uid });
}

/** Confere a senha atual, troca a senha, encerra as outras sessões e devolve uma sessão nova para este aparelho. */
export async function trocarSenha({ uid, email, senhaAtual, novaSenha }: { uid: string; email: string; senhaAtual: string; novaSenha: string }): Promise<string> {
  await conferirSenhaAtual({ email, senhaAtual });
  const autenticacao = obterAutenticacao();
  await trocarSenhaComAsChaves({ uid, chavePrivada: obterChavePrivada(), novaSenha });
  try {
    await autenticacao.revokeRefreshTokens(uid);
    // A revogação vale por segundo inteiro: um token do mesmo segundo seria recusado.
    await new Promise((resolver) => setTimeout(resolver, ESPERA_DEPOIS_DE_REVOGAR_EM_MS));
    return await criarSessaoComEmailESenha({ email, senha: novaSenha });
  } catch (erro) {
    console.error(JSON.stringify({ nivel: "erro", tipo: "sessao_apos_troca_de_senha", codigo: erro instanceof ErroDeNegocio ? erro.codigo : ((erro as { code?: string }).code ?? (erro as Error).name) }));
    await autenticacao.revokeRefreshTokens(uid);
    throw new ErroDeNegocio({ codigo: "senha_trocada_sem_sessao", mensagem: "Sua senha foi trocada. Entre de novo com a nova senha.", status: 502 });
  }
}

/** Grava a chave trancada pela senha nova antes de trocar a senha, para uma falha no meio não separar a senha das chaves. */
export async function trocarSenhaComAsChaves({ uid, chavePrivada, novaSenha }: { uid: string; chavePrivada: KeyObject; novaSenha: string }): Promise<void> {
  await prepararTrocaDeSenha({ uid, chavePrivada, novaSenha });
  try {
    await obterAutenticacao().updateUser(uid, { password: novaSenha });
  } catch (erro) {
    await desfazerTrocaDeSenha({ uid });
    throw erro;
  }
  await confirmarTrocaDeSenha({ uid });
}

export async function conferirSenhaAtual({ email, senhaAtual }: { email: string; senhaAtual: string }): Promise<void> {
  try {
    await criarSessaoComEmailESenha({ email, senha: senhaAtual });
  } catch (erro) {
    if (erro instanceof ErroDeNegocio && erro.codigo === "credenciais_invalidas") {
      throw new ErroDeNegocio({ codigo: "senha_atual_incorreta", mensagem: "Senha atual incorreta.", status: 400 });
    }
    throw erro;
  }
}
