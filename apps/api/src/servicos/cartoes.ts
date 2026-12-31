import type { Lote } from "./transacoes.ts";
import { consultas } from "../repositorios/index.ts";
import { exigirDataEfetiva, conferirEstorno } from "./dataEfetiva.ts";
import { gravarDocumento, atualizarDocumento } from "../cifra/cifraNoFirestore.ts";
import { lerDocumento } from "../cifra/cifraNoFirestore.ts";
import { FieldValue, type DocumentData, type DocumentReference, type Transaction } from "firebase-admin/firestore";
import {
  calcularAbertoDaFatura,
  calcularCicloDaCompra,
  calcularCicloDoMes,
  calcularSituacaoDaFatura,
  dividirEmParcelas,
  ehFaturaAPagar,
  montarIdDaFatura,
  type CicloDaFatura,
} from "../dominio/cartoes.ts";
import { montarDataNoMes, obterHojeNoFuso, obterIntervaloDoMes, somarMeses } from "../dominio/datas.ts";
import {
  ID_DA_CATEGORIA_DO_CREDITO_NA_FATURA,
  ID_DA_CATEGORIA_DO_RESTANTE_DA_FATURA,
  ID_DA_CATEGORIA_JUROS_E_TAXAS,
  ID_DA_CATEGORIA_SEM_CATEGORIA,
  ID_DA_CONTA_PADRAO,
  CONTA_PADRAO,
  MODOS_DE_PAGAMENTO_DA_FATURA,
  BANDEIRA_NAO_INFORMADA,
  EMISSOR_NAO_INFORMADO,
  ORIGENS_DE_LANCAMENTO,
  PAPEIS_QUE_ESCREVEM,
  PAPEIS_QUE_EXCLUEM,
  PAPEIS_QUE_LEEM,
  type BandeiraDeCartao,
  type EmissorDeCartao,
  type ModoDePagamentoDaFatura,
  type OrigemDoLancamento,
  type SituacaoDaFatura,
  type TipoDeLancamento,
} from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterBanco } from "../firebase.ts";
import { registrarHistorico } from "./historico.ts";
import { lerParaSomar, type SomasNaTransacao } from "./somasNaTransacao.ts";
import { exigirContaAtiva, validarReferencias } from "./lancamentos.ts";
import { exigirPapel } from "./permissoes.ts";
import { executarEmTransacao } from "./transacoes.ts";

export type FaturaDto = {
  id: string;
  cartaoId: string;
  cartaoNome: string;
  cartaoEmissor: EmissorDeCartao;
  mes: string;
  fechamento: string;
  vencimento: string;
  totalCentavos: number;
  pagoCentavos: number;
  roladoCentavos: number;
  abertoCentavos: number;
  situacao: SituacaoDaFatura;
};

export type CartaoDto = {
  arquivado?: boolean;
  id: string;
  nome: string;
  titular: string;
  emissor: EmissorDeCartao;
  bandeira: BandeiraDeCartao;
  limiteCentavos: number;
  diaDeFechamento: number;
  diaDeVencimento: number;
  contaId: string | null;
  limiteJaUsadoCentavos: number;
  usadoCentavos: number;
  disponivelCentavos: number;
  faturaAtual: FaturaDto;
  faturaAPagar: FaturaDto | null;
};

export type ItemDaFaturaDto = {
  referenciaOfx?: string;
  id: string;
  tipo: TipoDeLancamento;
  titulo: string | null;
  valorCentavos: number;
  competencia: string;
  categoriaId: string;
  origem: OrigemDoLancamento;
  compraId: string | null;
  parcelaNumero: number | null;
  parcelaTotal: number | null;
};

export type PagamentoDaFaturaDto = {
  id: string;
  valorCentavos: number;
  data: string;
  contaId: string | null;
  estornado: boolean;
  jurosCentavos: number;
  creditoCentavos: number;
  roladoCentavos: number;
  liberadoCentavos: number;
  criadoEm: string;
};

export type DetalheDaFaturaDto = {
  fatura: FaturaDto;
  itens: ItemDaFaturaDto[];
  pagamentos: PagamentoDaFaturaDto[];
};

export type ResultadoDoPagamentoDaFaturaDto = {
  fatura: FaturaDto;
  jurosCentavos: number;
  creditoCentavos: number;
  roladoCentavos: number;
  liberadoCentavos: number;
};

export type DadosDoCartao = {
  tetoMensalCentavos?: number;
  nome: string;
  titular: string;
  emissor: EmissorDeCartao;
  bandeira: BandeiraDeCartao;
  limiteCentavos: number;
  limiteJaUsadoCentavos: number;
  diaDeFechamento: number;
  diaDeVencimento: number;
  contaId: string | null | undefined;
};

export type AlteracoesDoCartao = {
  nome?: string;
  titular?: string;
  emissor?: EmissorDeCartao;
  bandeira?: BandeiraDeCartao;
  limiteCentavos?: number;
  limiteJaUsadoCentavos?: number;
  contaId?: string | null;
};

export type DadosDaCompra = {
  referenciaOfx?: string;
  lancamentoId?: string;
  saldoAnteriorMes?: string;
  primeiroFechamento?: string;
  saldoFaturaEsperadoCentavos?: number;
  parcelasPagas?: number;
  assinaturaId?: string;
  abertoEsperadoCentavos?: number;
  titulo: string | null;
  valorCentavos: number;
  data: string;
  parcelas: number;
  categoriaId: string | undefined;
};

type DadosDoCartaoGravado = {
  arquivado: boolean;
  nome: string;
  titular: string;
  emissor: EmissorDeCartao;
  bandeira: BandeiraDeCartao;
  limiteCentavos: number;
  limiteJaUsadoCentavos: number;
  diaDeFechamento: number;
  diaDeVencimento: number;
  contaId: string | null;
};

export async function listarCartoes({ familiaId, uid }: { familiaId: string; uid: string }): Promise<CartaoDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const familia = await obterBanco().collection("familias").doc(familiaId).get();
  const hoje = obterHojeNoFuso({ fuso: familia.get("fuso") });
  return (await lerCartoesComFaturas({ familiaId, hoje, indexada: familia.get("indiceFaturas") === 1 })).cartoes;
}

