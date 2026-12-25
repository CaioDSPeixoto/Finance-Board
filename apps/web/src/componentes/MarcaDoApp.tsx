import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { RostoDaCaju } from "./Caju";

export function MarcaDoApp({ subtitulo }: { subtitulo?: string }) {
  const textos = useTextos();
  return (
    <div className="flex flex-col items-start gap-4">
      <RostoDaCaju grande />
      <div>
        <h1 className={classes.tituloDaPagina}>{textos.geral.nomeDoApp}</h1>
        {subtitulo && <p className={`mt-1 ${classes.textoSuave}`}>{subtitulo}</p>}
      </div>
    </div>
  );
}
