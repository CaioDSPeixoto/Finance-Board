import { useState } from "react";
import { useValoresOcultos } from "../api/usuario";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarCentavosSemSimbolo } from "../utilidades/dinheiro";

export function CampoDeValor({
  aoEditar,
  rotulo,
  centavos,
  aoMudar,
  tamanho,
}: {
  aoEditar?: (preenchido: boolean) => void;
  rotulo?: string;
  centavos: number;
  aoMudar: (centavos: number) => void;
  tamanho: "grande" | "normal";
}) {
  const [rascunho, escrever] = useState<string | null>(null);
  const textos = useTextos();
  const ocultos = useValoresOcultos();
  const classesDoTamanho = tamanho === "grande" ? "w-full bg-transparent text-right text-4xl font-bold text-texto outline-none" : `${classes.campo} text-right`;
  return (
    <input
      inputMode="decimal" autoComplete="off" enterKeyHint="done"
      aria-label={rotulo ?? textos.geral.valorEmReais}
      placeholder="0,00"
      value={rascunho ?? (centavos ? formatarCentavosSemSimbolo(centavos) : "")}
      onFocus={e => {
        escrever(centavos ? String(centavos / 100).replace(".", ",") : "");
        e.currentTarget.select();
      }}
      onBlur={() => escrever(null)}
      onChange={e => {
        const valor = e.target.value.replace(/\s/g, "").replace(/^R\$/i, "").replace(/\.(?=\d{3}(?:\.|,|$))/g, "").replace(".", ",");
        if (!/^\d{0,9}(,\d{0,2})?$/.test(valor)) return;
        const [reais, fracao = ""] = valor.split(",");
        const total = Number(reais) * 100 + Number(fracao.padEnd(2, "0"));
        if (total > 10_000_000_000) return;
        escrever(valor);
        aoMudar(total);
        aoEditar?.(/\d/.test(valor));
      }}
      className={`${classesDoTamanho} ${ocultos ? "campo-protegido" : ""}`}
    />
  );
}
