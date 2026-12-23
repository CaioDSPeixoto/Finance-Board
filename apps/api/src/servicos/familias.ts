import { FieldValue } from "firebase-admin/firestore";
import { CATEGORIAS_PADRAO } from "../dominio/categorias-padrao.ts";
import { PAPEIS_QUE_LEEM, type PapelNaFamilia } from "../dominio/tipos.ts";
import { obterBanco } from "../firebase.ts";
import { exigirPapel } from "./permissoes.ts";

export type FamiliaDto = { id: string; nome: string; papel: PapelNaFamilia; fuso: string };

export async function listarFamilias({ uid }: { uid: string }): Promise<FamiliaDto[]> {
  const banco = obterBanco();
  const usuario = await banco.doc(`usuarios/${uid}`).get();
  const familiaIds: string[] = usuario.data()?.familiaIds ?? [];

  const familias = await Promise.all(
    familiaIds.map(async (familiaId) => {
      const [familia, membro] = await Promise.all([
        banco.doc(`familias/${familiaId}`).get(),
        banco.doc(`familias/${familiaId}/membros/${uid}`).get(),
      ]);
      if (!familia.exists || !membro.exists) return null;
      return { id: familia.id, nome: familia.data()?.nome, papel: membro.data()?.papel, fuso: familia.data()?.fuso } as FamiliaDto;
    }),
  );
  return familias.filter((familia): familia is FamiliaDto => familia !== null);
}

export async function criarFamilia({
  uid,
  email,
  nome,
  fuso,
}: {
  uid: string;
  email: string;
  nome: string;
  fuso: string;
}): Promise<FamiliaDto> {
  const banco = obterBanco();
  const familiaRef = banco.collection("familias").doc();
  const lote = banco.batch();

  lote.set(familiaRef, { nome, donoId: uid, moeda: "BRL", fuso, versao: 0, criadoEm: FieldValue.serverTimestamp() });
  lote.set(familiaRef.collection("membros").doc(uid), {
    papel: "dono",
    nomeExibicao: email.split("@")[0],
    entrouEm: FieldValue.serverTimestamp(),
  });
  for (const { id, ...categoria } of CATEGORIAS_PADRAO) {
    lote.set(familiaRef.collection("categorias").doc(id), { ...categoria, ativa: true, criadoEm: FieldValue.serverTimestamp() });
  }
  lote.set(banco.doc(`usuarios/${uid}`), { familiaIds: FieldValue.arrayUnion(familiaRef.id) }, { merge: true });
  await lote.commit();

  return { id: familiaRef.id, nome, papel: "dono", fuso };
}

export async function obterVersaoDaFamilia({ familiaId, uid }: { familiaId: string; uid: string }): Promise<number> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const familia = await obterBanco().doc(`familias/${familiaId}`).get();
  return familia.data()?.versao ?? 0;
}
