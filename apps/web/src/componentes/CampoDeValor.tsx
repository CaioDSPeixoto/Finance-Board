import { converterDigitosEmCentavos, formatarCentavosSemSimbolo } from "../utilidades/dinheiro";

export function CampoDeValor({
  centavos,
  aoMudar,
  tamanho,
}: {
  centavos: number;
  aoMudar: (centavos: number) => void;
  tamanho: "grande" | "normal";
}) {
  const classes =
    tamanho === "grande"
      ? "w-full bg-transparent text-right text-4xl font-bold outline-none"
      : "w-full rounded-lg bg-slate-800 p-3 text-right text-base outline-none focus:ring-2 focus:ring-sky-400";

  return (
    <input
      inputMode="numeric"
      aria-label="Valor em reais"
      value={formatarCentavosSemSimbolo(centavos)}
      onChange={(evento) => aoMudar(converterDigitosEmCentavos(evento.target.value))}
      className={classes}
    />
  );
}
