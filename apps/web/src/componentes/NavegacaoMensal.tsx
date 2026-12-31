import { useRef } from "react";
import { Icone } from "./Icone";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { deslocarMes, formatarNomeDoMes } from "../utilidades/datas";

type Props={mes:string; mesAtual:string; setMes:(mes:string)=>void; ultimo?:string; guia?:boolean};
export function NavegacaoMensal({mes,mesAtual,setMes,ultimo,guia}:Props){
  const inicio=useRef<{x:number;y:number} | null>(null);
  function ir(m:string){
    if(m===mes || (ultimo && m>ultimo)) return;
    setMes(m);
    if(!matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate?.(12);
  }
  const textos=useTextos();
  return (
    <div style={{touchAction:"pan-y pinch-zoom"}}
      onTouchStart={e=>{
        const t=e.touches[0];
        inicio.current=t && e.touches.length===1?{x:t.clientX,y:t.clientY}:null;
      }}
      onTouchCancel={()=>{inicio.current=null}}
      onTouchEnd={e=>{
        const a=inicio.current,t=e.changedTouches[0];
        inicio.current=null;
        if(!a || !t || e.touches.length) return;
        const dx=t.clientX-a.x;
        if(Math.abs(dx)<55 || Math.abs(dx)<2*Math.abs(t.clientY-a.y)) return;
        e.preventDefault();
        ir(deslocarMes({mes,deslocamento:dx<0?1:-1}));
      }} data-guia={guia?"mes":undefined} className={`${classes.cartaoFino} flex items-center justify-between gap-2`}>
      <button type="button" onClick={() => ir(deslocarMes({ mes, deslocamento: -1 }))} aria-label={textos.lancamentos.mesAnterior} className={classes.botaoDeIcone}>
        <Icone nome="voltar" />
      </button>
      <span className="flex flex-col items-center" aria-live="polite">
        <span className="font-semibold first-letter:uppercase">{formatarNomeDoMes({ mes })}</span>
        {mes !== mesAtual && (
          <button type="button" onClick={() => ir(mesAtual)} className={classes.linkDeAcao}>
            {textos.lancamentos.voltarParaEsteMes}
          </button>
        )}
      </span>
      <button type="button" disabled={mes===ultimo} className={classes.botaoDeIcone+" disabled:opacity-30"} onClick={() => ir(deslocarMes({ mes, deslocamento: 1 }))} aria-label={textos.lancamentos.proximoMes}>
        <Icone nome="seguir" />
      </button>
    </div>
  );
}
