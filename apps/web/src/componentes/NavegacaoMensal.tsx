import { Icone } from "./Icone";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { deslocarMes, formatarNomeDoMes } from "../utilidades/datas";

type Props={mes:string; mesAtual:string; setMes:(mes:string)=>void; ultimo?:string; guia?:boolean};
export function NavegacaoMensal({mes,mesAtual,setMes,ultimo,guia}:Props){
  const textos=useTextos();
  return (
    <div data-guia={guia?"mes":undefined} className={`${classes.cartaoFino} flex items-center justify-between gap-2`}>
      <button type="button" onClick={() => setMes(deslocarMes({ mes, deslocamento: -1 }))} aria-label={textos.lancamentos.mesAnterior} className={classes.botaoDeIcone}>
        <Icone nome="voltar" />
      </button>
      <span className="flex flex-col items-center" aria-live="polite">
        <span className="font-semibold first-letter:uppercase">{formatarNomeDoMes({ mes })}</span>
        {mes !== mesAtual && (
          <button type="button" onClick={() => setMes(mesAtual)} className={classes.linkDeAcao}>
            {textos.lancamentos.voltarParaEsteMes}
          </button>
        )}
      </span>
      <button type="button" disabled={mes===ultimo} className={classes.botaoDeIcone+" disabled:opacity-30"} onClick={() => setMes(deslocarMes({ mes, deslocamento: 1 }))} aria-label={textos.lancamentos.proximoMes}>
        <Icone nome="seguir" />
      </button>
    </div>
  );
}
