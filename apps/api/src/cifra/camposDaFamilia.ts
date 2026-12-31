import { CATEGORIAS_PADRAO } from "../dominio/categorias-padrao.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterChaveDaFamilia } from "./chavesDaRequisicao.ts";
import { erroDeAcessoPendente } from "./errosDasChaves.ts";
import { cifrarValor, decifrarValor, ehValorCifrado, ehPacoteLegado } from "./criptografia.ts";

const CAMPOS_CIFRADOS = new Set(["regraMensal","saldosDeAbertura", "motivo", "nome", "titulo", "titular", "observacao", "antes", "depois", "resultado", "assinatura"]);
const SUFIXO_DE_VALOR_EM_DINHEIRO = "Centavos";
// O caminho lógico faz parte do contexto autenticado, independentemente do banco físico.
type Campos = Record<string, unknown>;
export function cifrarDocumento({ dados, familiaId, caminho, excluir }: { excluir: (valor: unknown, campo: string) => boolean; dados: Campos; familiaId: string; caminho: string }): Campos {
  const campos = Object.entries(dados);
  const campoComPonto = campos.find(([campo]) => campo.includes("."));
  if (campoComPonto) throw new Error(`Campo com ponto dentro de uma família: ${campoComPonto[0]}`);
  if (!campos.some(([campo, valor]) => ehCampoCifrado({ campo }) && valor !== null && valor !== undefined)) return dados;
  const chave = exigirChave({ familiaId });
  return Object.fromEntries(
    campos.map(([campo, valor]) => {
      if (!ehCampoCifrado({ campo }) || valor === null || valor === undefined) return [campo, valor];
      if (excluir(valor, campo)) return [campo, valor];
      if (campo.endsWith("Centavos") && !Number.isSafeInteger(valor)) throw new Error("Valor monetário inválido na gravação.");
      return [campo, cifrarValor({ chave, valor, contexto: `${caminho}|${campo}` })];
    }),
  );
}

export function decifrarDocumento({ dados, familiaId, caminho }: { dados: Campos; familiaId: string; caminho: string }): Campos {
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

function falhaDeLeitura(codigo: string, colecao: string, campo: string) {
  console.error(JSON.stringify({ tipo: "leitura_financeira", codigo, colecao, campo }));
  return new ErroDeNegocio({ codigo, status: 409, mensagem: "Não foi possível validar um registro financeiro. Nenhum valor foi estimado." });
}
