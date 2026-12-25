import { AsyncLocalStorage } from "node:async_hooks";
import type { KeyObject } from "node:crypto";
import { erroDeChavesAusentes } from "./errosDasChaves.ts";

type ChavesDaRequisicao = { chavePrivada: KeyObject | null; chavesDasFamilias: Map<string, Buffer> };

const armazenamento = new AsyncLocalStorage<ChavesDaRequisicao>();

export function executarComChaves<TResultado>({ chavePrivada, acao }: { chavePrivada: KeyObject | null; acao: () => Promise<TResultado> }): Promise<TResultado> {
  return armazenamento.run({ chavePrivada, chavesDasFamilias: new Map() }, acao);
}

export function obterChavePrivada(): KeyObject {
  const chavePrivada = obterChavesDaRequisicao().chavePrivada;
  if (!chavePrivada) throw erroDeChavesAusentes();
  return chavePrivada;
}

export function guardarChaveDaFamilia({ familiaId, chave }: { familiaId: string; chave: Buffer }): void {
  obterChavesDaRequisicao().chavesDasFamilias.set(familiaId, chave);
}

export function obterChaveDaFamilia({ familiaId }: { familiaId: string }): Buffer | undefined {
  return armazenamento.getStore()?.chavesDasFamilias.get(familiaId);
}

function obterChavesDaRequisicao(): ChavesDaRequisicao {
  const chaves = armazenamento.getStore();
  if (!chaves) throw new Error("Chaves da requisição usadas fora de executarComChaves");
  return chaves;
}