export async function lerCartoesComFaturas({ familiaId, hoje, indexada }: { familiaId: string; hoje: string; indexada: boolean }) {
  const banco = obterBanco();
  const colecao = banco.collection("familias/" + familiaId + "/faturas");
  const [cartoes, consulta] = await Promise.all([
    banco.collection(`familias/${familiaId}/cartoes`).where("ativo", "==", true).get(),
    (indexada ? colecao.where("consultarAte", ">=", hoje.slice(0,7) + "-01") : colecao).get(),
  ]);
  const grupos = new Map<string, { id: string; dados: DocumentData }[]>();
  for (const doc of consulta.docs) {
    const dados = lerDocumento(doc);
    const grupo = grupos.get(dados.cartaoId) ?? [];
    grupo.push({ id: doc.id, dados });
    grupos.set(dados.cartaoId, grupo);
  }
  const faturas: FaturaDto[] = [];
  const lista = cartoes.docs
    .map((documento): CartaoDto => {
      const dados = lerDocumento(documento);
      const faturasDoCartao = (grupos.get(documento.id) ?? []).map(f =>
        paraFaturaDto({ id: f.id, dados: f.dados, cartao: lerIdentidadeDoCartao({ dados }), hoje }));
      faturas.push(...faturasDoCartao);
      const limiteJaUsadoCentavos = (dados.limiteJaUsadoCentavos as number | undefined) ?? 0;
      const usadoCentavos = limiteJaUsadoCentavos + faturasDoCartao.reduce((total, fatura) => total + Math.max(0, fatura.abertoCentavos), 0);
      const cicloAtual = calcularCicloDaCompra({ data: hoje, diaDeFechamento: dados.diaDeFechamento, diaDeVencimento: dados.diaDeVencimento });
      const faturaAtual =
        faturasDoCartao.find((fatura) => fatura.mes === cicloAtual.mes) ??
        montarFaturaVazia({ cartaoId: documento.id, cartao: lerIdentidadeDoCartao({ dados }), ciclo: cicloAtual, hoje });
      const faturaAPagar =
        faturasDoCartao
          .filter((fatura) => ehFaturaAPagar({ abertoCentavos: fatura.abertoCentavos, fechamento: fatura.fechamento, hoje }))
          .sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0] ?? null;
      return {
        id: documento.id,
        arquivado: !!dados.arquivado,
        ...lerIdentidadeDoCartao({ dados }),
        titular: dados.titular,
        limiteCentavos: dados.limiteCentavos,
        diaDeFechamento: dados.diaDeFechamento,
        diaDeVencimento: dados.diaDeVencimento,
        contaId: dados.contaId ?? null,
        limiteJaUsadoCentavos,
        usadoCentavos,
        disponivelCentavos: dados.limiteCentavos - usadoCentavos,
        faturaAtual,
        faturaAPagar,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return { cartoes: lista, faturas };
}

export async function criarCartao({
  familiaId,
  uid,
  dados,
  chaveDeIdempotencia,
}: {
  familiaId: string;
  uid: string;
  dados: DadosDoCartao;
  chaveDeIdempotencia: string | undefined;
}): Promise<CartaoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "cartoes" });
  const contaId = dados.contaId ?? null;
  if (contaId) await exigirContaAtiva({ familiaId, contaId });
  const hoje = await obterHojeDaFamilia({ familiaId });
  const cartaoRef = obterBanco().collection(`familias/${familiaId}/cartoes`).doc();
  const {tetoMensalCentavos,...campos} = dados;
  if(tetoMensalCentavos) await exigirPapel({familiaId,uid,papeisPermitidos:PAPEIS_QUE_ESCREVEM,permissao:"tetos"});
  const documento = { ...campos, contaId, ativo: true };
  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia,
    pedido: { operacao: "cartao", dados },
    acao: async (transacao) => {
      if (contaId) await exigirContaAtiva({ familiaId, contaId: contaId, transacao });
      if(tetoMensalCentavos){
        const ref=obterBanco().doc("familias/"+familiaId+"/tetos/cartao_"+cartaoRef.id);
        const teto={acao:"tetos",cartaoId:cartaoRef.id,valorCentavos:tetoMensalCentavos,alerta:80};
        gravarDocumento(transacao,ref,{...teto,criadoPor:uid,criadoEm:FieldValue.serverTimestamp()});
        registrarHistorico({transacao,familiaId,uid,entidade:"cartao",entidadeId:ref.id,acao:"tetos",antes:null,depois:teto});
      }
      gravarDocumento(transacao, cartaoRef, { ...documento, criadoPor: uid, criadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({ transacao, familiaId, uid, entidade: "cartao", entidadeId: cartaoRef.id, acao: "criado", antes: null, depois: documento });
      const cicloAtual = calcularCicloDaCompra({ data: hoje, diaDeFechamento: dados.diaDeFechamento, diaDeVencimento: dados.diaDeVencimento });
      return {
        id: cartaoRef.id,
        nome: dados.nome,
        titular: dados.titular,
        emissor: dados.emissor,
        bandeira: dados.bandeira,
        limiteCentavos: dados.limiteCentavos,
        diaDeFechamento: dados.diaDeFechamento,
        diaDeVencimento: dados.diaDeVencimento,
        contaId,
        limiteJaUsadoCentavos: dados.limiteJaUsadoCentavos,
        usadoCentavos: dados.limiteJaUsadoCentavos,
        disponivelCentavos: dados.limiteCentavos - dados.limiteJaUsadoCentavos,
        faturaAtual: montarFaturaVazia({ cartaoId: cartaoRef.id, cartao: { nome: dados.nome, emissor: dados.emissor }, ciclo: cicloAtual, hoje }),
        faturaAPagar: null,
      };
    },
  });
}

export async function editarCartao({
  familiaId,
  uid,
  cartaoId,
  alteracoes,
}: {
  familiaId: string;
  uid: string;
  cartaoId: string;
  alteracoes: AlteracoesDoCartao;
}): Promise<CartaoDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "editarCartoes" });
  if (alteracoes.contaId) await exigirContaAtiva({ familiaId, contaId: alteracoes.contaId });
  const cartaoRef = obterBanco().doc(`familias/${familiaId}/cartoes/${cartaoId}`);
  await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      if (alteracoes.contaId) await exigirContaAtiva({ familiaId, contaId: alteracoes.contaId, transacao });
      const atual = await lerCartao({ transacao, familiaId, cartaoId });
      if (atual.arquivado) throw new ErroDeNegocio({codigo:"cartao_arquivado",status:409,mensagem:"Reative o cartão antes de editar."});
      if ((alteracoes.limiteJaUsadoCentavos ?? atual.limiteJaUsadoCentavos) > (alteracoes.limiteCentavos ?? atual.limiteCentavos)) {
        throw new ErroDeNegocio({ codigo: "limite_ja_usado_acima_do_limite", mensagem: "O limite já usado não pode passar do limite do cartão.", status: 400 });
      }
      atualizarDocumento(transacao, cartaoRef, { ...alteracoes, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: "cartao",
        entidadeId: cartaoId,
        acao: "editado",
        antes: Object.fromEntries(Object.keys(alteracoes).map((campo) => [campo, atual[campo as keyof AlteracoesDoCartao] ?? null])),
        depois: alteracoes,
      });
    },
  });
  const cartoes = await listarCartoes({ familiaId, uid });
  const cartao = cartoes.find((item) => item.id === cartaoId);
  if (!cartao) throw erroDeCartaoNaoEncontrado();
  return cartao;
}

