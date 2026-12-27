import type { ReactNode } from "react";
import { Link } from "react-router";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { Icone } from "./Icone";

export function CabecalhoDeSubpagina({ titulo, acao, voltarPara = "/menu" }: { titulo: string; acao?: ReactNode; voltarPara?: string }) {
  const textos = useTextos();
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <Link to={voltarPara} aria-label={textos.geral.voltar} className={classes.botaoDeIcone}>
          <Icone nome="voltar" />
        </Link>
        <h1 className={`${classes.tituloDaPagina} [overflow-wrap:anywhere]`}>{titulo}</h1>
      </div>
      {acao}
    </header>
  );
}
