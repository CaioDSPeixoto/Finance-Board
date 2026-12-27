import { useState } from "react";
import { useUsuarioAtual } from "../api/usuario";
import { useFamiliaAtual } from "../contexto/familia";
import { Link } from "react-router";
import { useValoresOcultos } from "../api/usuario";
import { classes } from "../tema/classes";
import { formatarCentavos } from "../utilidades/dinheiro";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";
import { acompanhar } from "./Orcamentos";
import { mover, nomeMes, type Analise, type Plano } from "./PainelFinanceiro";

export function LeituraDaCaju({dados, plano, hoje, nomes}: {
  dados: Analise; plano: Plano; hoje: string; nomes: Map<string,string>;
}) {
  const privado = useValoresOcultos();
  const {familia} = useFamiliaAtual();
  const uid = useUsuarioAtual().data?.uid;
  const chave = "caju-leitura:"+uid+":"+familia.id;
  const [pausa,pausar] = useState(()=>{
    try { return localStorage.getItem(chave)===hoje; } catch { return false; }
  });
  function mudarPausa(valor:boolean) {
    pausar(valor);
    try {
      if (valor) localStorage.setItem(chave,hoje);
      else localStorage.removeItem(chave);
    } catch { /* A escolha vale só nesta visita. */ }
  }
  if (privado) return null;
  const mes = hoje.slice(0,7);
  const mensagens: { texto:string; destino:string; acao:string }[] = [];
  const limite = acompanhar(dados,hoje,mes).filter(o=>o.risco||o.alerta)
    .sort((a,b)=>(b.previsto-b.valorCentavos)-(a.previsto-a.valorCentavos))[0];
  const risco = plano.meses.find(m=>m.saldo<0);
  if (risco) mensagens.push({
    texto:"Podem faltar "+formatarCentavos(-risco.saldo)+" em "+nomeMes(risco.mes)+". Confira as entradas e os vencimentos.",
    destino:"/planejamento",acao:"Revisar plano",
  });
  if (limite && limite.risco) mensagens.push({
    texto:(nomes.get(limite.categoriaId) ?? "Categoria")+(limite.gasto>limite.valorCentavos?" já passou do limite em "+formatarCentavos(limite.gasto-limite.valorCentavos)+". Excesso projetado de ":" pode ultrapassar o limite em ")+
      formatarCentavos(limite.previsto-limite.valorCentavos)+" no ritmo atual. "+
      (limite.gasto>=limite.valorCentavos?"Revise os próximos gastos.":"Ainda restam "+formatarCentavos(limite.valorCentavos-limite.gasto)+"."),
    destino:"?aba=Orçamentos",acao:"Ajustar orçamento",
  });
  else if (limite) mensagens.push({
    texto:(nomes.get(limite.categoriaId) ?? "Categoria")+" tem "+formatarCentavos(limite.gasto)+" registrados para um limite de "+
      formatarCentavos(limite.valorCentavos)+". "+(limite.risco?"A projeção ultrapassa o teto.":"Já atingiu 80% do teto."),
    destino:"?aba=Orçamentos",acao:"Ver orçamento",
  });
  const anterior = dados.mensal[mover(mes,-1)]?.porCategoriaCentavos;
  const alta = Object.entries(dados.mensal[mes]?.porCategoriaCentavos ?? {}).map(([id,valor])=>({
    id, antes:anterior?.[id] ?? 0, valor,
  })).filter(x=>x.antes>0 && x.valor>x.antes).sort((a,b)=>(b.valor-b.antes)-(a.valor-a.antes))[0];
  if (alta) mensagens.push({
    texto:(nomes.get(alta.id) ?? "Uma categoria")+" já soma "+formatarCentavos(alta.valor-alta.antes)+
      " a mais em vencimentos que o mês anterior ("+Math.round(100*(alta.valor-alta.antes)/alta.antes)+"%).",
    destino:"/lancamentos?mes="+mes,acao:"Ver lançamentos",
  });
  const ultima = plano.parcelas.find(p=>p.numero===p.total && p.aberta===true);
  if (ultima) mensagens.push({
    texto:"A última parcela de "+(ultima.titulo || "uma compra")+" vence em "+nomeMes(ultima.vencimento.slice(0,7))+
      " e vale "+formatarCentavos(ultima.valorCentavos)+".",
    destino:"/cartoes/"+ultima.cartaoId+"?mes="+ultima.fechamento,acao:"Ver fatura",
  });
  const fixo = plano.assinaturas.filter(a=>!a.pausada).reduce((s,a)=>s+a.valorCentavos,0);
  if (fixo) mensagens.push({
    texto:"As assinaturas ativas somam "+formatarCentavos(fixo)+" por mês. Se todas continuarem por um ano, serão "+formatarCentavos(12*fixo)+".",
    destino:"/cartoes",acao:"Revisar cartões",
  });
  if (!mensagens.length) return null;
  if (pausa) return <button className={classes.linkDeAcao} onClick={()=>mudarPausa(false)}>Rever sugestões da Caju</button>;
  return <details className={classes.cartao}>
    <summary className="cursor-pointer font-semibold">{limite ? "Atenção ao orçamento" : "O que a Caju percebeu"} ({mensagens.length})</summary>
    <button className={classes.linkDeAcao+" mt-3"} onClick={()=>mudarPausa(true)}>Silenciar até amanhã</button>
    {mensagens.map(m=><div key={m.acao} className="mt-3 flex items-start gap-2 border-t border-borda pt-3 text-sm">
      <ExpressaoDaCaju pequena tipo="pensando"/>
      <div>{m.texto}<br/><Link className={classes.linkDeAcao} to={m.destino}>{m.acao}</Link></div>
    </div>)}
  </details>;
}
