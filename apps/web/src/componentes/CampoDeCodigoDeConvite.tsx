import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

const TAMANHO_DO_CODIGO_DE_CONVITE = 12;
const TRECHO_DO_LINK_DE_CONVITE = "/convite/";

export function CampoDeCodigoDeConvite() {
  const textos = useTextos();
  const navegar = useNavigate();
  const [valor, setValor] = useState("");
  const codigo = extrairCodigo({ valor });
  const completo = codigo.length === TAMANHO_DO_CODIGO_DE_CONVITE;

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    navegar(`/convite/${codigo}`);
  }

  return (
    <form onSubmit={aoEnviar} className="flex flex-col gap-2">
      <label htmlFor="codigo-do-convite" className={classes.rotuloDeCampo}>
        {textos.convite.codigoDoConvite}
      </label>
      <div className="flex gap-2">
        <input
          id="codigo-do-convite"
          value={valor}
          onChange={(evento) => setValor(evento.target.value)}
          autoCapitalize="characters"
          autoComplete="off"
          placeholder={textos.convite.exemploDeCodigo}
          className={`${classes.campo} min-w-0 flex-1 font-mono tracking-widest`}
        />
        <button type="submit" disabled={!completo} className={classes.botaoPrimario}>
          {textos.convite.continuar}
        </button>
      </div>
      {codigo.length > 0 && !completo && (
        <p className={classes.textoPequenoSuave}>{textos.convite.codigoIncompleto({ quantidade: codigo.length, total: TAMANHO_DO_CODIGO_DE_CONVITE })}</p>
      )}
    </form>
  );
}

function extrairCodigo({ valor }: { valor: string }): string {
  const posicaoDoLink = valor.lastIndexOf(TRECHO_DO_LINK_DE_CONVITE);
  const trecho = posicaoDoLink >= 0 ? valor.slice(posicaoDoLink + TRECHO_DO_LINK_DE_CONVITE.length).split(/[?#\s]/)[0] ?? "" : valor;
  return trecho.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
