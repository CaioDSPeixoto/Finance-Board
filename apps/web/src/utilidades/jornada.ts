import type { Lancamento, Meta } from "../api/financeiro";
import type { components } from "../api/tipos-gerados";
import type { NomeDoIcone } from "../componentes/Icone";

export type Selo = {
  id: string; nome: string; icone: NomeDoIcone; descricao: string;
  atual: number; alvo: number; rota: string; acao: string;
};

export function jornada(mes: string, metas: Meta[], registros: Lancamento[], dados: components["schemas"]["Analise"]) {
  const movimentos = registros.filter(l=>l.vencimento.startsWith(mes+"-") && !l.metaId);
  const classificados = movimentos.filter(l=>l.categoriaId && l.categoriaId!=="sem-categoria");
  const meses = new Set<string>();
  for (const meta of metas) {
    for (const aporte of meta.aportesPorVencimento ?? []) {
      if (aporte.pagoCentavos>0 && aporte.mes<=mes) meses.add(aporte.mes);
    }
  }
  const validas = metas.filter(m=>m.situacao!=="encerrada" && m.valorAlvoCentavos>0);
  const progresso = validas.reduce((maior,m)=>Math.max(maior,
    Math.floor(100*m.guardadoCentavos/m.valorAlvoCentavos)),0);
  const orcamentos = dados.orcamentos.filter(o=>o.mes===mes && o.valorCentavos>0);
  const mesesComMovimento = Object.entries(dados.mensal).filter(([periodo,d])=>
    periodo<=mes && (d.entradasCentavos>0 || d.despesasCentavos>0)).length;
  const verMetas = {rota:"/metas",acao:"Ver metas"};
  const verLancamentos = {rota:"/lancamentos?mes="+mes,acao:"Revisar lançamentos"};
  const selos:Selo[] = [
    {id:"inicio",nome:"Primeiro registro",icone:"lancamentos",descricao:"Ter uma entrada ou despesa com vencimento neste mês.",
      atual:movimentos.length,alvo:1,...verLancamentos},
    {id:"categorias",nome:"Tudo no lugar",icone:"confirmar",descricao:"Categorizar todas as entradas e despesas da lista mensal, exceto metas.",
      atual:classificados.length,alvo:Math.max(1,movimentos.length),...verLancamentos},
    {id:"orcamento",nome:"Plano do mês",icone:"grafico",descricao:"Definir um orçamento de categoria para este mês.",
      atual:orcamentos.length,alvo:1,rota:"/financas?aba=Orçamentos",acao:"Ver orçamentos"},
    {id:"historico",nome:"Diário em dia",icone:"calendario",descricao:"Ter entradas ou despesas por vencimento neste mês e nos dois anteriores.",
      atual:mesesComMovimento,alvo:3,rota:"/financas?aba=Relatórios",acao:"Ver relatório"},
    {id:"meta",nome:"Uma semente",icone:"meta",descricao:"Ter uma meta ativa ou concluída.",atual:validas.length,alvo:1,...verMetas},
    {id:"constancia",nome:"Criando raízes",icone:"fixos",descricao:"Ter aportes em três dos últimos quatro meses por vencimento. Cada mês conta uma vez.",
      atual:meses.size,alvo:3,...verMetas},
    {id:"metade",nome:"Meio caminho",icone:"alta",descricao:"Alcançar 50% do valor de uma meta ativa ou concluída.",
      atual:progresso,alvo:50,...verMetas},
    {id:"colheita",nome:"Hora da colheita",icone:"trofeu",descricao:"Alcançar o valor total de uma meta ativa ou concluída.",
      atual:progresso,alvo:100,...verMetas},
  ];
  const lista = selos.map(s=>({...s,atual:Math.min(s.atual,s.alvo),completo:s.atual>=s.alvo}));
  const ganhos = lista.filter(s=>s.completo).length;
  const niveis = ["Semente","Broto","Muda","Cajueiro","Cajueiro em flor"];
  const nivel = Math.floor(ganhos/2);
  return {lista,ganhos,nivel,nome:niveis[nivel],proximo:niveis[nivel+1],meses};
}
