import { useState } from "react";
import type { Conta } from "../api/financeiro";
import type { components } from "../api/tipos-gerados";
import { formatarCentavos } from "../utilidades/dinheiro";
import { deslocarMes, formatarNomeDoMes } from "../utilidades/datas";
import { classes } from "../tema/classes";
import { useValoresOcultos } from "../api/usuario";
import { ValorProtegido } from "./ValorProtegido";

export type Analise = components["schemas"]["Analise"];
export type Plano = components["schemas"]["Plano"];
export const moeda = (n: number) => <ValorProtegido>{formatarCentavos(n)}</ValorProtegido>;
export const mover = (mes: string, deslocamento: number) => deslocarMes({ mes, deslocamento });
export const nomeMes = (mes: string) => formatarNomeDoMes({ mes });
export const percentual = (a: number, b: number) => b > 0 ? Math.round(100 * a / b) + "%" : "Sem base";
export function Barras({ valores }: { valores: [string,number][] }) {
  const oculto = useValoresOcultos();
  const escala = valores.reduce((maior,[,v])=>Math.max(maior,Math.abs(v)),1);
  return <div className="grid gap-3 text-sm">{valores.map(([nome, valor],indice) =>
    <div key={nome+indice}>
      <div className="flex flex-wrap justify-between gap-1"><span className="break-words">{nome}</span><b>{moeda(valor)}</b></div>
      {!oculto && <div className="mt-1 h-2 overflow-hidden rounded-full bg-superficie-alta">
        <div className={valor < 0 || nome === "Despesas" ? "h-full bg-perigo" : nome === "Entradas" ? "h-full bg-sucesso" : "h-full bg-destaque-claro"} style={{width: Math.abs(valor) * 100 / escala + "%"}} />
      </div>}
    </div>)}</div>;
}

