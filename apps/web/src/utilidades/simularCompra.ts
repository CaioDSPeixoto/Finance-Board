import type { Cartao } from "../api/financeiro";
import type { components } from "../api/tipos-gerados";

type Plano = components["schemas"]["Plano"];
type Parte = { cartao: Cartao; valor: number; inicio: number };
type Opcao = { nome: string; partes: Parte[]; dinheiro: number; inicio: number };

function parcela(valor: number, vezes: number, indice: number) {
  if (indice < 0 || indice >= vezes) return 0;
  return Math.floor(valor / vezes) + Number(indice < valor % vezes);
}

export function compararCompra(plano: Plano, cartoes: Cartao[], hoje: string,
  dinheiro: number, credito: number, vezes: number) {
  const geral = plano.tetos.find(t => !t.cartaoId && t.valorCentavos > 0);
  function cabe(teto: Plano["tetos"][number] | undefined, mes: number, debito: number) {
    if (!teto || !debito) return true;
    return (teto.usoPorMes?.[mes] ?? (mes === 0 ? teto.usado : 0)) + debito <= teto.valorCentavos;
  }

  function avaliar(op: Opcao) {
    const motivos: string[] = [];
    let acumulado = 0;
    const meses = plano.meses.map((m,i) => {
      const fatura = op.partes.reduce((s,p) => s + parcela(p.valor,vezes,i-p.inicio),0);
      if (!cabe(geral,i,fatura)) motivos.push("Ultrapassa o teto geral dos cartões.");
      const debito = fatura + (i === op.inicio ? op.dinheiro : 0);
      acumulado += debito;
      return {mes:m.mes, antes:m.saldo, depois:m.saldo-acumulado, debito};
    });
    const total = op.dinheiro || credito;
    if (acumulado < total) motivos.push("Há parcelas além dos 12 meses previstos.");
    if (meses[0]!.debito > Math.max(0,plano.livreCentavos)) motivos.push("Falta dinheiro livre neste mês.");
    if (meses.some(m=>m.depois < 0)) motivos.push("Há mês com saldo negativo.");
    const menor = Math.min(...meses.map(m=>m.depois));
    return {...op, meses, total, menor, motivo: motivos[0], motivos:[...new Set(motivos)]};
  }

  const vista = avaliar({nome:"À vista hoje",partes:[],dinheiro,inicio:0});
  const limites = cartoes.map(cartao=>{
    const inicio = Number(Number(hoje.slice(-2))>cartao.diaDeFechamento)
      + Number(cartao.diaDeVencimento<=cartao.diaDeFechamento);
    const teto = plano.tetos.find(t=>t.cartaoId===cartao.id && t.valorCentavos>0);
    let maximo = Math.max(0,cartao.disponivelCentavos);
    // Cada mês comporta a parcela inteira e, nos primeiros meses, o centavo de arredondamento.
    if (teto) for(let i=0;i<vezes;i++) {
      const usado = teto.usoPorMes?.[inicio+i] ?? (inicio+i===0?teto.usado:0);
      maximo = Math.min(maximo,Math.max(0,teto.valorCentavos-usado)*vezes+i);
    }
    return {cartao,inicio,maximo};
  });
  const opcoes = [vista];
  for(const a of limites) {
    const unico = avaliar({nome:a.cartao.nome,partes:[{...a,valor:credito}],dinheiro:0,inicio:0});
    if (a.maximo < credito) {
      unico.motivo = a.cartao.disponivelCentavos < credito ? "Limite disponível insuficiente." : "Ultrapassa o teto mensal do cartão.";
      unico.motivos.unshift(unico.motivo);
    }
    opcoes.push(unico);
  }
  const ordenar = (a:typeof vista,b:typeof vista) =>
    Number(!!a.motivo)-Number(!!b.motivo) || a.total-b.total ||
    a.partes.length-b.partes.length || b.menor-a.menor;
  let dupla: ReturnType<typeof avaliar> | undefined;
  for(const [i,a] of limites.entries()) {
    for(const b of limites.slice(i+1)) {
      // Cada parcela de cada cartão precisa ter ao menos um centavo.
      const minimo = Math.max(vezes,credito-b.maximo);
      const maximo = Math.min(a.maximo,credito-vezes);
      if(minimo>maximo) continue;
      const meio = Math.max(minimo,Math.min(maximo,Math.ceil(credito/2)));
      const candidatos = new Set([meio,minimo,maximo]);
      // Transferir uma unidade de cada parcela para o cartão que vence depois
      // nunca piora o caixa acumulado. No trecho em que ambos cobram, o
      // total mensal não muda. Fora dele, o teto geral limita cada lado.
      if (Math.max(a.inicio,b.inicio)+vezes <= plano.meses.length) {
        let inferior = minimo, superior = maximo;
        if (geral) for (let i=0;i<vezes;i++) {
          const capacidade = (mes:number) => Math.max(0,geral.valorCentavos -
            (geral.usoPorMes?.[mes] ?? (mes===0 ? geral.usado : 0))) * vezes + i;
          if (a.inicio+i < b.inicio || a.inicio+i >= b.inicio+vezes)
            superior = Math.min(superior,capacidade(a.inicio+i));
          if (b.inicio+i < a.inicio || b.inicio+i >= a.inicio+vezes)
            inferior = Math.max(inferior,credito-capacidade(b.inicio+i));
        }
        // Um candidato por resto cobre todos os arredondamentos em centavos.
        for (let r=0;r<vezes && inferior+r<=superior;r++)
          candidatos.add(a.inicio<=b.inicio ? inferior+r : superior-r);
      }
      for(const valor of candidatos) {
        const partes=[{...a,valor},{...b,valor:credito-valor}];
        const candidata=avaliar({nome:a.cartao.nome+" + "+b.cartao.nome,partes,dinheiro:0,inicio:0});
        if(!dupla || ordenar(candidata,dupla)<0) dupla=candidata;
      }
    }
  }
  if(dupla) opcoes.push(dupla);
  const melhor = opcoes.filter(o=>!o.motivo).sort(ordenar)[0];
  const adiar = plano.meses.findIndex((_,i)=>i>0 &&
    !avaliar({nome:"Adiar",partes:[],dinheiro,inicio:i}).motivo);
  return {opcoes,melhor,adiar,dupla};
}