export async function registrarCompra({
  lote,
  familiaId,
  uid,
  cartaoId,
  dados,
  chaveDeIdempotencia,
}: {
  lote?: Lote;
  familiaId: string;
  uid: string;
  cartaoId: string;
  dados: DadosDaCompra;
  chaveDeIdempotencia: string | undefined;
}): Promise<ItemDaFaturaDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "comprar" });
  if (dados.lancamentoId) await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "pagar" });
  if (dados.saldoAnteriorMes) await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "editarCartoes" });
  const categoriaId = dados.categoriaId ?? ID_DA_CATEGORIA_SEM_CATEGORIA;
  await validarReferencias({ familiaId, tipo: "despesa", categoriaId, contaId: null });
  const banco = obterBanco();
  const compraId = banco.collection(`familias/${familiaId}/lancamentos`).doc().id;
  if(lote && (!(dados.primeiroFechamento || dados.saldoAnteriorMes) || dados.saldoFaturaEsperadoCentavos===undefined || dados.lancamentoId || dados.assinaturaId))
    throw new ErroDeNegocio({codigo:"lote_invalido",status:400,mensagem:"Compra incompatível com importação."});
  const valoresDasParcelas = dividirEmParcelas({ totalCentavos: dados.valorCentavos, parcelas: dados.parcelas });
  const referenciasDasParcelas = valoresDasParcelas.map(() => banco.collection(`familias/${familiaId}/lancamentos`).doc());

  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia,
    lote:lote ? {...lote,ids:referenciasDasParcelas.map(r=>r.id),conciliado:false,valor:dados.valorCentavos}:undefined,
    pedido: { operacao: "compra", cartaoId, dados },
    acao: async (transacao) => {
      await exigirDataEfetiva(transacao, familiaId, dados.data);
      const cartao = await lerCartao({ transacao, familiaId, cartaoId });
      if (cartao.arquivado) throw new ErroDeNegocio({codigo:"cartao_arquivado",status:409,mensagem:"Reative o cartão antes de lançar compras."});
      const primeiroCiclo = calcularCicloDaCompra({ data: dados.data, diaDeFechamento: cartao.diaDeFechamento, diaDeVencimento: cartao.diaDeVencimento });
      const ciclos = valoresDasParcelas.map((_, indice) =>
        calcularCicloDoMes({
          mes: somarMeses({ mes: dados.saldoAnteriorMes ?? dados.primeiroFechamento ?? primeiroCiclo.mes, meses: indice }),
          diaDeFechamento: cartao.diaDeFechamento,
          diaDeVencimento: cartao.diaDeVencimento,
        }),
      );
      const atualizacao = lote && dados.primeiroFechamento && !dados.saldoAnteriorMes;
      if (dados.saldoFaturaEsperadoCentavos !== undefined) {
        const ref = referenciaDaFatura({ familiaId, cartaoId, mes: ciclos[0]!.mes });
        const valores = lerValoresDaFatura({ dados: lerDocumento(await transacao.get(ref)) ?? {} });
        const aberto = calcularAbertoDaFatura(valores);
        if (aberto !== dados.saldoFaturaEsperadoCentavos || aberto < 0 ||
            valores.roladoCentavos > 0 || (!atualizacao && aberto === 0 && valores.pagoCentavos > 0)) {
          throw new ErroDeNegocio({ codigo: "fatura_alterada", status: 409,
            mensagem: "A fatura mudou ou já foi quitada. Atualize e confira os valores." });
        }
      }
      const somas = await lerParaSomar({ transacao, referencias: ciclos.map((ciclo) => referenciaDaFatura({ familiaId, cartaoId, mes: ciclo.mes })) });
      if (dados.saldoFaturaEsperadoCentavos !== undefined && (dados.primeiroFechamento || dados.saldoAnteriorMes) && dados.parcelas>1) {
        for (const ciclo of atualizacao ? ciclos.slice(1) : ciclos) {
          const existente = somas.consultar(referenciaDaFatura({ familiaId, cartaoId, mes:ciclo.mes }));
          if (existente && (existente.pagoCentavos>0 || existente.roladoCentavos>0))
            throw new ErroDeNegocio({ codigo:"fatura_alterada", status:409,
              mensagem:"Há pagamento ou saldo transferido nessa sequência. Confira as faturas antes de importar." });
        }
      }
      const raiz = banco.collection("familias").doc(familiaId);
      if(lote) {
        if(dados.referenciaOfx) {
          const registros=await transacao.get(raiz.collection("lancamentos").where("referenciaOfx","==",dados.referenciaOfx));
          if(registros.docs.some(doc=>doc.get("cartaoId")===cartaoId && !doc.get("excluidoEm")))
            throw new ErroDeNegocio({codigo:"compra_repetida",status:409,mensagem:"Movimento OFX já importado neste cartão."});
        }
        // Revalidar dentro da transação, inclusive as parcelas de ciclos futuros.
        const normalizar=(t:string)=>t.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
        const titulo=normalizar(dados.titulo??"");
        const pagas=dados.parcelasPagas??0;
        const total=pagas+dados.parcelas;
        await Promise.all(ciclos.map(async (ciclo,indice)=>{
          const ref=referenciaDaFatura({familiaId,cartaoId,mes:ciclo.mes});
          if(!somas.consultar(ref)) return;
          const numero=pagas+indice+1;
          const consulta=raiz.collection("lancamentos").where("faturaId","==",ref.id);
          const encontrados=await transacao.get(total>1?consulta:consulta.where("competencia","==",dados.data));
          const repetida=encontrados.docs.some(doc=>{
            const item=lerDocumento(doc);
            if(!item || item.excluidoEm || item.tipo!=="despesa") return false;
            const nome=normalizar(item.titulo??"");
            if(total>1 && (nome===titulo+" parcela "+numero+" "+total ||
              (nome===titulo && item.parcelaNumero===numero && item.parcelaTotal===total))) return true;
            return nome===titulo && item.competencia===dados.data && item.valorCentavos===valoresDasParcelas[indice];
          });
          if(repetida) throw new ErroDeNegocio({codigo:"compra_repetida",status:409,
            mensagem:"A compra ou uma parcela já consta na fatura de "+ciclo.mes+". Confira antes de continuar."});
        }));
      }
      const vinculo: { pagamentoVinculado?: string; saldoAnterior?: boolean; assinaturaId?: string } = {};
      if (dados.assinaturaId) {
        const ref = raiz.collection("assinaturas").doc(dados.assinaturaId);
        const atual = lerDocumento(await transacao.get(ref));
        const hoje = obterHojeNoFuso({ fuso: lerDocumento(await transacao.get(raiz))?.fuso });
        if (!atual?.ativa || atual.pausada || atual.cartaoId !== cartaoId || atual.proxima !== dados.data ||
            atual.proxima > hoje || atual.valorCentavos !== dados.valorCentavos || atual.titulo !== dados.titulo ||
            atual.categoriaId !== categoriaId) {
          throw new ErroDeNegocio({ status: 409, codigo: "assinatura_alterada", mensagem: "Confira o valor e a próxima data da assinatura." });
        }
        const mes = somarMeses({ mes: dados.data.slice(0, 7), meses: 1 });
        atualizarDocumento(transacao, ref, { proxima: montarDataNoMes({ mes, dia: Number(atual.inicio.slice(8)) }) });
        registrarHistorico({ transacao, familiaId, uid, entidade: "assinatura", entidadeId: ref.id, acao: "confirmada",
          antes: null, depois: { compraId, titulo: atual.titulo, valorCentavos: dados.valorCentavos, data: dados.data } });
        vinculo.assinaturaId = ref.id;
      }
      let titulo = dados.titulo;
      let categoriaDaCompra = categoriaId;
      if (dados.saldoAnteriorMes) {
        if (dados.valorCentavos > cartao.limiteJaUsadoCentavos) throw new ErroDeNegocio({
          codigo: "saldo_anterior_insuficiente", status: 409, mensagem: "O valor supera o limite anterior ainda sem fatura.",
        });
        atualizarDocumento(transacao, raiz.collection("cartoes").doc(cartaoId), {
          limiteJaUsadoCentavos: cartao.limiteJaUsadoCentavos - dados.valorCentavos,
        });
        vinculo.saldoAnterior = true;
        categoriaDaCompra = dados.categoriaId ?? ID_DA_CATEGORIA_DO_RESTANTE_DA_FATURA;
      }
      if (dados.lancamentoId) {
        const ref = raiz.collection("lancamentos").doc(dados.lancamentoId);
        const conta = lerDocumento(await transacao.get(ref));
        if (!conta || conta.excluidoEm || conta.tipo !== "despesa" || conta.cartaoId || conta.metaId ||
            conta.quitado || conta.valorEstimado || conta.noCreditoCentavos) {
          throw new ErroDeNegocio({ codigo: "conta_indisponivel", status: 409, mensagem: "Confira a conta e o valor antes de pagar no crédito." });
        }
        const restante = conta.valorCentavos - conta.pagoCentavos;
        if (restante !== dados.abertoEsperadoCentavos) throw new ErroDeNegocio({
          codigo: "saldo_alterado", status: 409, mensagem: "O saldo da conta mudou. Atualize a página antes de confirmar.",
        });
        if (restante <= 0 || dados.valorCentavos < restante) throw new ErroDeNegocio({
          codigo: "total_insuficiente", status: 409, mensagem: "O total cobrado deve cobrir o saldo da conta.",
        });
        titulo = conta.titulo;
        categoriaDaCompra = conta.categoriaId;
        const pag = raiz.collection("pagamentos").doc(compraId);
        vinculo.pagamentoVinculado = pag.id;
        gravarDocumento(transacao, pag, { tipo: "pagamento", lancamentoId: ref.id, compraId, cartaoId,
          contaId: null, contaDestinoId: null, data: dados.data, valorCentavos: restante,
          custoCentavos: dados.valorCentavos - restante, efeitoNoSaldoCentavos: 0,
          estornado: false, criadoPor: uid, criadoEm: FieldValue.serverTimestamp() });
        atualizarDocumento(transacao, ref, { pagoCentavos: conta.valorCentavos, noCreditoCentavos: restante,
          quitado: true, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
        registrarHistorico({ transacao, familiaId, uid, entidade: "lancamento", entidadeId: ref.id,
          acao: "pago_no_credito", antes: { pagoCentavos: conta.pagoCentavos }, depois: { titulo, valorCentavos: restante, compraId, cartaoId } });
      }
      const itens: ItemDaFaturaDto[] = [];
      valoresDasParcelas.forEach((valorCentavos, indice) => {
        const ciclo = ciclos[indice]!;
        const referencia = referenciasDasParcelas[indice]!;
        const pagas = dados.parcelasPagas ?? 0;
        const parcelado = dados.parcelas + pagas > 1;
        const item = gravarItemNaFatura({
          transacao,
          somas,
          familiaId,
          uid,
          referencia: referencia.id,
          cartaoId,
          ciclo,
          item: {
            tipo: "despesa",
            titulo, ...vinculo,
            ...(indice===0 && dados.referenciaOfx ? {referenciaOfx:dados.referenciaOfx}:{}),
            valorCentavos,
            competencia: dados.data,
            categoriaId: categoriaDaCompra,
            origem: ORIGENS_DE_LANCAMENTO.compraNoCartao,
            compraId,
            parcelaNumero: parcelado ? pagas + indice + 1 : null,
            parcelaTotal: parcelado ? pagas + dados.parcelas : null,
          },
        });
        itens.push(item);
      });
      somas.gravar();
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: "compra",
        entidadeId: compraId,
        acao: "criada",
        antes: null,
        depois: { cartaoId, valorCentavos: dados.valorCentavos, parcelas: dados.parcelas, data: dados.data },
      });
      return itens;
    },
  });
}

