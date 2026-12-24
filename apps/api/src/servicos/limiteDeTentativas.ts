import { createHmac } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { obterConfiguracao } from "../configuracao.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterBanco } from "../firebase.ts";
import type { OrigemDaRequisicao } from "../middlewares.ts";

const MILISSEGUNDOS_POR_MINUTO = 60 * 1000;
const CODIGO_DE_TRANSACAO_ABORTADA = 10;
const MINUTOS_DE_FOLGA_ANTES_DE_APAGAR = 60;

export async function exigirDentroDoLimite({
  acao,
  origem,
  maximo,
  janelaEmMinutos,
}: {
  acao: string;
  origem: OrigemDaRequisicao | null;
  maximo: number;
  janelaEmMinutos: number;
}): Promise<void> {
  if (origem === null) {
    console.warn(JSON.stringify({ nivel: "aviso", tipo: "limite_sem_origem", acao }));
    return;
  }
  const duracaoDaJanela = janelaEmMinutos * MILISSEGUNDOS_POR_MINUTO;
  const janela = Math.floor(Date.now() / duracaoDaJanela);
  const origemProtegida = createHmac("sha256", obterConfiguracao().segredoDoLimiteDeTentativas).update(origem.endereco).digest("hex").slice(0, 32);
  console.info(JSON.stringify({ nivel: "info", tipo: "origem_do_limite", acao, fonte: origem.fonte, marca: origemProtegida.slice(0, 6) }));
  const banco = obterBanco();
  const contadorRef = banco.doc(`limitesDeTentativas/${acao}_${origemProtegida}_${janela}`);
  const expiraEm = Timestamp.fromMillis((janela + 1) * duracaoDaJanela + MINUTOS_DE_FOLGA_ANTES_DE_APAGAR * MILISSEGUNDOS_POR_MINUTO);
  let excedeu: boolean;
  try {
    excedeu = await banco.runTransaction(async (transacao) => {
      const contador = await transacao.get(contadorRef);
      const tentativas = (contador.data()?.tentativas as number | undefined) ?? 0;
      if (tentativas >= maximo) return true;
      transacao.set(contadorRef, { tentativas: FieldValue.increment(1), expiraEm }, { merge: true });
      return false;
    });
  } catch (erro) {
    if ((erro as { code?: number }).code !== CODIGO_DE_TRANSACAO_ABORTADA) throw erro;
    excedeu = true;
  }
  if (excedeu) {
    console.warn(JSON.stringify({ nivel: "aviso", tipo: "limite_de_tentativas", acao }));
    throw new ErroDeNegocio({ codigo: "muitas_tentativas", mensagem: "Muitas tentativas. Aguarde um pouco e tente de novo.", status: 429 });
  }
}
