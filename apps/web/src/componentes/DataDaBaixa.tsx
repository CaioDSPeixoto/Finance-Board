import { useFamiliaAtual } from "../contexto/familia";
import { obterHojeNoFuso } from "../utilidades/datas";
import { classes } from "../tema/classes";

export function DataDaBaixa({entrada,data,mudar}:{entrada:boolean;data:string;mudar:(d:string)=>void}){
  const {familia}=useFamiliaAtual();
  const hoje=obterHojeNoFuso({fuso:familia.fuso});
  return <label className="grid w-full min-w-0 gap-1">{entrada?"Recebido em":"Pago em"}
    <input type="date" required max={hoje} className={classes.campo+" min-w-0"} value={data} onChange={e=>mudar(e.target.value)}/>
    {data && data>hoje && <span role="alert">Para datas futuras, deixe em aberto.</span>}
    {data && familia.inicioAcompanhamento && data<familia.inicioAcompanhamento &&
      <span className={classes.alertaDeAtencao}>Antes do início do acompanhamento. Confira se o saldo de abertura já inclui este valor.</span>}
  </label>;
}