export async function excluirCompra({
  familiaId,
  uid,
  cartaoId,
  compraId,
}: {
  familiaId: string;
  uid: string;
  cartaoId: string;
  compraId: string;
}): Promise<void> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_EXCLUEM });
  const banco = obterBanco();
  const consulta = banco.collection(`familias/${familiaId}/lancamentos`).where("compraId", "==", compraId);

  await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const parcelas = (await transacao.get(consulta)).docs.filter((documento) => {
        const dados = lerDocumento(documento);
        return dados.excluidoEm === null && dados.cartaoId === cartaoId;
      });
      if (parcelas.length === 0) {
        throw new ErroDeNegocio({ codigo: "compra_nao_encontrada", mensagem: "Compra não encontrada.", status: 404 });
      }
      const idsDasFaturas = [...new Set(parcelas.map((parcela) => lerDocumento(parcela).faturaId as string))];
      const faturas = await Promise.all(idsDasFaturas.map((id) => transacao.get(banco.doc(`familias/${familiaId}/faturas/${id}`))));
      if (faturas.some((fatura) => ((lerDocumento(fatura)?.pagoCentavos as number | undefined) ?? 0) > 0)) {
        throw new ErroDeNegocio({
          codigo: "fatura_com_pagamento",
          mensagem: "Uma das faturas desta compra já tem pagamento. Estorne o pagamento da fatura antes.",
          status: 409,
        });
      }
      const somas = await lerParaSomar({ transacao, referencias: faturas.map((fatura) => fatura.ref) });
      const primeira = lerDocumento(parcelas[0]!)!;
      const raiz = banco.collection("familias").doc(familiaId);
      if (primeira.assinaturaId) {
        const ref = raiz.collection("assinaturas").doc(primeira.assinaturaId);
        const a = lerDocumento(await transacao.get(ref));
        if (a?.ativa) {
          const mes = somarMeses({ mes: primeira.competencia.slice(0,7), meses: 1 });
          if (a.proxima !== montarDataNoMes({ mes, dia: Number(a.inicio.slice(8)) }))
            throw new ErroDeNegocio({ status: 409, codigo: "assinatura_posterior", mensagem: "Há competências posteriores. Só a última confirmação pode ser desfeita." });
          atualizarDocumento(transacao, ref, { proxima: primeira.competencia });
        }
        registrarHistorico({ transacao, familiaId, uid, entidade: "assinatura", entidadeId: ref.id, acao: "desfeita",
          antes: { compraId }, depois: { titulo: primeira.titulo, data: primeira.competencia } });
      } else if (primeira.saldoAnterior) {
        const cartao = await lerCartao({ transacao, familiaId, cartaoId });
        const total = parcelas.reduce((s, p) => s + lerDocumento(p).valorCentavos, 0);
        atualizarDocumento(transacao, raiz.collection("cartoes").doc(cartaoId), { limiteJaUsadoCentavos: cartao.limiteJaUsadoCentavos + total });
      } else if (primeira.pagamentoVinculado) {
        const pag = raiz.collection("pagamentos").doc(compraId);
        const pagamento = lerDocumento(await transacao.get(pag));
        if (!pagamento || pagamento.estornado) throw new ErroDeNegocio({ codigo: "pagamento_invalido", mensagem: "Confira o pagamento vinculado.", status: 409 });
        const ref = raiz.collection("lancamentos").doc(pagamento.lancamentoId);
        const conta = lerDocumento(await transacao.get(ref));
        if (!conta || conta.noCreditoCentavos !== pagamento.valorCentavos) throw new ErroDeNegocio({ codigo: "vinculo_invalido", mensagem: "Confira a conta vinculada.", status: 409 });
        const dataEstorno = obterHojeNoFuso({ fuso: lerDocumento(await transacao.get(raiz))?.fuso });
        atualizarDocumento(transacao, pag, { estornado: true });
        gravarDocumento(transacao, raiz.collection("pagamentos").doc(), { tipo: "estorno", referenciaId: pag.id,
          lancamentoId: ref.id, valorCentavos: pagamento.valorCentavos, efeitoNoSaldoCentavos: 0,
          data: dataEstorno, contaId: null,
          estornado: false, criadoPor: uid, criadoEm: FieldValue.serverTimestamp() });
        atualizarDocumento(transacao, ref, { noCreditoCentavos: 0, pagoCentavos: conta.pagoCentavos - pagamento.valorCentavos, quitado: false });
      }
      for (const parcela of parcelas) {
        atualizarDocumento(transacao, parcela.ref, { excluidoEm: FieldValue.serverTimestamp(), atualizadoPor: uid });
        somas.somar({ referencia: banco.doc(`familias/${familiaId}/faturas/${lerDocumento(parcela).faturaId}`), deltas: { totalCentavos: -(lerDocumento(parcela).valorCentavos as number) } });
      }
      somas.gravar();
      registrarHistorico({ transacao, familiaId, uid, entidade: "compra", entidadeId: compraId, acao: "excluida", antes: null, depois: null });
    },
  });
}

