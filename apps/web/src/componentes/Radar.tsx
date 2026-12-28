import { AssistenteIA } from "./AssistenteIA";
import { useState } from "react";
import { Link } from "react-router";
import { useLancamentos } from "../api/financeiro";
import { useValoresOcultos } from "../api/usuario";
import { classes } from "../tema/classes";

import { Barras, moeda, mover, nomeMes, type Analise, type Plano } from "./PainelFinanceiro";

type Dados = { plano: Plano; dados: Analise; nomes: Map<string,string>; familiaId: string };

export function Radar({plano,dados,nomes,familiaId}: Dados) {
  const privado = useValoresOcultos();
  const [queda, ajustar] = useState(0);
  if (privado) return <p>Mostre os valores para consultar as análises da Caju.</p>;
  const mes = plano.meses[0]!.mes;
  let perda = 0;
  const projecao = plano.meses.map((m,i) => {
    // O mês em curso pode conter renda já recebida.
    if (i > 0) perda += Math.round(m.entradas * queda / 100);
    return {...m, previsto: m.saldo - perda};
  });
  const risco = projecao.find(m=>m.previsto < 0);
  const menor = projecao.reduce((a,b)=>a.previsto <= b.previsto ? a : b);
  const semRenda = projecao.filter(m=>!m.entradas).length;
  const anteriores = [-2,-1].map(i=>dados.mensal[mover(mes,i)]?.porCategoriaCentavos);
  const altas = Object.entries(dados.mensal[mes]?.porCategoriaCentavos ?? {}).flatMap(([id,total])=>{
    const a = anteriores[0]?.[id], b = anteriores[1]?.[id];
    if (!a || !b) return [];
    const media = Math.round((a+b)/2);
    return total-media >= Math.max(2000,media*0.3) && total > Math.max(a,b)
      ? [{id,total,media,excesso:total-media}] : [];
  }).sort((a,b)=>b.excesso-a.excesso);
  return <>
    <Riscos plano={plano}/>
    <section className={classes.cartao}>
      <h2 className={classes.tituloDaSecao}>Fôlego nos próximos 12 meses</h2>
      <label className="block my-3 text-sm">Queda na renda a partir do próximo mês · {queda}%
        <input type="range" className="block w-full h-9" min="0" max="100" step="5"
          value={queda} onChange={e=>ajustar(Number(e.target.value))}/>
      </label>
      <p aria-live="polite">{risco ? <>O saldo fica negativo em {nomeMes(risco.mes)}. O maior déficit é de {moeda(-menor.previsto)} em {nomeMes(menor.mes)}.</>
        : <>Menor saldo previsto de {moeda(menor.previsto)} em {nomeMes(menor.mes)}.</>}</p>
      {!!semRenda && <p className={classes.ajudaDoCampo}>Meses sem entradas previstas: {semRenda}. Revise a renda antes de interpretar o risco.</p>}
      <details className="my-3"><summary className="cursor-pointer py-2">Saldo mês a mês</summary>
        <Barras valores={projecao.map(m=>[nomeMes(m.mes),m.previsto])}/>
      </details>
      <Link className={classes.linkDeAcao} to="/planejamento">Conferir projeção original</Link>
    </section>
    <section className={classes.cartao}>
      <h2 className={classes.tituloDaSecao}>Gastos fora do padrão</h2>
      <p className={classes.ajudaDoCampo}>Vencimentos acima dos dois meses anteriores e pelo menos 30% e R$ 20 acima da média deles.</p>
      {!altas.length && <p>Nenhuma alta detectada nas categorias com dois meses de histórico.</p>}
      {altas.map(a=><div className="mt-3" key={a.id}>
        <strong>{nomes.get(a.id) ?? "Categoria"} · +{moeda(a.excesso)}</strong>
        <Barras valores={[["Média",a.media],["Neste mês",a.total]]}/>
      </div>)}
      <Link className={classes.linkDeAcao} to={"/lancamentos?mes="+mes}>Conferir lançamentos</Link>
    </section>
    <Recorrencias plano={plano} familiaId={familiaId} mes={mes}/>
    <AssistenteIA/>
    <Economia plano={plano} altas={altas} nomes={nomes}/>
  </>;
}

