import { useEffect, useId, useRef, type MouseEvent, type ReactNode, type SyntheticEvent } from "react";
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
  erro,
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
  erro: string | null;
  children?: ReactNode;
}) {
  const textos = useTextos();
  const janela = useRef<HTMLDialogElement>(null);
  const idDoTitulo = useId();

  useEffect(() => {
    const elemento = janela.current;
    elemento?.showModal();
    const rolagemAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = rolagemAnterior;
      elemento?.close();
    };
  }, []);

  function cancelarSeLivre() {
    if (!ocupado) aoCancelar();
  }

  function aoApertarEsc(evento: SyntheticEvent) {
    evento.preventDefault();
    cancelarSeLivre();
  }

  function aoClicarNoFundo(evento: MouseEvent<HTMLDialogElement>) {
    if (evento.target === janela.current) cancelarSeLivre();
  }

  return (
    <dialog
      ref={janela}
      aria-labelledby={idDoTitulo}
      onCancel={aoApertarEsc}
      onClick={aoClicarNoFundo}
      className="m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border-0 bg-fundo p-0 text-texto backdrop:bg-sobreposicao sm:m-auto sm:max-w-md sm:rounded-3xl"
    >
      <div className="flex flex-col gap-4 p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <h2 id={idDoTitulo} className="text-lg font-bold">
          {titulo}
        </h2>
        <p className={classes.textoSuave}>{texto}</p>
        {children}
        {erro && (
          <p role="alert" className={classes.alertaDeErro}>
            {erro}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            aria-busy={ocupado}
            disabled={ocupado || !podeConfirmar}
            onClick={aoConfirmar}
            className={`${perigosa ? classes.botaoPerigo : classes.botaoPrimario} flex-1`}
          >
            {ocupado && <span aria-hidden="true" className="carregando-acao"/>}
            {ocupado ? textos.geral.aguarde : rotuloDeConfirmar}
          </button>
          <button type="button" disabled={ocupado} onClick={aoCancelar} className={`${classes.botaoSecundario} flex-1`}>
            {textos.geral.cancelar}
          </button>
        </div>
      </div>
    </dialog>
  );
}
