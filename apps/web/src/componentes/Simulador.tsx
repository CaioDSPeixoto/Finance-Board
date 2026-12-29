import { useState } from "react";
import { useValoresOcultos } from "../api/usuario";
import type { Cartao } from "../api/financeiro";
import { classes } from "../tema/classes";
import { compararCompra } from "../utilidades/simularCompra";
import { CampoDeValor } from "./CampoDeValor";
import { moeda, nomeMes, type Plano } from "./PainelFinanceiro";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";

type Props = {plano:Plano; hoje:string; cartoes:Cartao[]};

export function Simulador({plano,hoje,cartoes}:Props) {
  const [vista, definir] = useState(0);
  const [preco, alterar] = useState(0);
  const [diferente, comparar] = useState(false);
  const [vezes, dividir] = useState(3);
  const credito = diferente && cartoes.length ? preco : vista;
  const invalido = cartoes.length>0 && credito<vezes;
  if (useValoresOcultos()) return <p>Mostre os valores para simular uma compra.</p>;
  return <>
    <section className={classes.cartao+" grid gap-3"}>
      <label className={classes.rotuloDeCampo}>Preço à vista
        <CampoDeValor rotulo="Preço à vista" tamanho="normal" centavos={vista} aoMudar={definir}/>
      </label>
      {!!cartoes.length && <>
        <label className={classes.rotuloDeCampo}>Parcelas no cartão
          <select className={classes.selecao} value={vezes} onChange={e=>dividir(Number(e.target.value))}>
            {Array.from({length:60},(_,i)=><option key={i} value={i+1}>{i+1}x</option>)}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={diferente} onChange={e=>comparar(e.target.checked)}/>O preço no cartão é diferente</label>
        {diferente && <label className={classes.rotuloDeCampo}>Total no cartão com juros
          <CampoDeValor rotulo="Total no cartão com juros" tamanho="normal" centavos={preco} aoMudar={alterar}/>
        </label>}
      </>}
      <p className={classes.ajudaDoCampo}>A simulação não registra a compra. {cartoes.length?"Comparamos seus cartões ativos e o dinheiro livre.":"Sem cartão ativo, vamos comparar pagar agora e esperar."}</p>
    </section>
    {vista>0 && (invalido ? <p role="alert">Informe o total no cartão com pelo menos um centavo por parcela.</p> :
      <Resultado plano={plano} cartoes={cartoes} hoje={hoje} vista={vista} credito={credito} vezes={vezes}/>)}
  </>;
}

function Resultado({plano,cartoes,hoje,vista,credito,vezes}:Props & {vista:number;credito:number;vezes:number}) {
  const {opcoes,melhor,adiar,dupla}=compararCompra(plano,cartoes,hoje,vista,credito,vezes);
  const sugestao = !melhor ? "Melhor esperar" : melhor.dinheiro ? "Pague à vista" :
    melhor.partes.length===1 ? "Use "+melhor.nome : "Divida em dois cartões";
  return <>
    <section aria-live="polite" className={classes.cartaoDestaque+" grid gap-3"}>
      <div className="flex items-center gap-3">
        <ExpressaoDaCaju tipo={melhor?"pensando":"preocupada"}/>
        <h2 className="min-w-0 break-words text-xl font-bold">{sugestao}</h2>
      </div>
      {!melhor ? <>
        <p>Nenhuma opção analisada atende aos critérios agora.</p>
        <p>{adiar>0 ? "Pelo saldo no fim do mês, reavalie o pagamento à vista em "+nomeMes(plano.meses[adiar]!.mes)+"." : "Revise os compromissos e as entradas antes de assumir essa compra."}</p>
      </> : <>
        {melhor.dinheiro ? <p>Depois da compra, ficam {moeda(plano.livreCentavos-vista)} livres neste mês.</p> :
          <p>{melhor.partes.length===2?"Nenhum cartão sozinho passou nos critérios. Confirme se a loja aceita a divisão.":"O cartão distribui a cobrança sem deixar saldo mensal negativo na projeção."}</p>}
        {melhor.partes.map(p=><p key={p.cartao.id}><strong>{p.cartao.nome} · {moeda(p.valor)}</strong><br/>{vezes}x a partir de {nomeMes(plano.meses[p.inicio]!.mes)}. Limite restante {moeda(p.cartao.disponivelCentavos-p.valor)}.</p>)}
        {cartoes.length>0 && credito!==vista && <p>No cartão você paga {moeda(Math.abs(credito-vista))} {credito>vista?"a mais":"a menos"} que à vista.</p>}
      </>}
      <details className="text-sm">
        <summary className="cursor-pointer py-2 font-semibold">Como a Caju comparou?</summary>
        Consideramos o dinheiro livre, o limite disponível, os tetos cadastrados e os saldos no fim de 12 meses. Entre as opções que cabem, priorizamos o menor preço, depois menos cartões e a maior folga mínima. A divisão considera as datas das faturas e o arredondamento de cada parcela. Usamos o mesmo número de parcelas nos dois. O saldo previsto inclui receitas em aberto, até as atrasadas. Confira o caixa no dia dos vencimentos e os juros da loja.
      </details>
    </section>
    <section className="grid min-w-0 gap-2">
      <h2 className={classes.tituloDaSecao}>Comparar opções</h2>
      {opcoes.map(o=><details key={JSON.stringify([o.nome,...o.partes.map(p=>p.cartao.id)])} className={classes.cartao}>
        <summary className="cursor-pointer break-words">
          <strong>{o.nome} · {moeda(o.total)}</strong>
          <span className={"block pt-1 text-sm "+(o.motivo?classes.situacaoAtencao:"")}>{o.motivo ?? (o===melhor?"Sugestão da Caju":"Cabe na projeção")}</span>
        </summary>
        {o.motivos.slice(1).map(m=><p key={m}>{m}</p>)}
        {o.partes.map(p=><p key={p.cartao.id} className="mt-2 text-sm">{p.cartao.nome} · {moeda(p.valor)} em {vezes}x · primeira parcela de {moeda(Math.ceil(p.valor/vezes))} em {nomeMes(plano.meses[p.inicio]!.mes)}</p>)}
        {o.meses.map(m=><div key={m.mes} className="mt-2 border-t border-borda pt-2 text-sm">
          <p>{nomeMes(m.mes)}{m.debito>0 && <> · Débito {moeda(m.debito)}</>}</p>
          <p>Sem a compra {moeda(m.antes)} · <b className={m.depois<0?classes.valorDeFalta:""}>Com a compra {moeda(m.depois)}</b></p>
        </div>)}
      </details>)}
      {cartoes.length>1 && !dupla && <p className={classes.ajudaDoCampo}>Não encontramos dois cartões com espaço para essa divisão nos limites e tetos informados.</p>}
    </section>
  </>;
}
