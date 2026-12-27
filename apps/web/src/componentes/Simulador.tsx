import { useValoresOcultos } from "../api/usuario";
import { useState } from "react";
import type { Cartao } from "../api/financeiro";
import { classes } from "../tema/classes";
import { CampoDeValor } from "./CampoDeValor";
import { ValorProtegido } from "./ValorProtegido";
import { moeda, mover, nomeMes, percentual, type Plano } from "./PainelFinanceiro";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";

function simular(plano: Plano, valor: number, vezes: number, inicio: number) {
  let restante = valor;
  const meses = plano.meses.map((m,i)=>{
    const n = i-inicio;
    const parcela = n < 0 || n >= vezes ? 0 : Math.floor(valor/vezes) + Number(n < valor % vezes);
    restante -= parcela;
    return { ...m, parcela, depois: m.saldo - (valor-restante) };
  });
  return { meses, restante, negativos: meses.filter(m=>m.depois<0).length,
    menor: Math.min(...meses.map(m=>m.depois)), primeiro: meses.find(m=>m.parcela) };
}

export function Simulador({ plano, hoje, cartoes }: { plano: Plano; hoje: string; cartoes: Cartao[] }) {
  const [valor, alterar] = useState(0);
  const [vezes, dividir] = useState(3);
  const [id, escolher] = useState(cartoes[0]?.id ?? "");
  const [espera, adiar] = useState(1);
  const [opcao, selecionar] = useState(0);
  const privado = useValoresOcultos();
  if (privado) return <p>Mostre os valores para simular uma compra.</p>;
  const cartao = cartoes.find(c=>c.id===id);
  const mes = hoje.slice(0,7);
  function ciclo(atraso: number) {
    if (!cartao) return atraso;
    const [ano,numero] = mover(mes,atraso).split("-").map(Number);
    const dia = Math.min(+hoje.slice(-2),new Date(ano!,numero!,0).getDate());
    return atraso + Number(dia > cartao.diaDeFechamento) + Number(cartao.diaDeVencimento <= cartao.diaDeFechamento);
  }
  const cenarios = [
    { titulo:"À vista hoje", ...simular(plano,valor,1,0) },
    ...(cartao ? [{ titulo:"Cartão hoje", ...simular(plano,valor,vezes,ciclo(0)) }] : []),
    { titulo:"Adiar para " + nomeMes(mover(mes,espera)), ...simular(plano,valor,cartao?vezes:1,ciclo(espera)) },
  ];
  const ativo = cenarios[opcao] ?? cenarios[0]!;
  const parcelas = cartao ? vezes : 1;
  const faltaHoje = valor > (cartao ? cartao.disponivelCentavos : plano.livreCentavos);
  const alternativa = valor>0 && valor>=parcelas ? Array.from({length:12},(_,i)=>i).find(i=>{
    const inicio = ciclo(i);
    if (inicio+parcelas>plano.meses.length || (!i && cartao && valor>cartao.disponivelCentavos)) return false;
    if (!cartao && !i && valor>plano.livreCentavos) return false;
    return simular(plano,valor,parcelas,inicio).negativos===0;
  }) : undefined;
  const risco = ativo.meses.find(m=>m.depois<0);
  return <>
    <section className={classes.cartao + " grid gap-3"}>
      <h2 className="font-bold">Posso fazer essa compra?</h2>
      <label>Preço total com juros<CampoDeValor tamanho="normal" centavos={valor} aoMudar={alterar}/></label>
      <label className="grid gap-1">Cartão para comparar
        <select className={classes.selecao} value={id} onChange={e=>{escolher(e.target.value);selecionar(0)}}>
          <option value="">Somente à vista</option>
          {cartoes.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        {cartao && <label className="grid gap-1">Parcelas
          <select className={classes.selecao} value={vezes} onChange={e=>dividir(+e.target.value)}>
            {Array.from({length:60},(_,i)=><option key={i} value={i+1}>{i+1}x</option>)}
          </select></label>}
        <label className="grid gap-1">Adiar por
          <select className={classes.selecao} value={espera} onChange={e=>adiar(+e.target.value)}>
            {Array.from({length:11},(_,i)=><option key={i} value={i+1}>{i+1} {i?"meses":"mês"}</option>)}
          </select></label>
      </div>
      <p className={classes.ajudaDoCampo}>Mesmo preço nos cenários. Adiamento no mesmo dia do mês, com o cartão escolhido ou à vista. Nenhuma compra será registrada.</p>
    </section>
    {valor > 0 && cartao && vezes > valor ? <p role="alert">Use pelo menos um centavo por parcela.</p> : valor > 0 && <>
      <section className={classes.cartao+" grid gap-2"} aria-live="polite">
        <b>{cartao ? "Com "+cartao.nome : "À vista"} · {parcelas}x de {moeda(Math.ceil(valor/parcelas))}{valor%parcelas!==0?" na primeira parcela (ajuste de centavos nas demais)":""}</b>
        {faltaHoje && <p className={classes.valorDeFalta}>{cartao?"Limite insuficiente para a compra hoje.":"O dinheiro livre hoje não cobre a compra após reservar os compromissos do mês. A projeção mensal inclui receitas ainda não recebidas."}</p>}
        <p>{alternativa===undefined ? "Não encontrei uma data que atenda aos critérios e inclua todos os débitos em 12 meses." :
          "Primeira opção com fechamentos não negativos: "+nomeMes(mover(mes,alternativa))+". Último débito em "+nomeMes(mover(mes,ciclo(alternativa)+parcelas-1))+"."}</p>
        {alternativa!==undefined && alternativa>0 && <button className={classes.botaoSecundario} onClick={()=>{adiar(alternativa);selecionar(cartao?2:1)}}>Comparar esse adiamento</button>}
        <small>Confira o caixa entre vencimentos e o limite na data da compra.</small>
      </section>
      <p className={classes.textoPequenoSuave}>Meses no negativo sem a compra: {plano.meses.filter(m=>m.saldo<0).length}. Selecione um cenário para comparar.</p>
      <div className="grid gap-2">
        {cenarios.map((c,i)=><button key={c.titulo} type="button" aria-pressed={ativo===c} onClick={()=>selecionar(i)}
          className={classes.cartao+" text-left "+(ativo===c?"ring-2 ring-destaque-claro":"")}>
          <strong>{c.titulo}</strong>
          <div className="text-sm">Menor saldo {moeda(c.menor)} · {c.negativos} {c.negativos === 1 ? "mês" : "meses"} no negativo</div>
          {c.primeiro && <div className="text-sm">Primeiro débito em {nomeMes(c.primeiro.mes)} · {moeda(c.primeiro.parcela)}</div>}
          {c.restante>0 && <p className={classes.situacaoAtencao}>{moeda(c.restante)} além dos 12 meses</p>}
        </button>)}
      </div>
      {cartao && <p className={valor>cartao.disponivelCentavos?classes.valorDeFalta:""}>
        Limite hoje {moeda(cartao.disponivelCentavos)} → {moeda(cartao.disponivelCentavos-valor)}. O limite futuro depende das faturas pagas.
      </p>}
      <aside className={classes.cartao+" flex items-center gap-3"}>
        <ExpressaoDaCaju tipo={risco?"preocupada":"pensando"}/>
        <div className="text-sm"><strong>{ativo.titulo}</strong>
          <p>{risco ? <>Saldo negativo em {nomeMes(risco.mes)}. Antes {moeda(risco.saldo)}, depois {moeda(risco.depois)}.</> :
            "Sem saldo negativo no fim dos meses projetados. Confira os vencimentos dentro do mês."}</p>
          {ativo===cenarios[0] && <p>Livre hoje após a compra {moeda(plano.livreCentavos-valor)}.</p>}
          {ativo.primeiro && <p>Renda comprometida no primeiro débito <ValorProtegido>{percentual(ativo.primeiro.despesas,ativo.primeiro.entradas)} → {percentual(ativo.primeiro.despesas+ativo.primeiro.parcela,ativo.primeiro.entradas)}</ValorProtegido></p>}
        </div>
      </aside>
      <section className={classes.cartao}>
        <h2 className={classes.tituloDaSecao}>Saldo mensal antes e depois</h2>
        {ativo.meses.map(m=><div key={m.mes} className="border-t border-borda py-2 text-sm">
          <div className="flex flex-wrap justify-between"><b>{nomeMes(m.mes)}</b>{m.parcela>0 && <span>Débito {moeda(m.parcela)}</span>}</div>
          {moeda(m.saldo)} → <span className={m.depois<0?classes.valorDeFalta:""}>{moeda(m.depois)}</span>
        </div>)}
      </section>
    </>}
  </>;
}
