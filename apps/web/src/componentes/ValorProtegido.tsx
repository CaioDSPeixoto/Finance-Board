import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useValoresOcultos } from "../api/usuario";

const TEMPO_REVELADO_EM_MS = 5000;

/** Borra o conteúdo quando os valores estão ocultos; o mouse por cima ou um toque revela. */
export function ValorProtegido({ children }: { children: ReactNode }) {
  const ocultos = useValoresOcultos();
  const [revelado, setRevelado] = useState(false);
  const tipoDoPonteiro = useRef("");
  useEffect(() => {
    if (!revelado) return;
    const temporizador = window.setTimeout(() => setRevelado(false), TEMPO_REVELADO_EM_MS);
    return () => window.clearTimeout(temporizador);
  }, [revelado]);
  if (!ocultos) return <>{children}</>;

  function revelarNoToque(evento: MouseEvent) {
    const veioDoTeclado = evento.detail === 0;
    if (veioDoTeclado || tipoDoPonteiro.current !== "touch" || revelado) return;
    evento.preventDefault();
    evento.stopPropagation();
    setRevelado(true);
  }

  return (
    <span
      aria-hidden={!revelado}
      className={`valor-protegido ${revelado ? "valor-revelado" : ""}`}
      onPointerDown={(evento) => {
        tipoDoPonteiro.current = evento.pointerType;
      }}
      onClick={revelarNoToque}
    >
      {children}
    </span>
  );
}
