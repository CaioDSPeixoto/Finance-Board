import type { Transaction } from "firebase-admin/firestore";
import { obterHojeNoFuso } from "../dominio/datas.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterBanco } from "../firebase.ts";

export async function exigirDataEfetiva(tx: Transaction, familiaId: string, data: string) {
  const familia = await tx.get(obterBanco().collection("familias").doc(familiaId));
  const hoje = obterHojeNoFuso({ fuso: familia.get("fuso") });
  if (data > hoje) throw new ErroDeNegocio({ codigo: "data_futura", status: 400,
    mensagem: "Use uma data até hoje. Para agendar, deixe o lançamento em aberto." });
}

export function conferirEstorno(data: string, original: string) {
  if (data < original) throw new ErroDeNegocio({ codigo: "estorno_anterior", status: 400,
    mensagem: "O estorno não pode ser anterior ao pagamento." });
}