function Recorrencias({plano, familiaId, mes}: {plano:Plano; familiaId:string; mes:string}) {
  const [abrir, mudar] = useState(false);
  return <details className={classes.cartao} onToggle={e=>mudar(e.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold">Assinaturas e recorrências</summary>
    {plano.assinaturas.map(a=><p className="mt-2" key={a.id}>{a.titulo} · {moeda(a.valorCentavos)}
      {a.pausada ? " · pausada" : " · próxima em "+a.proxima.split("-").reverse().join("/")}</p>)}
    {!plano.assinaturas.length && <p>Sem assinaturas cadastradas no cartão.</p>}
    {abrir && <Repeticoes familiaId={familiaId} mes={mes}/>}
    <Link className={classes.linkDeAcao} to="/fixos">Gerenciar contas fixas</Link>
  </details>;
}

function Repeticoes({familiaId,mes}:{familiaId:string; mes:string}) {
  const atual = useLancamentos({familiaId,mes});
  const anterior = useLancamentos({familiaId,mes:mover(mes,-1)});
  const remoto = useLancamentos({familiaId,mes:mover(mes,-2)});
  const falha = [atual,anterior,remoto].find(q=>q.error);
  if (falha) return <button className={classes.botaoSecundario} onClick={()=>void falha.refetch()}>Tentar novamente</button>;
  if (!atual.data || !anterior.data || !remoto.data) return <p role="status">Buscando repetições…</p>;
  const grupos = new Map<string,{titulo:string; valores:number[]}>();
  for (const [i,lista] of [atual.data,anterior.data,remoto.data].entries()) {
    for (const l of lista) {
      if (l.tipo!=="despesa" || l.metaId) continue;
      if (l.fixoId) {
        if (!i) grupos.set(l.fixoId,{titulo:l.titulo || "Conta fixa",valores:[l.valorCentavos]});
        continue;
      }
      if (!l.titulo?.trim()) continue;
      const chave = JSON.stringify([l.categoriaId,l.titulo.trim().toLowerCase().replace(/\s+/g," ")]);
      const grupo = grupos.get(chave) ?? {titulo:l.titulo,valores:[0,0,0]};
      grupo.valores[i] = grupo.valores[i]! + l.valorCentavos;
      grupos.set(chave,grupo);
    }
  }
  const itens = [...grupos].filter(([,g])=>Math.min(...g.valores)>0 && Math.max(...g.valores)<=1.1*Math.min(...g.valores));
  return <div className="my-3 border-t border-borda">
    {itens.map(([id,g])=><p key={id} className="mt-2">{g.titulo} · {moeda(g.valores[0]!)} · {g.valores.length===1?"fixa":"possível recorrência"}</p>)}
    <p className={classes.ajudaDoCampo}>A Caju procura títulos e categorias iguais por três meses com até 10% de variação. Nenhum lançamento é criado.</p>
  </div>;
}

function Economia({plano,altas,nomes}:{plano:Plano; altas:{id:string;excesso:number}[]; nomes:Map<string,string>}) {
  const [taxa,mudar] = useState(10);
  const assinaturas = plano.assinaturas.filter(a=>!a.pausada).sort((a,b)=>b.valorCentavos-a.valorCentavos);
  const mensal = assinaturas.reduce((s,a)=>s+a.valorCentavos,0);
  const alvo = altas[0];
  const base = alvo?.excesso ?? (mensal || plano.meses[0]!.despesas);
  const valor = Math.round(base*taxa/100);
  return <section className={classes.cartao}>
    <h2 className={classes.tituloDaSecao}>Uma ideia para economizar</h2>
    {base>0 ? <>
      <p>{alvo ? (nomes.get(alvo.id)==="Sem categoria" ? "Classifique os gastos sem categoria para entender o aumento" : "Revise o aumento em "+(nomes.get(alvo.id)??"uma categoria")) :
        mensal ? "Revise suas assinaturas, começando por "+assinaturas[0]!.titulo :
        "Confira quais despesas do mês são flexíveis"}. Base de {moeda(base)}.</p>
      <label>Redução simulada · {taxa}%<input className="w-full h-9 block" type="range" min="5" max="100" step="5" value={taxa} onChange={e=>mudar(Number(e.target.value))}/></label>
      <p aria-live="polite">Economia de {moeda(valor)} em um mês. Se repetir por um ano, {moeda(valor*12)}.</p>
      <Link className={classes.linkDeAcao} to={!alvo && mensal?"/cartoes":"?aba=Orçamentos"}>{!alvo && mensal?"Revisar cartões":"Planejar limites"}</Link>
    </> : <p>Registre despesas para simular uma redução.</p>}
  </section>;
}

function Riscos({plano}:{plano:Plano}) {
  const avisos:string[] = [];
  const negativo = plano.meses.find(m=>m.saldo<0);
  if (negativo) avisos.push("Primeiro fechamento negativo em "+nomeMes(negativo.mes)+". Confira a previsão de renda.");
  const concentrado = plano.meses.find(m=>m.entradas>0 && m.faturas>=m.entradas*.4);
  if (concentrado) avisos.push("Faturas consomem pelo menos 40% da renda em "+nomeMes(concentrado.mes)+". Revise novas compras.");
  const grupos = new Map<string,Set<string>>();
  for (const p of plano.parcelas) {
    if (p.aberta!==true) continue;
    const mes = p.vencimento.slice(0,7);
    const ids = grupos.get(mes) ?? new Set<string>();
    ids.add(p.compraId);
    grupos.set(mes,ids);
  }
  const pico = [...grupos].sort((a,b)=>b[1].size-a[1].size)[0];
  if (pico && pico[1].size>=3) avisos.push(pico[1].size+" compras parceladas em aberto coincidem em "+nomeMes(pico[0])+". Confira quando terminam.");
  return <section className={classes.cartao+" grid gap-2 text-sm"}>
    <h2 className={classes.tituloDaSecao}>Sinais de atenção</h2>
    {avisos.map(texto=><p key={texto}>{texto}</p>)}
    {plano.aumentos.map((a,i)=><p key={i}>{a.nome} subiu {moeda(a.aumento)} desde o mês passado.</p>)}
    {!avisos.length && !plano.aumentos.length && <p>Nenhum sinal pelos critérios avaliados nos registros disponíveis.</p>}
    <Link to="/planejamento" className={classes.linkDeAcao}>Conferir projeção no Planejar</Link>
  </section>;
}
