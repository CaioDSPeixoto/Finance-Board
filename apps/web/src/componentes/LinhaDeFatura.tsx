import { Link } from "react-router";
import type { Fatura } from "../api/financeiro";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarDataCurta } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { SeloDoEmissor } from "./MarcasDeCartao";
import { ValorProtegido } from "./ValorProtegido";

export const ETIQUETA_DA_SITUACAO_DA_FATURA: Record<Fatura["situacao"], string> = {
  aberta: classes.etiquetaNeutra,
  fechada: classes.etiquetaAviso,
  vencida: classes.etiquetaPerigo,
  paga: classes.etiquetaSucesso,
  parcial: classes.etiquetaSucesso,
};

export function LinhaDeFatura({ fatura }: { fatura: Fatura }) {
  const textos = useTextos();
  const valor = fatura.abertoCentavos > 0 ? fatura.abertoCentavos : fatura.totalCentavos;
  return (
    <li className={classes.itemDeLista}>
      <Link to={`/cartoes/${fatura.cartaoId}?mes=${fatura.mes}`} className={`${classes.linhaClicavel} rounded-2xl`}>
        <SeloDoEmissor emissor={fatura.cartaoEmissor} />
        <span className="min-w-0 flex-1">
          <span className="block [overflow-wrap:anywhere] font-medium">{textos.cartoes.faturaDe(fatura.cartaoNome)}</span>
          <span className={`block ${classes.textoPequenoSuave}`}>{textos.cartoes.venceEm(formatarDataCurta({ data: fatura.vencimento }))}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block font-semibold ${classes.numero}`}><ValorProtegido>{formatarCentavos(valor)}</ValorProtegido></span>
          <span className={`mt-1 ${ETIQUETA_DA_SITUACAO_DA_FATURA[fatura.situacao]}`}>{textos.cartoes.situacao[fatura.situacao]}</span>
        </span>
      </Link>
    </li>
  );
}
