import type { Aviso } from "../contexto/familia";
export function celebrarAporte(falta:number,valor:number,anterior:number):Aviso{
  if(valor>=falta) return {reacao:"brilho",texto:"Meta alcançada! Você completou o valor planejado.",comValor:true};
  return {reacao:"muda",texto:anterior>0?"Mais um aporte neste mês. Você está mantendo o hábito!":"Primeiro aporte do mês nesta meta!",comValor:true};
}
