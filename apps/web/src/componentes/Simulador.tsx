import { Fala } from "../componentes/Radical";
import { useState } from "react";
import { useValoresOcultos } from "../api/usuario";
import type { Cartao } from "../api/financeiro";
import { classes } from "../tema/classes";
import { compararCompra, fluxo, type Cenario } from "../utilidades/simularCompra";
import { CampoDeValor } from "./CampoDeValor";
import { moeda, nomeMes, type Plano } from "./PainelFinanceiro";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";

type Props = {plano:Plano; hoje:string; cartoes:Cartao[]};

export function Simulador({plano,hoje,cartoes}:Props) {
  const [data,agendar]=useState(hoje);
  const [cenario,mudar]=useState<Cenario>("realista");
  const [desconto,descontar]=useState("");
  const [original, definir] = useState(0);
  const [preco, alterar] = useState(0);
  const [diferente, comparar] = useState(false);
  const [vezes, dividir] = useState(3);
  const percentual=Number(desconto.replace(",","."));
  const vista=Math.round(original*(1-percentual/100));
  const valido=data>=hoje && plano.meses.some(m=>m.mes===data.slice(0,7)) && percentual>=0 && percentual<100;
  const credito = diferente && cartoes.length ? preco : original;
  const invalido = cartoes.length>0 && credito<vezes;
  if (useValoresOcultos()) return <p>Mostre os valores para simular uma compra.</p>;
  return <>
    <section className={classes.cartao+" grid gap-3"}>
      <label className={classes.rotuloDeCampo}>Preço antes do desconto
        <CampoDeValor rotulo="Preço antes do desconto" tamanho="normal" centavos={original} aoMudar={definir}/>
      </label>
      <label>Desconto à vista (%)<input className={classes.campo} inputMode="decimal" placeholder="0" value={desconto} onChange={e=>descontar(e.target.value)}/></label>
      {valido && vista<original && <p>À vista {moeda(vista)} · economia de {moeda(original-vista)}</p>}
      <label>Data da compra<input type="date" className={classes.campo+" min-w-0"} min={hoje} value={data} onChange={e=>agendar(e.target.value)}/></label>
      <label>Cenário<select className={classes.selecao} value={cenario} onChange={e=>mudar(e.target.value as Cenario)}>
        <option value="realista">Realista · entradas 7 dias depois</option>
        <option value="conservador">Conservador · só saldo atual</option>
        <option value="otimista">Otimista · entradas no prazo</option>
      </select></label>
      {!valido && <p role="alert">Use uma data de hoje até {nomeMes(plano.meses[plano.meses.length-1]!.mes)} e desconto de 0 a menos de 100%.</p>}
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
    {valido && vista>0 && (invalido ? <p role="alert">Informe o total no cartão com pelo menos um centavo por parcela.</p> :
      <Resultado data={data} cenario={cenario} dividir={dividir} plano={plano} cartoes={cartoes} hoje={hoje} vista={vista} credito={credito} vezes={vezes}/>)}
  </>;
}

