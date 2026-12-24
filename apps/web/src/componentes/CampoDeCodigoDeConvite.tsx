import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

const TAMANHO_DO_CODIGO_DE_CONVITE = 12;

export function CampoDeCodigoDeConvite() {
  const textos = useTextos();
  const navegar = useNavigate();
  const [codigo, setCodigo] = useState("");
  const codigoLimpo = codigo.toUpperCase().replace(/[^A-Z0-9]/g, "");

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    navegar(`/convite/${codigoLimpo}`);
  }

  return (
    <form onSubmit={aoEnviar} className="flex gap-2">
      <input
        value={codigo}
        onChange={(evento) => setCodigo(evento.target.value)}
        maxLength={20}
        autoCapitalize="characters"
        autoComplete="off"
        aria-label={textos.convite.codigoDoConvite}
        placeholder={textos.convite.codigoDoConvite}
        className={`${classes.campo} min-w-0 flex-1 font-mono tracking-widest`}
      />
      <button type="submit" disabled={codigoLimpo.length !== TAMANHO_DO_CODIGO_DE_CONVITE} className={classes.botaoPrimario}>
        {textos.convite.continuar}
      </button>
    </form>
  );
}
