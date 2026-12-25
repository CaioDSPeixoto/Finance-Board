import { useFrequenciaDaCaju } from "./PreferenciasDaCaju";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";
import type { Cartao } from "../api/financeiro";
import { useTextos } from "../textos";
import { deslocarMes } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { ValorProtegido } from "./ValorProtegido";

export function PreviaDeParcelas({cartao,data,valor,parcelas}: {cartao:Cartao;data:string;valor:number;parcelas:number}) {
  const { gestao: t, caju } = useTextos();
  const modo = useFrequenciaDaCaju();
  if (valor < parcelas || !data) return null;
  const mes = data.slice(0,7);
  const inicio = Number(data.slice(8)) > cartao.diaDeFechamento ? 1 : 0;
  const prazo = cartao.diaDeVencimento > cartao.diaDeFechamento ? 0 : 1;
  const base = Math.floor(valor / parcelas);
  const resto = valor % parcelas;
  return <div className="grid gap-2 text-sm">
    <p>{t.aposCompra} · <ValorProtegido>{formatarCentavos(cartao.disponivelCentavos - valor)}</ValorProtegido></p>
    <details>
      <summary>{t.parcelasInfo} · {parcelas}×</summary>
      {parcelas > 1 && modo === "sempre" && <p className="flex items-center gap-2 py-2"><ExpressaoDaCaju pequena tipo="livro" />{caju.parcelamento}</p>}
      {Array.from({length:parcelas},(_,i) => {
        const vencimento = deslocarMes({mes,deslocamento:inicio + prazo + i});
        const ultimo = new Date(deslocarMes({mes:vencimento,deslocamento:1}) + "-01T00:00:00Z");
        ultimo.setUTCDate(0);
        const dia = Math.min(cartao.diaDeVencimento,ultimo.getUTCDate());
        return <p key={i}>{dia}/{vencimento.slice(5)}/{vencimento.slice(0,4)} · <ValorProtegido>{formatarCentavos(base + (i < resto ? 1 : 0))}</ValorProtegido></p>;
      })}
    </details>
  </div>;
}