export async function obterFatura({
  familiaId,
  uid,
  cartaoId,
  mes,
}: {
  familiaId: string;
  uid: string;
  cartaoId: string;
  mes: string;
}): Promise<DetalheDaFaturaDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const banco = obterBanco();
  const faturaId = montarIdDaFatura({ cartaoId, mes });
  const [hoje, cartao, fatura, itens, pagamentos] = await Promise.all([
    obterHojeDaFamilia({ familiaId }),
    lerCartao({ transacao: undefined, familiaId, cartaoId }),
    banco.doc(`familias/${familiaId}/faturas/${faturaId}`).get(),
    banco.collection(`familias/${familiaId}/lancamentos`).where("faturaId", "==", faturaId).get(),
    banco.collection(`familias/${familiaId}/pagamentos`).where("faturaId", "==", faturaId).get(),
  ]);
  const ciclo = calcularCicloDoMes({ mes, diaDeFechamento: cartao.diaDeFechamento, diaDeVencimento: cartao.diaDeVencimento });
  return {
    fatura: fatura.exists
      ? paraFaturaDto({ id: fatura.id, dados: lerDocumento(fatura) ?? {}, cartao, hoje })
      : montarFaturaVazia({ cartaoId, cartao, ciclo, hoje }),
    itens: itens.docs
      .filter((documento) => lerDocumento(documento).excluidoEm === null)
      .map((documento) => paraItemDaFaturaDto({ id: documento.id, dados: lerDocumento(documento) }))
      .sort((a, b) => a.competencia.localeCompare(b.competencia) || (a.titulo ?? "").localeCompare(b.titulo ?? "", "pt-BR")),
    pagamentos: pagamentos.docs
      .filter((documento) => lerDocumento(documento).tipo === "pagamento")
      .map((documento) => paraPagamentoDaFaturaDto({ id: documento.id, dados: lerDocumento(documento) }))
      .sort((a, b) => a.criadoEm.localeCompare(b.criadoEm)),
  };
}

export async function listarFaturasDoMes({ familiaId, uid, mes }: { familiaId: string; uid: string; mes: string }): Promise<FaturaDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_LEEM });
  const { inicio, fim } = obterIntervaloDoMes({ mes });
  const hoje = await obterHojeDaFamilia({ familiaId });
  return listarFaturasPorVencimento({ familiaId, inicio, fim, hoje });
}

export async function listarFaturasPorVencimento({
  comPendencias,
  familiaId,
  inicio,
  fim,
  hoje,
}: {
  familiaId: string;
  inicio: string;
  fim: string;
  hoje: string;
  comPendencias?: boolean;
}): Promise<FaturaDto[]> {
  const { faturas, cartoes } = await consultas.faturas(familiaId, inicio, fim, !!comPendencias);
  const identidadesDosCartoes = new Map(cartoes.map(({ id, dados }) => [id, lerIdentidadeDoCartao({ dados })]));
  return faturas
    .flatMap(({ id, dados }) => {
      const cartao = identidadesDosCartoes.get(dados.cartaoId);
      if (!cartao || (dados.totalCentavos ?? 0) <= 0) return [];
      return [paraFaturaDto({ id, dados, cartao, hoje })];
    })
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento) || a.cartaoNome.localeCompare(b.cartaoNome, "pt-BR"));
}

