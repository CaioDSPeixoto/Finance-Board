import { deslocarMes } from "./datas";
type Ciclo={diaDeFechamento:number;diaDeVencimento:number};
export function mesDoFechamento(vencimento:string,c:Ciclo){
  return deslocarMes({mes:vencimento,deslocamento:c.diaDeVencimento<=c.diaDeFechamento?-1:0});
}
export function datasDaFatura(mes:string,c:Ciclo){
  function data(m:string,dia:number){
    const ultimo=new Date(Number(m.slice(0,4)),Number(m.slice(5)),0).getDate();
    return m+"-"+String(Math.min(ultimo,dia)).padStart(2,"0");
  }
  const destino=deslocarMes({mes,deslocamento:Number(c.diaDeVencimento<=c.diaDeFechamento)});
  const vencimento=data(destino,c.diaDeVencimento);
  const fechamento=data(mes,c.diaDeFechamento);
  const br=(iso:string)=>iso.split("-").reverse().join("/");
  return {vencimento,fechamento,rotulo:"Vence "+br(vencimento)+" · fechamento "+br(fechamento)};
}
