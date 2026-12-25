import { useValoresOcultos } from "../api/usuario";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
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
  const textos = useTextos();
  const ocultos = useValoresOcultos();
  const classesDoTamanho = tamanho === "grande" ? "w-full bg-transparent text-right text-4xl font-bold text-texto outline-none" : `${classes.campo} text-right`;
  return (
    <input
      inputMode="numeric"
      aria-label={textos.geral.valorEmReais}
      value={formatarCentavosSemSimbolo(centavos)}
      onChange={(evento) => aoMudar(converterDigitosEmCentavos(evento.target.value))}
      className={`${classesDoTamanho} ${ocultos ? "campo-protegido" : ""}`}
    />
  );
}
