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
import { obterHojeNoFuso, obterIntervaloDoMes, somarMeses } from "../dominio/datas.ts";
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
  titulo: string | null;
  valorCentavos: number;
  data: string;
  parcelas: number;
  categoriaId: string | undefined;
};

type DadosDoCartaoGravado = {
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
  const banco = obterBanco();
  const [hoje, cartoes] = await Promise.all([
    obterHojeDaFamilia({ familiaId }),
    banco.collection(`familias/${familiaId}/cartoes`).where("ativo", "==", true).get(),
  ]);
  const faturasPorCartao = await Promise.all(
    cartoes.docs.map((cartao) => banco.collection(`familias/${familiaId}/faturas`).where("cartaoId", "==", cartao.id).get()),
  );
  const faturas = faturasPorCartao.flatMap((consulta) => consulta.docs);
  return cartoes.docs
    .map((documento): CartaoDto => {
      const dados = documento.data();
      const faturasDoCartao = faturas
        .filter((fatura) => fatura.data().cartaoId === documento.id)
        .map((fatura) => paraFaturaDto({ id: fatura.id, dados: fatura.data(), cartao: lerIdentidadeDoCartao({ dados }), hoje }));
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
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });
  const contaId = dados.contaId ?? null;
  if (contaId) await exigirContaAtiva({ familiaId, contaId });
  const hoje = await obterHojeDaFamilia({ familiaId });
  const cartaoRef = obterBanco().collection(`familias/${familiaId}/cartoes`).doc();
  const documento = { ...dados, contaId, ativo: true };
  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia,
    acao: async (transacao) => {
      transacao.set(cartaoRef, { ...documento, criadoPor: uid, criadoEm: FieldValue.serverTimestamp() });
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
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });
  if (alteracoes.contaId) await exigirContaAtiva({ familiaId, contaId: alteracoes.contaId });
  const cartaoRef = obterBanco().doc(`familias/${familiaId}/cartoes/${cartaoId}`);
  await executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia: undefined,
    acao: async (transacao) => {
      const atual = await lerCartao({ transacao, familiaId, cartaoId });
      if ((alteracoes.limiteJaUsadoCentavos ?? atual.limiteJaUsadoCentavos) > (alteracoes.limiteCentavos ?? atual.limiteCentavos)) {
        throw new ErroDeNegocio({ codigo: "limite_ja_usado_acima_do_limite", mensagem: "O limite já usado não pode passar do limite do cartão.", status: 400 });
      }
      transacao.update(cartaoRef, { ...alteracoes, atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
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
  familiaId,
  uid,
  cartaoId,
  dados,
  chaveDeIdempotencia,
}: {
  familiaId: string;
  uid: string;
  cartaoId: string;
  dados: DadosDaCompra;
  chaveDeIdempotencia: string | undefined;
}): Promise<ItemDaFaturaDto[]> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });
  const categoriaId = dados.categoriaId ?? ID_DA_CATEGORIA_SEM_CATEGORIA;
  await validarReferencias({ familiaId, tipo: "despesa", categoriaId, contaId: null });
  const banco = obterBanco();
  const compraId = banco.collection(`familias/${familiaId}/lancamentos`).doc().id;
  const valoresDasParcelas = dividirEmParcelas({ totalCentavos: dados.valorCentavos, parcelas: dados.parcelas });
  const referenciasDasParcelas = valoresDasParcelas.map(() => banco.collection(`familias/${familiaId}/lancamentos`).doc());

  return executarEmTransacao({
    familiaId,
    uid,
    chaveDeIdempotencia,
    acao: async (transacao) => {
      const cartao = await lerCartao({ transacao, familiaId, cartaoId });
      const primeiroCiclo = calcularCicloDaCompra({ data: dados.data, diaDeFechamento: cartao.diaDeFechamento, diaDeVencimento: cartao.diaDeVencimento });
      const ciclos = valoresDasParcelas.map((_, indice) =>
        calcularCicloDoMes({
          mes: somarMeses({ mes: primeiroCiclo.mes, meses: indice }),
          diaDeFechamento: cartao.diaDeFechamento,
          diaDeVencimento: cartao.diaDeVencimento,
        }),
      );
      const somas = await lerParaSomar({ transacao, referencias: ciclos.map((ciclo) => referenciaDaFatura({ familiaId, cartaoId, mes: ciclo.mes })) });
      const itens: ItemDaFaturaDto[] = [];
      valoresDasParcelas.forEach((valorCentavos, indice) => {
        const ciclo = ciclos[indice]!;
        const referencia = referenciasDasParcelas[indice]!;
        const parcelado = dados.parcelas > 1;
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
            titulo: dados.titulo,
            valorCentavos,
            competencia: dados.data,
            categoriaId,
            origem: ORIGENS_DE_LANCAMENTO.compraNoCartao,
            compraId,
            parcelaNumero: parcelado ? indice + 1 : null,
            parcelaTotal: parcelado ? dados.parcelas : null,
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
        const dados = documento.data();
        return dados.excluidoEm === null && dados.cartaoId === cartaoId;
      });
      if (parcelas.length === 0) {
        throw new ErroDeNegocio({ codigo: "compra_nao_encontrada", mensagem: "Compra não encontrada.", status: 404 });
      }
      const idsDasFaturas = [...new Set(parcelas.map((parcela) => parcela.data().faturaId as string))];
      const faturas = await Promise.all(idsDasFaturas.map((id) => transacao.get(banco.doc(`familias/${familiaId}/faturas/${id}`))));
      if (faturas.some((fatura) => ((fatura.data()?.pagoCentavos as number | undefined) ?? 0) > 0)) {
        throw new ErroDeNegocio({
          codigo: "fatura_com_pagamento",
          mensagem: "Uma das faturas desta compra já tem pagamento. Estorne o pagamento da fatura antes.",
          status: 409,
        });
      }
      const somas = await lerParaSomar({ transacao, referencias: faturas.map((fatura) => fatura.ref) });
      for (const parcela of parcelas) {
        transacao.update(parcela.ref, { excluidoEm: FieldValue.serverTimestamp(), atualizadoPor: uid });
        somas.somar({ referencia: banco.doc(`familias/${familiaId}/faturas/${parcela.data().faturaId}`), deltas: { totalCentavos: -(parcela.data().valorCentavos as number) } });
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
      ? paraFaturaDto({ id: fatura.id, dados: fatura.data() ?? {}, cartao, hoje })
      : montarFaturaVazia({ cartaoId, cartao, ciclo, hoje }),
    itens: itens.docs
      .filter((documento) => documento.data().excluidoEm === null)
      .map((documento) => paraItemDaFaturaDto({ id: documento.id, dados: documento.data() }))
      .sort((a, b) => a.competencia.localeCompare(b.competencia) || (a.titulo ?? "").localeCompare(b.titulo ?? "", "pt-BR")),
    pagamentos: pagamentos.docs
      .filter((documento) => documento.data().tipo === "pagamento")
      .map((documento) => paraPagamentoDaFaturaDto({ id: documento.id, dados: documento.data() }))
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
  familiaId,
  inicio,
  fim,
  hoje,
}: {
  familiaId: string;
  inicio: string;
  fim: string;
  hoje: string;
}): Promise<FaturaDto[]> {
  const banco = obterBanco();
  const [faturas, cartoes] = await Promise.all([
    banco.collection(`familias/${familiaId}/faturas`).where("vencimento", ">=", inicio).where("vencimento", "<=", fim).get(),
    banco.collection(`familias/${familiaId}/cartoes`).get(),
  ]);
  const identidadesDosCartoes = new Map(cartoes.docs.map((cartao) => [cartao.id, lerIdentidadeDoCartao({ dados: cartao.data() })]));
  return faturas.docs
    .flatMap((fatura) => {
      const cartao = identidadesDosCartoes.get(fatura.data().cartaoId);
      if (!cartao || ((fatura.data().totalCentavos as number | undefined) ?? 0) <= 0) return [];
      return [paraFaturaDto({ id: fatura.id, dados: fatura.data(), cartao, hoje })];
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
  excedenteLiberaLimite,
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
  excedenteLiberaLimite: boolean;
  chaveDeIdempotencia: string | undefined;
}): Promise<ResultadoDoPagamentoDaFaturaDto> {
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });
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
    acao: async (transacao) => {
      const cartao = await lerCartao({ transacao, familiaId, cartaoId });
      const fatura = await transacao.get(faturaRef);
      const dadosDaFatura = fatura.data() ?? {};
      const valores = lerValoresDaFatura({ dados: dadosDaFatura });
      const abertoCentavos = calcularAbertoDaFatura(valores);
      if (!fatura.exists || abertoCentavos <= 0) {
        throw new ErroDeNegocio({ codigo: "fatura_sem_valor_em_aberto", mensagem: "Esta fatura não tem valor em aberto.", status: 409 });
      }
      if (modo === MODOS_DE_PAGAMENTO_DA_FATURA.parcial && valorCentavos >= abertoCentavos) {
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

      transacao.set(pagamentoRef, {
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
      transacao.update(faturaRef, { atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
      registrarHistorico({
        transacao,
        familiaId,
        uid,
        entidade: "fatura",
        entidadeId: faturaId,
        acao: "paga",
        antes: { ...valores },
        depois: { valorCentavos, modo, jurosCentavos, creditoCentavos, roladoCentavos, liberadoCentavos },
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
  await exigirPapel({ familiaId, uid, papeisPermitidos: PAPEIS_QUE_ESCREVEM });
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
      const cartao = await lerCartao({ transacao, familiaId, cartaoId });
      const [fatura, pagamento] = await Promise.all([transacao.get(faturaRef), transacao.get(pagamentoRef)]);
      const dadosDoPagamento = pagamento.data();
      if (!pagamento.exists || !dadosDoPagamento || dadosDoPagamento.faturaId !== faturaId || dadosDoPagamento.tipo !== "pagamento") {
        throw new ErroDeNegocio({ codigo: "pagamento_nao_encontrado", mensagem: "Pagamento não encontrado.", status: 404 });
      }
      if (dadosDoPagamento.estornado === true) {
        throw new ErroDeNegocio({ codigo: "pagamento_ja_estornado", mensagem: "Este pagamento já foi estornado.", status: 409 });
      }
      const ajusteRef = dadosDoPagamento.ajusteId ? banco.doc(`familias/${familiaId}/lancamentos/${dadosDoPagamento.ajusteId}`) : null;
      const faturaSeguinteRef = dadosDoPagamento.faturaSeguinteId
        ? banco.doc(`familias/${familiaId}/faturas/${dadosDoPagamento.faturaSeguinteId}`)
        : null;
      const faturaSeguinte = faturaSeguinteRef ? await transacao.get(faturaSeguinteRef) : null;
      if (((faturaSeguinte?.data()?.pagoCentavos as number | undefined) ?? 0) > 0) {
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
      transacao.update(pagamentoRef, { estornado: true });
      if (liberadoCentavos > 0) somas.somar({ referencia: cartaoRef, deltas: { limiteJaUsadoCentavos: liberadoCentavos } });
      transacao.set(estornoRef, {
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
      if (ajusteRef) transacao.update(ajusteRef, { excluidoEm: FieldValue.serverTimestamp(), atualizadoPor: uid });
      if (faturaSeguinteRef && roladoCentavos > 0) somas.somar({ referencia: faturaSeguinteRef, deltas: { totalCentavos: -roladoCentavos } });
      const ajusteNoTotalCentavos = jurosCentavos - creditoCentavos;
      somas.somar({ referencia: faturaRef, deltas: { pagoCentavos: -valorNaFaturaCentavos, roladoCentavos: -roladoCentavos, totalCentavos: -ajusteNoTotalCentavos } });
      somas.gravar();
      transacao.update(faturaRef, { atualizadoPor: uid, atualizadoEm: FieldValue.serverTimestamp() });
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

      const valores = lerValoresDaFatura({ dados: fatura.data() ?? {} });
      return paraFaturaDto({
        id: faturaId,
        dados: {
          ...fatura.data(),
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
  transacao.set(banco.doc(`familias/${familiaId}/lancamentos/${referencia}`), {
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
  const dados = documento.data();
  if (!documento.exists || !dados || dados.ativo !== true) throw erroDeCartaoNaoEncontrado();
  return {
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
  return obterHojeNoFuso({ fuso: familia.data()?.fuso });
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