export async function pagarFatura({
  familiaId,
  uid,
  cartaoId,
  mes,
  valorCentavos,
  data,
  contaId,
  modo,
  abertoEsperadoCentavos, confirmarDiferenca=false, excedenteLiberaLimite,
  chaveDeIdempotencia,
}: {
  familiaId: string;
  uid: string;
  cartaoId: string;
  mes: string;
  valorCentavos: number;
  data: string;
  contaId: string | null | undefined;
  modo: ModoDePagamentoDaFatura;
  abertoEsperadoCentavos: number;
  confirmarDiferenca?: boolean;
  excedenteLiberaLimite: boolean;
  chaveDeIdempotencia: string | undefined;
}): Promise<ResultadoDoPagamentoDaFaturaDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "faturas" });
  const banco = obterBanco();
  const hoje = await obterHojeDaFamilia({ familiaId });
  const faturaId = montarIdDaFatura({ cartaoId, mes });
  const faturaRef = banco.doc(`familias/${familiaId}/faturas/${faturaId}`);
  const pagamentoRef = banco.collection(`familias/${familiaId}/pagamentos`).doc();
  const ajusteRef = banco.collection(`familias/${familiaId}/lancamentos`).doc();

  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia,
    pedido: { operacao: "fatura", abertoEsperadoCentavos, cartaoId, mes, valorCentavos, data, contaId, modo, confirmarDiferenca, excedenteLiberaLimite },
    acao: async (transacao) => {
      await exigirDataEfetiva(transacao, familiaId, data);
      const cartao = await lerCartao({ transacao, familiaId, cartaoId });
      const fatura = await transacao.get(faturaRef);
      const dadosDaFatura = lerDocumento(fatura) ?? {};
      const valores = lerValoresDaFatura({ dados: dadosDaFatura });
      const abertoCentavos = calcularAbertoDaFatura(valores);
      if (!fatura.exists || abertoCentavos <= 0) {
        throw new ErroDeNegocio({ codigo: "fatura_sem_valor_em_aberto", mensagem: "Esta fatura não tem valor em aberto.", status: 409 });
      }
      if (abertoEsperadoCentavos !== abertoCentavos) throw new ErroDeNegocio({
        codigo: "fatura_alterada", status: 409, mensagem: "O saldo da fatura mudou. Atualize e confira o valor antes de pagar.",
      });
      if (modo === MODOS_DE_PAGAMENTO_DA_FATURA.total && valorCentavos !== abertoCentavos && !confirmarDiferenca) {
        throw new ErroDeNegocio({codigo:"diferenca_nao_confirmada",status:409,
          mensagem:"Confirme a diferença antes de quitar ou registre apenas a parte paga."});
      }
      if (modo !== MODOS_DE_PAGAMENTO_DA_FATURA.total && valorCentavos >= abertoCentavos) {
        throw new ErroDeNegocio({
          codigo: "pagamento_parcial_invalido",
          mensagem: "No pagamento de uma parte, o valor precisa ser menor que o total em aberto.",
          status: 409,
        });
      }
      const contaDoPagamento = (contaId === undefined ? cartao.contaId : contaId) || ID_DA_CONTA_PADRAO;
      await exigirContaAtiva({ transacao, familiaId, contaId: contaDoPagamento });

      const diferencaCentavos = modo === MODOS_DE_PAGAMENTO_DA_FATURA.total ? valorCentavos - abertoCentavos : 0;
      const liberadoCentavos = excedenteLiberaLimite ? Math.min(Math.max(0, diferencaCentavos), cartao.limiteJaUsadoCentavos) : 0;
      const valorNaFaturaCentavos = valorCentavos - liberadoCentavos;
      const jurosCentavos = Math.max(0, diferencaCentavos - liberadoCentavos);
      const creditoCentavos = Math.max(0, -diferencaCentavos);
      const roladoCentavos = modo === MODOS_DE_PAGAMENTO_DA_FATURA.parcial ? abertoCentavos - valorCentavos : 0;
      const cicloDaFatura: CicloDaFatura = { mes, fechamento: dadosDaFatura.fechamento, vencimento: dadosDaFatura.vencimento };
      const cicloSeguinte = calcularCicloDoMes({
        mes: somarMeses({ mes, meses: 1 }),
        diaDeFechamento: cartao.diaDeFechamento,
        diaDeVencimento: cartao.diaDeVencimento,
      });
      const contaDoPagamentoRef = banco.doc(`familias/${familiaId}/contas/${contaDoPagamento}`);
      const cartaoRef = banco.doc(`familias/${familiaId}/cartoes/${cartaoId}`);
      const faturaSeguinteRef = referenciaDaFatura({ familiaId, cartaoId, mes: cicloSeguinte.mes });
      const somas = await lerParaSomar({ transacao, referencias: [contaDoPagamentoRef, cartaoRef, faturaRef, faturaSeguinteRef] });

      if (jurosCentavos > 0 || creditoCentavos > 0) {
        gravarItemNaFatura({
          transacao,
          somas,
          familiaId,
          uid,
          referencia: ajusteRef.id,
          cartaoId,
          ciclo: cicloDaFatura,
          item: {
            tipo: jurosCentavos > 0 ? "despesa" : "entrada",
            titulo: null,
            valorCentavos: jurosCentavos || creditoCentavos,
            competencia: data,
            categoriaId: jurosCentavos > 0 ? ID_DA_CATEGORIA_JUROS_E_TAXAS : ID_DA_CATEGORIA_DO_CREDITO_NA_FATURA,
            origem: jurosCentavos > 0 ? ORIGENS_DE_LANCAMENTO.jurosDaFatura : ORIGENS_DE_LANCAMENTO.creditoNaFatura,
            compraId: null,
            parcelaNumero: null,
            parcelaTotal: null,
          },
        });
      }
      if (roladoCentavos > 0) {
        gravarItemNaFatura({
          transacao,
          somas,
          familiaId,
          uid,
          referencia: ajusteRef.id,
          cartaoId,
          ciclo: cicloSeguinte,
          item: {
            tipo: "despesa",
            titulo: null,
            valorCentavos: roladoCentavos,
            competencia: cicloDaFatura.vencimento,
            categoriaId: ID_DA_CATEGORIA_DO_RESTANTE_DA_FATURA,
            origem: ORIGENS_DE_LANCAMENTO.restanteDaFatura,
            compraId: null,
            parcelaNumero: null,
            parcelaTotal: null,
          },
        });
      }

      gravarDocumento(transacao, pagamentoRef, {
        lancamentoId: null,
        faturaId,
        tipo: "pagamento",
        valorCentavos,
        data,
        contaId: contaDoPagamento,
        efeitoNoSaldoCentavos: -valorCentavos,
        estornado: false,
        jurosCentavos,
        creditoCentavos,
        roladoCentavos,
        liberadoCentavos,
        ajusteId: jurosCentavos > 0 || creditoCentavos > 0 || roladoCentavos > 0 ? ajusteRef.id : null,
        faturaSeguinteId: roladoCentavos > 0 ? montarIdDaFatura({ cartaoId, mes: cicloSeguinte.mes }) : null,
        criadoPor: uid,
        criadoEm: FieldValue.serverTimestamp(),
      });
      somas.somar({
        referencia: contaDoPagamentoRef,
        deltas: { efeitosAcumuladosCentavos: -valorCentavos },
        dadosSeNaoExistir: contaDoPagamento === ID_DA_CONTA_PADRAO ? CONTA_PADRAO : undefined,
      });
      if (liberadoCentavos > 0) somas.somar({ referencia: cartaoRef, deltas: { limiteJaUsadoCentavos: -liberadoCentavos } });
      somas.somar({ referencia: faturaRef, deltas: { pagoCentavos: valorNaFaturaCentavos, roladoCentavos } });
      somas.gravar();
      atualizarDocumento(transacao, faturaRef, { atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: "fatura",
        entidadeId: faturaId,
        acao: "paga",
        antes: { ...valores },
        depois: { contaId: contaDoPagamento, valorCentavos, modo, jurosCentavos, creditoCentavos, roladoCentavos, liberadoCentavos },
      });

      const valoresDepois = {
        totalCentavos: valores.totalCentavos + jurosCentavos - creditoCentavos,
        pagoCentavos: valores.pagoCentavos + valorNaFaturaCentavos,
        roladoCentavos: valores.roladoCentavos + roladoCentavos,
      };
      return {
        fatura: paraFaturaDto({ id: faturaId, dados: { ...dadosDaFatura, ...valoresDepois }, cartao, hoje }),
        jurosCentavos,
        creditoCentavos,
        roladoCentavos,
        liberadoCentavos,
      };
    },
  });
}

