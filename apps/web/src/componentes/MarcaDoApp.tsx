import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { Icone } from "./Icone";

export function MarcaDoApp({ subtitulo }: { subtitulo?: string }) {
  const textos = useTextos();
  return (
    <div className="flex flex-col items-start gap-4">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-destaque text-texto-sobre-destaque shadow-lg shadow-destaque/20">
        <Icone nome="carteira" tamanho={28} />
      </span>
      <div>
        <h1 className={classes.tituloDaPagina}>{textos.geral.nomeDoApp}</h1>
        {subtitulo && <p className={`mt-1 ${classes.textoSuave}`}>{subtitulo}</p>}
      </div>
    </div>
  );
}
