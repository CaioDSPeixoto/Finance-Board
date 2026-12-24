import type { ReactNode } from "react";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

export function JanelaDeConfirmacao({
  titulo,
  texto,
  rotuloDeConfirmar,
  aoConfirmar,
  aoCancelar,
  ocupado,
  podeConfirmar,
  perigosa,
  children,
}: {
  titulo: string;
  texto: string;
  rotuloDeConfirmar: string;
  aoConfirmar: () => void;
  aoCancelar: () => void;
  ocupado: boolean;
  podeConfirmar: boolean;
  perigosa: boolean;
  children?: ReactNode;
}) {
  const textos = useTextos();
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-sobreposicao sm:items-center" onClick={aoCancelar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(evento) => evento.stopPropagation()}
        className="flex w-full max-w-md flex-col gap-4 rounded-t-3xl bg-fundo p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:rounded-3xl"
      >
        <h2 className="text-lg font-bold">{titulo}</h2>
        <p className={classes.textoSuave}>{texto}</p>
        {children}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={ocupado || !podeConfirmar}
            onClick={aoConfirmar}
            className={`${perigosa ? classes.botaoPerigo : classes.botaoPrimario} flex-1`}
          >
            {ocupado ? textos.geral.aguarde : rotuloDeConfirmar}
          </button>
          <button type="button" onClick={aoCancelar} className={`${classes.botaoSecundario} flex-1`}>
            {textos.geral.cancelar}
          </button>
        </div>
      </div>
    </div>
  );
}