export async function estornarPagamentoDaFatura({
  familiaId,
  uid,
  cartaoId,
  mes,
  pagamentoId,
  data,
}: {
  familiaId: string;
  uid: string;
  cartaoId: string;
  mes: string;
  pagamentoId: string;
  data: string;
}): Promise<FaturaDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM, permissao: "estornarFatura" });
  const banco = obterBanco();
  const hoje = await obterHojeDaFamilia({ familiaId });
  const faturaId = montarIdDaFatura({ cartaoId, mes });
  const faturaRef = banco.doc(`familias/${familiaId}/faturas/${faturaId}`);
  const pagamentoRef = banco.doc(`familias/${familiaId}/pagamentos/${pagamentoId}`);
  const estornoRef = banco.collection(`familias/${familiaId}/pagamentos`).doc();

  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      await exigirDataEfetiva(transacao, familiaId, data);
      const cartao = await lerCartao({ transacao, familiaId, cartaoId });
      const [fatura, pagamento] = await Promise.all([transacao.get(faturaRef), transacao.get(pagamentoRef)]);
      const dadosDoPagamento = lerDocumento(pagamento);
      if (!pagamento.exists || !dadosDoPagamento || dadosDoPagamento.faturaId !== faturaId || dadosDoPagamento.tipo !== "pagamento") {
        throw new ErroDeNegocio({ codigo: "pagamento_nao_encontrado", mensagem: "Pagamento não encontrado.", status: 404 });
      }
      conferirEstorno(data, dadosDoPagamento.data);
      if (dadosDoPagamento.estornado === true) {
        throw new ErroDeNegocio({ codigo: "pagamento_ja_estornado", mensagem: "Este pagamento já foi estornado.", status: 409 });
      }
      const ajusteRef = dadosDoPagamento.ajusteId ? banco.doc(`familias/${familiaId}/lancamentos/${dadosDoPagamento.ajusteId}`) : null;
      const faturaSeguinteRef = dadosDoPagamento.faturaSeguinteId
        ? banco.doc(`familias/${familiaId}/faturas/${dadosDoPagamento.faturaSeguinteId}`)
        : null;
      const faturaSeguinte = faturaSeguinteRef ? await transacao.get(faturaSeguinteRef) : null;
      if (((lerDocumento(faturaSeguinte)?.pagoCentavos as number | undefined) ?? 0) > 0) {
        throw new ErroDeNegocio({
          codigo: "fatura_seguinte_paga",
          mensagem: "O restante deste pagamento já está numa fatura seguinte com pagamento. Estorne aquele pagamento antes.",
          status: 409,
        });
      }

      const valorCentavos = dadosDoPagamento.valorCentavos as number;
      const jurosCentavos = (dadosDoPagamento.jurosCentavos as number | undefined) ?? 0;
      const creditoCentavos = (dadosDoPagamento.creditoCentavos as number | undefined) ?? 0;
      const roladoCentavos = (dadosDoPagamento.roladoCentavos as number | undefined) ?? 0;
      const liberadoCentavos = (dadosDoPagamento.liberadoCentavos as number | undefined) ?? 0;
      const valorNaFaturaCentavos = valorCentavos - liberadoCentavos;

      const contaRef = dadosDoPagamento.contaId ? banco.doc(`familias/${familiaId}/contas/${dadosDoPagamento.contaId}`) : null;
      const cartaoRef = banco.doc(`familias/${familiaId}/cartoes/${cartaoId}`);
      const somas = await lerParaSomar({ transacao, referencias: [cartaoRef, faturaRef, ...(contaRef ? [contaRef] : []), ...(faturaSeguinteRef ? [faturaSeguinteRef] : [])] });
      atualizarDocumento(transacao, pagamentoRef, { estornado: true });
      if (liberadoCentavos > 0) somas.somar({ referencia: cartaoRef, deltas: { limiteJaUsadoCentavos: liberadoCentavos } });
      gravarDocumento(transacao, estornoRef, {
        lancamentoId: null,
        faturaId,
        tipo: "estorno",
        referenciaId: pagamentoId,
        valorCentavos,
        data,
        contaId: dadosDoPagamento.contaId ?? null,
        efeitoNoSaldoCentavos: valorCentavos,
        estornado: false,
        criadoPor: uid,
        criadoEm: FieldValue.serverTimestamp(),
      });
      if (contaRef) somas.somar({ referencia: contaRef, deltas: { efeitosAcumuladosCentavos: valorCentavos } });
      if (ajusteRef) atualizarDocumento(transacao, ajusteRef, { excluidoEm: FieldValue.serverTimestamp(), atualizadoPor: uid });
      if (faturaSeguinteRef && roladoCentavos > 0) somas.somar({ referencia: faturaSeguinteRef, deltas: { totalCentavos: -roladoCentavos } });
      const ajusteNoTotalCentavos = jurosCentavos - creditoCentavos;
      somas.somar({ referencia: faturaRef, deltas: { pagoCentavos: -valorNaFaturaCentavos, roladoCentavos: -roladoCentavos, totalCentavos: -ajusteNoTotalCentavos } });
      somas.gravar();
      atualizarDocumento(transacao, faturaRef, { atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: "fatura",
        entidadeId: faturaId,
        acao: "pagamento_estornado",
        antes: null,
        depois: { pagamentoId, valorCentavos },
      });

      const valores = lerValoresDaFatura({ dados: lerDocumento(fatura) ?? {} });
      return paraFaturaDto({
        id: faturaId,
        dados: {
          ...lerDocumento(fatura),
          totalCentavos: valores.totalCentavos - ajusteNoTotalCentavos,
          pagoCentavos: valores.pagoCentavos - valorNaFaturaCentavos,
          roladoCentavos: valores.roladoCentavos - roladoCentavos,
        },
        cartao,
        hoje,
      });
    },
  });
}