function Resultado({data,cenario,dividir,plano,cartoes,hoje,vista,credito,vezes}:Props & {data:string;cenario:Cenario;dividir:(n:number)=>void;vista:number;credito:number;vezes:number}) {
  const [expandido,expandir]=useState(false);
  const caixa=fluxo(plano,hoje,cenario);
  const simular=(n:number)=>compararCompra(plano,cartoes,hoje,vista,credito,n,data,caixa);
  const resultado=simular(vezes);
  const {opcoes,melhor,adiar,dupla}=resultado;
  const prazos=[...new Set([1,2,3,6,9,12,vezes])].filter(n=>n<=credito).sort((a,b)=>a-b);
  const sugestao = !melhor ? "Melhor esperar" : melhor.dinheiro ? "Pague à vista" :
    melhor.partes.length===1 ? "Use "+melhor.nome : "Divida em dois cartões";
  return <>
    <section aria-live="polite" className={classes.cartaoDestaque+" grid gap-3"}>
      <div className="flex items-center gap-3">
        <ExpressaoDaCaju tipo={melhor?"pensando":"preocupada"}/>
        <h2 className="min-w-0 break-words text-xl font-bold"><Fala tom="aviso"/>{sugestao}</h2>
      </div>
      <p>Saldo estimado em {data.split("-").reverse().join("/")} antes da compra · {moeda(caixa.em(data))}</p>
      {!melhor ? <>
        <p>Nenhuma opção analisada atende aos critérios agora.</p>
        <p>{adiar>0 ? "Reavalie o pagamento à vista no início de "+nomeMes(plano.meses[adiar]!.mes)+"." : "Revise os compromissos e as entradas antes de assumir essa compra."}</p>
      </> : <>
        {melhor.dinheiro ? <p>Depois da compra, ficam {moeda(caixa.em(data)-vista)} na data escolhida.</p> :
          <p>{melhor.partes.length===2?"Nenhum cartão sozinho passou nos critérios. Confirme se a loja aceita a divisão.":"O cartão distribui a cobrança sem deixar saldo mensal negativo na projeção."}</p>}
        {melhor.partes.map(p=><p key={p.cartao.id}><strong>{p.cartao.nome} · {moeda(p.valor)}</strong><br/>{vezes}x a partir de {plano.meses[p.inicio]?nomeMes(plano.meses[p.inicio]!.mes):"prazo fora da projeção"}. Limite restante {moeda(p.cartao.disponivelCentavos-p.valor)}.</p>)}
        {cartoes.length>0 && credito!==vista && <p>No cartão você paga {moeda(Math.abs(credito-vista))} {credito>vista?"a mais":"a menos"} que à vista.</p>}
      </>}
      <details className="text-sm">
        <summary className="cursor-pointer py-2 font-semibold">Como a Caju comparou?</summary>
        Consideramos o dinheiro livre, o limite disponível, os tetos cadastrados e os saldos no fim de 12 meses. Entre as opções que cabem, priorizamos o menor preço, depois menos cartões e a maior folga mínima. A divisão considera as datas das faturas e o arredondamento de cada parcela. Usamos o mesmo número de parcelas nos dois. O saldo previsto exclui receitas atrasadas. Consideramos o saldo ao fim de cada dia. Confira a ordem das cobranças e os juros da loja.
      </details>
    </section>
    <section className="grid min-w-0 gap-2">
      {!!cartoes.length && <details className={classes.cartao} onToggle={e=>expandir(e.currentTarget.open)}>
        <summary className="cursor-pointer font-semibold">Comparar parcelas</summary>
        <p className="text-sm">Mesmo total no crédito. Valores médios por parcela, com ajuste de centavos.</p>
        {expandido && prazos.map(n=>{
          const opcao=(n===vezes?resultado:simular(n)).opcoes.find(o=>o.partes.length && !o.motivo);
          return <button key={n} type="button" aria-pressed={vezes===n} className="block w-full py-3 text-left text-sm" onClick={()=>dividir(n)}>
            <b>{n}x de {moeda(Math.round(credito/n))}</b> · {opcao?.nome??"Fora da projeção ou do limite"}{n===vezes?" ✓":""}
          </button>;
        })}
      </details>}
      <h2 className={classes.tituloDaSecao}>Comparar opções</h2>
      {opcoes.map(o=><details key={JSON.stringify([o.nome,...o.partes.map(p=>p.cartao.id)])} className={classes.cartao}>
        <summary className="cursor-pointer break-words">
          <strong>{o.nome} · {moeda(o.total)}</strong>
          <span className={"block pt-1 text-sm "+(o.motivo?classes.situacaoAtencao:"")}>{o.motivo ?? (o===melhor?"Sugestão da Caju":"Cabe na projeção")}</span>
        </summary>
        {o.motivos.slice(1).map(m=><p key={m}>{m}</p>)}
        {o.partes.map(p=><p key={p.cartao.id} className="mt-2 text-sm">{p.cartao.nome} · {moeda(p.valor)} em {vezes}x · primeira parcela de {moeda(Math.ceil(p.valor/vezes))} em {plano.meses[p.inicio]?nomeMes(plano.meses[p.inicio]!.mes):"prazo fora da projeção"}</p>)}
        {o.meses.map(m=><div key={m.mes} className="mt-2 border-t border-borda pt-2 text-sm">
          <p>{nomeMes(m.mes)}{m.debito>0 && <> · Débito {moeda(m.debito)}</>}</p>
          <p>Sem a compra {moeda(m.antes)} · <b className={m.depois<0?classes.valorDeFalta:""}>Com a compra {moeda(m.depois)}</b></p>
        </div>)}
      </details>)}
      {cartoes.length>1 && !dupla && <p className={classes.ajudaDoCampo}>Não encontramos dois cartões com espaço para essa divisão nos limites e tetos informados.</p>}
    </section>
  </>;
}
