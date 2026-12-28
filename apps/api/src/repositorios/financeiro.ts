export type Conta = {
  nome: string; tipo: string; ativa: boolean;
  saldoInicialCentavos: number; efeitosAcumuladosCentavos?: number;
};
export type Transferencia = {
  origemId: string; destinoId: string; valorCentavos: number;
  resgate?: boolean; referenciaId?: string | null; estornada?: boolean;
};
export type Orcamento = { mes: string; categoriaId: string; valorCentavos: number };
export type Ajuste = { contaId: string; motivo: string; saldoCentavos: number; efeitoNoSaldoCentavos: number };

export interface EscritaFinanceira {
  conta(id: string): Promise<Conta | undefined>;
  transferencia(id: string): Promise<Transferencia | undefined>;
  orcamento(mes: string, categoriaId: string): Promise<{ despesaAtiva: boolean; anterior?: number }>;
  definirEfeitos(id: string, centavos: number): Promise<void>;
  ajustar(dados: Ajuste, saldoAnterior: number): Promise<string>;
  movimentar(dados: Transferencia, titulo: string): Promise<string>;
  salvarOrcamento(dados: Orcamento, anterior?: number): Promise<string>;
}

export type Contexto = {
  familiaId: string; uid: string; chaveDeIdempotencia: string;
  acaoHistorico: string; pedido: Record<string, unknown>;
};

export interface UnidadeFinanceira {
  executar<T>(contexto: Contexto, acao: (escrita: EscritaFinanceira) => Promise<T>): Promise<T>;
}

export type Movimento = {
  id: string; fonte: "pagamentos" | "transferencias" | "ajustes"; data: string;
  origemId?: string; destinoId?: string; contaDestinoId?: string; tipo?: string;
  valorCentavos?: number; efeitoNoSaldoCentavos?: number; motivo?: string;
  referenciaId?: string; faturaId?: string; resgate?: boolean; estornada?: boolean;
};

export type Periodos = {
  lancamentos: { pagoCentavos?: number; vencimento: string; tipo: string; valorCentavos: number; noCreditoCentavos?: number;
    origem?: string; categoriaId?: string; excluidoEm?: unknown; metaId?: string; cartaoId?: string }[];
  faturas: { pagoCentavos?: number; vencimento: string; totalCentavos: number; roladoCentavos?: number }[];
  pagamentos: Fluxo[]; ajustes: Fluxo[];
};
type Fluxo = { data: string; contaDestinoId?: string; efeitoNoSaldoCentavos?: number };

// Projeções legadas do planejador e da exportação, ainda com campos variáveis.
export type Registro = Record<string, any>;
type Item = { id: string; dados: Registro };
export interface ConsultasFinanceiras {
  contas(familiaId: string): Promise<Item[]>;
  vencimentos(familiaId: string, inicio: string, fim: string, incluirAtrasados: boolean, somenteAbertos: boolean): Promise<(Item & { revisao: string })[]>;
  faturas(familiaId: string, inicio: string, fim: string, comPendencias: boolean): Promise<{ cartoes: Item[]; faturas: Item[] }>;
  familia(familiaId: string): Promise<{ fuso: string; corte?: {inicio:string;manter:string[]}; indexada: boolean }>;
  limites(familiaId: string): Promise<Registro[]>;
  parcelas(familiaId: string, mes: string): Promise<Registro[]>;
  assinaturas(familiaId: string): Promise<(Registro & { id: string })[]>;
  carregarRecorrencias(familiaId: string, mes: string, itens: { id: string }[]): Promise<{
    fixos: (Registro & { id: string })[]; objetivos: (Registro & { id: string })[]; excluidos: Set<string>;
  }>;
  analisar(familiaId: string, inicio: string, fimExclusivo: string): Promise<Periodos & {
    limites: Orcamento[]; fuso: string;
  }>;
  extrato(familiaId: string, contaId: string, inicio: string, fimInclusivo: string): Promise<Movimento[]>;
  lixeira(familiaId: string): Promise<{ id: string; titulo: string; vencimento: string; valorCentavos: number }[]>;
}