function gravarItemNaFatura({
  transacao,
  somas,
  familiaId,
  uid,
  referencia,
  cartaoId,
  ciclo,
  item,
}: {
  transacao: Transaction;
  somas: SomasNaTransacao;
  familiaId: string;
  uid: string;
  referencia: string;
  cartaoId: string;
  ciclo: CicloDaFatura;
  item: Omit<ItemDaFaturaDto, "id">;
}): ItemDaFaturaDto {
  const banco = obterBanco();
  const faturaId = montarIdDaFatura({ cartaoId, mes: ciclo.mes });
  const efeitoNoTotal = item.tipo === "despesa" ? item.valorCentavos : -item.valorCentavos;
  somas.somar({
    referencia: referenciaDaFatura({ familiaId, cartaoId, mes: ciclo.mes }),
    deltas: { totalCentavos: efeitoNoTotal },
    dadosSeNaoExistir: { cartaoId, mes: ciclo.mes, fechamento: ciclo.fechamento, vencimento: ciclo.vencimento, pagoCentavos: 0, roladoCentavos: 0 },
  });
  gravarDocumento(transacao, banco.doc(`familias/${familiaId}/lancamentos/${referencia}`), {
    ...item,
    vencimento: ciclo.vencimento,
    contaId: null,
    cartaoId,
    faturaId,
    fixoId: null,
    valorEstimado: false,
    pagoCentavos: 0,
    quitado: false,
    observacao: null,
    excluidoEm: null,
    criadoPor: uid,
    criadoEm: FieldValue.serverTimestamp(),
  });
  return { id: referencia, ...item };
}

function referenciaDaFatura({ familiaId, cartaoId, mes }: { familiaId: string; cartaoId: string; mes: string }): DocumentReference {
  return obterBanco().doc(`familias/${familiaId}/faturas/${montarIdDaFatura({ cartaoId, mes })}`);
}

async function lerCartao({
  transacao,
  familiaId,
  cartaoId,
}: {
  transacao: Transaction | undefined;
  familiaId: string;
  cartaoId: string;
}): Promise<DadosDoCartaoGravado> {
  const referencia = obterBanco().doc(`familias/${familiaId}/cartoes/${cartaoId}`);
  const documento = transacao ? await transacao.get(referencia) : await referencia.get();
  const dados = lerDocumento(documento);
  if (!documento.exists || !dados || dados.ativo !== true) throw erroDeCartaoNaoEncontrado();
  return {
    arquivado: !!dados.arquivado,
    nome: dados.nome,
    titular: dados.titular,
    emissor: dados.emissor ?? EMISSOR_NAO_INFORMADO,
    bandeira: dados.bandeira ?? BANDEIRA_NAO_INFORMADA,
    limiteCentavos: dados.limiteCentavos,
    limiteJaUsadoCentavos: (dados.limiteJaUsadoCentavos as number | undefined) ?? 0,
    diaDeFechamento: dados.diaDeFechamento,
    diaDeVencimento: dados.diaDeVencimento,
    contaId: dados.contaId ?? null,
  };
}

function erroDeCartaoNaoEncontrado(): ErroDeNegocio {
  return new ErroDeNegocio({ codigo: "cartao_nao_encontrado", mensagem: "Cartão não encontrado.", status: 404 });
}

async function obterHojeDaFamilia({ familiaId }: { familiaId: string }): Promise<string> {
  const familia = await obterBanco().doc(`familias/${familiaId}`).get();
  return obterHojeNoFuso({ fuso: lerDocumento(familia)?.fuso });
}

function lerValoresDaFatura({ dados }: { dados: DocumentData }): { totalCentavos: number; pagoCentavos: number; roladoCentavos: number } {
  return {
    totalCentavos: (dados.totalCentavos as number | undefined) ?? 0,
    pagoCentavos: (dados.pagoCentavos as number | undefined) ?? 0,
    roladoCentavos: (dados.roladoCentavos as number | undefined) ?? 0,
  };
}

function lerIdentidadeDoCartao({ dados }: { dados: DocumentData }): { nome: string; emissor: EmissorDeCartao; bandeira: BandeiraDeCartao } {
  return { nome: dados.nome, emissor: dados.emissor ?? EMISSOR_NAO_INFORMADO, bandeira: dados.bandeira ?? BANDEIRA_NAO_INFORMADA };
}

function paraFaturaDto({
  id,
  dados,
  cartao,
  hoje,
}: {
  id: string;
  dados: DocumentData;
  cartao: { nome: string; emissor: EmissorDeCartao };
  hoje: string;
}): FaturaDto {
  const valores = lerValoresDaFatura({ dados });
  const abertoCentavos = calcularAbertoDaFatura(valores);
  return {
    id,
    cartaoId: dados.cartaoId,
    cartaoNome: cartao.nome,
    cartaoEmissor: cartao.emissor,
    mes: dados.mes,
    fechamento: dados.fechamento,
    vencimento: dados.vencimento,
    ...valores,
    abertoCentavos,
    situacao: calcularSituacaoDaFatura({
      totalCentavos: valores.totalCentavos,
      abertoCentavos,
      roladoCentavos: valores.roladoCentavos,
      fechamento: dados.fechamento,
      vencimento: dados.vencimento,
      hoje,
    }),
  };
}

function montarFaturaVazia({
  cartaoId,
  cartao,
  ciclo,
  hoje,
}: {
  cartaoId: string;
  cartao: { nome: string; emissor: EmissorDeCartao };
  ciclo: CicloDaFatura;
  hoje: string;
}): FaturaDto {
  return paraFaturaDto({
    id: montarIdDaFatura({ cartaoId, mes: ciclo.mes }),
    dados: { cartaoId, mes: ciclo.mes, fechamento: ciclo.fechamento, vencimento: ciclo.vencimento },
    cartao,
    hoje,
  });
}

function paraItemDaFaturaDto({ id, dados }: { id: string; dados: DocumentData }): ItemDaFaturaDto {
  return {
    id,
    tipo: dados.tipo,
    titulo: dados.titulo ?? null,
    valorCentavos: dados.valorCentavos,
    competencia: dados.competencia,
    ...(dados.referenciaOfx?{referenciaOfx:dados.referenciaOfx}:{}),
    categoriaId: dados.categoriaId,
    origem: dados.origem,
    compraId: dados.compraId ?? null,
    parcelaNumero: dados.parcelaNumero ?? null,
    parcelaTotal: dados.parcelaTotal ?? null,
  };
}

function paraPagamentoDaFaturaDto({ id, dados }: { id: string; dados: DocumentData }): PagamentoDaFaturaDto {
  return {
    id,
    valorCentavos: dados.valorCentavos,
    data: dados.data,
    contaId: dados.contaId ?? null,
    estornado: dados.estornado === true,
    jurosCentavos: dados.jurosCentavos ?? 0,
    creditoCentavos: dados.creditoCentavos ?? 0,
    roladoCentavos: dados.roladoCentavos ?? 0,
    liberadoCentavos: dados.liberadoCentavos ?? 0,
    criadoEm: (dados.criadoEm?.toDate?.() as Date | undefined)?.toISOString() ?? "",
  };
}
