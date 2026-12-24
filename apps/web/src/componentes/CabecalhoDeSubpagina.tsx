import type { ReactNode } from "react";
import { Link } from "react-router";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { Icone } from "./Icone";

export function CabecalhoDeSubpagina({ titulo, acao, voltarPara = "/menu" }: { titulo: string; acao?: ReactNode; voltarPara?: string }) {
  const textos = useTextos();
  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-1">
        <Link to={voltarPara} aria-label={textos.geral.voltar} className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-texto-suave">
          <Icone nome="voltar" />
        </Link>
        <h1 className={`${classes.tituloDaPagina} truncate`}>{titulo}</h1>
      </div>
      {acao}
    </header>
  );
}
