import type { Cartao } from "../api/financeiro";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarCentavos } from "../utilidades/dinheiro";
import { BarraDeProgresso } from "./Visual";
import { ValorProtegido } from "./ValorProtegido";

export const PERCENTUAL_DE_ATENCAO_DO_LIMITE = 0.8;

export function BarraDeLimite({ cartao }: { cartao: Cartao }) {
  const textos = useTextos();
  const estourado = cartao.disponivelCentavos < 0;
  const perto = cartao.usadoCentavos >= cartao.limiteCentavos * PERCENTUAL_DE_ATENCAO_DO_LIMITE;
  const usado = textos.cartoes.usado(formatarCentavos(cartao.usadoCentavos), formatarCentavos(cartao.limiteCentavos));
  return (
    <div className="flex flex-col gap-1.5">
      <BarraDeProgresso parte={cartao.usadoCentavos} total={cartao.limiteCentavos} tom={estourado ? "perigo" : perto ? "aviso" : "destaque"} rotulo={usado} />
      <div className={`flex justify-between gap-2 ${classes.textoPequenoSuave}`}>
        <span className={classes.numero}><ValorProtegido>{usado}</ValorProtegido></span>
        <span className={`${classes.numero} ${estourado ? classes.situacaoVencida : ""}`}><ValorProtegido>{textos.cartoes.disponivel(formatarCentavos(cartao.disponivelCentavos))}</ValorProtegido></span>
      </div>
    </div>
  );
}
