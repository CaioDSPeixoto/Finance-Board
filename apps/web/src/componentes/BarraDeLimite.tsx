import type { Cartao } from "../api/financeiro";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarCentavos } from "../utilidades/dinheiro";

export function BarraDeLimite({ cartao }: { cartao: Cartao }) {
  const textos = useTextos();
  const percentual = cartao.limiteCentavos > 0 ? Math.min(100, Math.max(0, (cartao.usadoCentavos / cartao.limiteCentavos) * 100)) : 0;
  const estourado = cartao.disponivelCentavos < 0;
  return (
    <div className="flex flex-col gap-1">
      <div className="h-2 overflow-hidden rounded-full bg-superficie-alta">
        <div className={`h-full rounded-full ${estourado ? "bg-perigo-forte" : "bg-destaque"}`} style={{ width: `${percentual}%` }} />
      </div>
      <div className={`flex justify-between ${classes.textoPequenoSuave}`}>
        <span>{textos.cartoes.usado(formatarCentavos(cartao.usadoCentavos), formatarCentavos(cartao.limiteCentavos))}</span>
        <span className={estourado ? classes.situacaoVencida : ""}>{textos.cartoes.disponivel(formatarCentavos(cartao.disponivelCentavos))}</span>
      </div>
    </div>
  );
}
