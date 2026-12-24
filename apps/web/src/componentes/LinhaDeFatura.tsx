import { Link } from "react-router";
import type { Fatura } from "../api/financeiro";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarDataCurta } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { Icone } from "./Icone";

const CLASSES_DA_SITUACAO: Record<Fatura["situacao"], string> = {
  aberta: classes.situacaoNeutra,
  fechada: classes.situacaoAtencao,
  vencida: classes.situacaoVencida,
  paga: classes.situacaoQuitada,
  parcial: classes.situacaoQuitada,
};

export function LinhaDeFatura({ fatura }: { fatura: Fatura }) {
  const textos = useTextos();
  const valor = fatura.abertoCentavos > 0 ? fatura.abertoCentavos : fatura.totalCentavos;
  return (
    <li className={classes.itemDeLista}>
      <Link to={`/cartoes/${fatura.cartaoId}?mes=${fatura.mes}`} className="flex items-center justify-between gap-3 p-4">
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-superficie-alta text-destaque-claro">
            <Icone nome="cartoes" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium">{textos.cartoes.faturaDe(fatura.cartaoNome)}</span>
            <span className={`block ${classes.textoPequenoSuave}`}>
              {textos.cartoes.venceEm(formatarDataCurta({ data: fatura.vencimento }))}
              {textos.formato.separador}
              <span className={CLASSES_DA_SITUACAO[fatura.situacao]}>{textos.cartoes.situacao[fatura.situacao]}</span>
            </span>
          </span>
        </span>
        <span className="shrink-0 font-semibold">{formatarCentavos(valor)}</span>
      </Link>
    </li>
  );
}