export function Diagnostico({ dados, plano, contas, divida, nomes }: {
  dados: Analise; plano: Plano; contas: Conta[]; divida: number; nomes: Map<string,string>;
}) {
  const [reserva, escolher] = useState("");
  const oculto = useValoresOcultos();
  const saldo = contas.reduce((s,c)=>s+c.saldoCentavos,0);
  const emergencia = contas.find(c=>c.id===reserva);
  const atual = plano.meses[0]!;
  const mes = atual.mes;
  const anteriores = [mover(mes,-2), mover(mes,-1)];
  const custos = anteriores.flatMap(m => dados.mensal[m] ? [dados.mensal[m]!.despesasCentavos] : []);
  const media = custos.reduce((a,b) => a+b,0) / Math.max(1,custos.length);
  const categorias = Object.entries(dados.mensal[mes]?.porCategoriaCentavos ?? {}).sort((a,b) => b[1]-a[1]);
  const diferenca = atual.entradas - atual.despesas;
  const anterior = dados.mensal[anteriores[1]!];
  const fundo = emergencia?.saldoCentavos ?? contas.reduce((s,c)=>s+(c.tipo==="reserva"?c.saldoCentavos:0),0);
  const reg = dados.regularidade;
  const pontos = (fracao:number)=>Math.round(20*Math.max(0,Math.min(1,fracao)));
  const criterios: [string,number|null,string][] = [
    ["Renda livre", atual.entradas>0?pontos(diferenca/atual.entradas):null,"Parcela das entradas que sobra após as despesas previstas."],
    ["Sobra anterior", anterior && anterior.entradasCentavos>0?pontos(1-anterior.despesasCentavos/anterior.entradasCentavos):null,"Fração das entradas que sobrou no mês passado, por vencimento."],
    ["Crédito", atual.entradas>0?pontos(1-divida/atual.entradas):null,"Cada 5% da renda comprometidos com crédito usado reduzem um ponto."],
    ["Reserva", media>0?pontos(fundo/(3*media)):null,"Confira a conta de emergência abaixo. A referência é três meses de despesas."],
    ["Regularização", reg?.vencidas?pontos(1-reg.pendentes/reg.vencidas):null,"Fração quitada dos vencimentos passados neste mês e nos dois anteriores. Inclui quitações tardias."],
  ];
  const avaliados = criterios.filter(([,v])=>v!==null);
  const nota = Math.round(5*avaliados.reduce((s,[,v])=>s+(v??0),0)/Math.max(1,avaliados.length));
  return <>
    {!oculto && <details className={classes.cartao}>
      <summary className="cursor-pointer font-bold">Saúde financeira · {avaliados.length>=3 && atual.entradas>0 ? nota+"/100" : "Histórico insuficiente"}</summary>
      <p className={classes.ajudaDoCampo}>Indicador educativo com pesos iguais. {avaliados.length} de 5 critérios disponíveis. Exige renda e pelo menos três critérios. A reserva considera as contas de reserva ou a seleção abaixo.</p>
      {criterios.map(([nome,v,dica])=><div className="border-t border-borda py-2 text-sm" key={nome}>
        <b>{nome} · {v===null?"Sem base":v+"/20"}</b>{v!==null && <progress aria-label={nome} className="block w-full h-2 my-1" max={20} value={v}/>}<p>{dica}</p>
      </div>)}
    </details>}
    <section className={classes.cartao}>
      <h2 className={classes.tituloDaSecao}>Posição líquida hoje</h2>
      <strong className="text-3xl">{moeda(saldo-divida)}</strong>
      <p className={classes.ajudaDoCampo}>Contas e reservas {moeda(saldo)} menos crédito usado {moeda(divida)}.</p>
    </section>
    <div className="grid grid-cols-2 gap-2">
      {[
        ["Renda comprometida", percentual(atual.despesas,atual.entradas)],
        ["Economia prevista", formatarCentavos(diferenca)],
        ["Faturas nas despesas", percentual(atual.faturas,atual.despesas)],
        ["Cobertura de caixa", media > 0 ? (Math.max(0,plano.livreCentavos)/media).toLocaleString("pt-BR",{maximumFractionDigits:1})+" meses" : "Sem histórico"],
      ].map(([nome,valor]) => <div key={nome} className={classes.cartao + " min-w-0 text-sm"}>
        {nome}<strong className="block text-lg [overflow-wrap:anywhere]"><ValorProtegido>{valor}</ValorProtegido></strong>
      </div>)}
    </div>
    <section className={classes.cartao+" grid gap-2"}>
      <label className="grid gap-2 font-bold">Reserva de emergência
        <select className={classes.selecao} value={reserva} onChange={e=>escolher(e.target.value)}>
          <option value="">Escolha uma conta dedicada</option>
          {contas.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </label>
      {emergencia && <p>{media>0 ? <ValorProtegido>{(Math.max(emergencia.saldoCentavos,0)/media).toFixed(1).replace(".",",")} meses de despesas</ValorProtegido> : "Histórico insuficiente."}</p>}
      <p className={classes.ajudaDoCampo}>Simulação com o saldo integral da conta escolhida. Não movimenta dinheiro.</p>
    </section>
    <details className={classes.textoPequenoSuave}>
      <summary className="cursor-pointer py-2">Como interpretar</summary>
      Economia é a sobra antes das metas. A cobertura estima quanto o valor livre sustentaria pela média de despesas dos dois meses anteriores com registros. Não presume uma reserva de emergência separada.
    </details>
    <section className={classes.cartao}>
      <h2 className={classes.tituloDaSecao}>Despesas por vencimento</h2>
      <Barras valores={[...anteriores,mes].flatMap(m => dados.mensal[m] ? [[nomeMes(m),dados.mensal[m]!.despesasCentavos] as [string,number]] : [])}/>
      {anterior && <p className="mt-3 text-sm">Variação mensal {moeda((dados.mensal[mes]?.despesasCentavos ?? 0)-anterior.despesasCentavos)}</p>}
      <p className={classes.ajudaDoCampo}>Somente registros, sem previsões. Meses sem dados ficam de fora.</p>
    </section>
    <section className={classes.cartao}>
      <h2 className={classes.tituloDaSecao}>Categorias do mês</h2>
      {categorias.length ? <Barras valores={categorias.map(([id,v]) => [nomes.get(id) ?? id,v])}/> : "Sem gastos registrados."}
    </section>
    <section className={classes.cartao}>
      <h2 className={classes.tituloDaSecao}>Evolução do saldo em contas</h2>
      <Barras valores={[...anteriores,mes].flatMap((m,i,periodos) => dados.mensal[m] ?
        [[nomeMes(m),saldo-periodos.slice(i+1).reduce((v,p)=>v+(dados.mensal[p]?.fluxoRealizadoCentavos ?? 0),0)] as [string,number]] : [])}/>
      <p className={classes.ajudaDoCampo}>Estimativa com base no saldo atual e nos fluxos registrados. Não inclui bens ou dívidas externas.</p>
    </section>
  </>;
}
