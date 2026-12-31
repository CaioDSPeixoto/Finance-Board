import type { Registro } from "../repositorios/financeiro.ts";
import { ehPacoteLegado } from "../cifra/criptografia.ts";

// Apenas pistas para revisão. Não cadastrar recorrências nem excluir duplicatas.
export function detectarPadroes(itens: Registro[], mes: string, anterior: string) {
  const historico = new Map<string, Registro[]>();
  const vistos = new Set<string>();
  const sinais: {nome:string; motivo:string; valor:number; categoria?:string}[] = [];
  for (const l of itens) {
    if (l.tipo!=="despesa" || l.excluidoEm || l.metaId || !l.titulo || ehPacoteLegado(l.titulo) ||
        l.parcelaTotal>1 || !(l.valorCentavos>0) || l.vencimento.slice(0,7)>mes) continue;
    const nome=String(l.titulo).trim();
    const chave=nome.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    if (chave.length<3) continue;
    const grupo=historico.get(chave)??[];
    grupo.push(l);
    historico.set(chave,grupo);
  }
  for (const grupo of historico.values()) {
    const antes=grupo.filter(l=>l.vencimento.slice(0,7)<mes);
    const passado=antes.filter(l=>l.vencimento.startsWith(anterior));
    const atuais=grupo.filter(l=>l.vencimento.startsWith(mes));
    const categorias=new Set(antes.map(l=>l.categoriaId));
    const valores=antes.map(l=>Number(l.valorCentavos)).sort((a,b)=>a-b);
    const mediana=valores[Math.floor(valores.length/2)];
    for (const l of atuais) {
      const nome=String(l.titulo), valor=Number(l.valorCentavos);
      const id=JSON.stringify([nome.toLowerCase(),l.competencia??l.vencimento,valor,l.cartaoId??l.contaId]);
      if(vistos.has(id)) sinais.push({nome,valor,motivo:"Possível duplicata"});
      vistos.add(id);
      if(antes.length>=2 && categorias.size===1 && antes[0]!.categoriaId && antes[0]!.categoriaId!==l.categoriaId)
        sinais.push({nome,valor,motivo:"Categoria habitual",categoria:antes[0]!.categoriaId});
      if(antes.length>=2 && mediana && valor>=2*mediana)
        sinais.push({nome,valor,motivo:"Pelo menos o dobro do valor habitual"});
      else if(!l.fixoId && !l.assinaturaId && passado.length===1 && atuais.length===1){
        const ultimo=passado[0]!.valorCentavos;
        if(valor===ultimo) sinais.push({nome,valor:valor*12,motivo:"Possível assinatura · por ano"});
        else if(valor>ultimo) sinais.push({nome,valor:valor-ultimo,motivo:"Possível aumento"});
      }
    }
  }
  return sinais;
}
