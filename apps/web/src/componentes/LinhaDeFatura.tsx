import { Link } from "react-router";
import type { Fatura } from "../api/financeiro";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarDataCurta } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { IconeEmCirculo, type TomVisual } from "./Visual";

export const VISUAL_DA_SITUACAO_DA_FATURA: Record<Fatura["situacao"], { etiqueta: string; tom: TomVisual }> = {
  aberta: { etiqueta: classes.etiquetaNeutra, tom: "destaque" },
  fechada: { etiqueta: classes.etiquetaAviso, tom: "aviso" },
  vencida: { etiqueta: classes.etiquetaPerigo, tom: "perigo" },
  paga: { etiqueta: classes.etiquetaSucesso, tom: "sucesso" },
  parcial: { etiqueta: classes.etiquetaSucesso, tom: "sucesso" },
};

export function LinhaDeFatura({ fatura }: { fatura: Fatura }) {
  const textos = useTextos();
  const valor = fatura.abertoCentavos > 0 ? fatura.abertoCentavos : fatura.totalCentavos;
  const visual = VISUAL_DA_SITUACAO_DA_FATURA[fatura.situacao];
  return (
    <li className={classes.itemDeLista}>
      <Link to={`/cartoes/${fatura.cartaoId}?mes=${fatura.mes}`} className={`${classes.linhaClicavel} rounded-2xl`}>
        <IconeEmCirculo icone="cartoes" tom={visual.tom} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{textos.cartoes.faturaDe(fatura.cartaoNome)}</span>
          <span className={`block ${classes.textoPequenoSuave}`}>{textos.cartoes.venceEm(formatarDataCurta({ data: fatura.vencimento }))}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block font-semibold ${classes.numero}`}>{formatarCentavos(valor)}</span>
          <span className={`mt-1 ${visual.etiqueta}`}>{textos.cartoes.situacao[fatura.situacao]}</span>
        </span>
      </Link>
    </li>
  );
}
