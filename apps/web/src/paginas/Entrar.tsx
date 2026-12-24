import { useState, type FormEvent } from "react";
import { ErroDaApi } from "../api/cliente";
import { useEntrar } from "../api/usuario";
import { CampoDeCodigoDeConvite } from "../componentes/CampoDeCodigoDeConvite";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

export function Entrar() {
  const textos = useTextos();
  const entrar = useEntrar();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [usandoConvite, setUsandoConvite] = useState(false);

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    entrar.mutate({ email: email.trim().toLowerCase(), senha });
  }

  const mensagemDeErro = entrar.error instanceof ErroDaApi ? entrar.error.message : entrar.error ? textos.erros.erro_desconhecido : null;

  return (
    <main className={classes.paginaCentralizada}>
      <h1 className={classes.tituloDaPagina}>{textos.geral.nomeDoApp}</h1>
      <form onSubmit={aoEnviar} className="flex flex-col gap-4">
        <label className={classes.rotuloDeCampo}>
          {textos.entrar.email}
          <input type="email" autoComplete="username" required value={email} onChange={(evento) => setEmail(evento.target.value)} className={classes.campo} />
        </label>
        <label className={classes.rotuloDeCampo}>
          {textos.entrar.senha}
          <input
            type="password"
            autoComplete="current-password"
            required
            value={senha}
            onChange={(evento) => setSenha(evento.target.value)}
            className={classes.campo}
          />
        </label>
        {mensagemDeErro && (
          <p role="alert" className={classes.alertaDeErro}>
            {mensagemDeErro}
          </p>
        )}
        <button type="submit" disabled={entrar.isPending} className={classes.botaoPrimario}>
          {entrar.isPending ? textos.entrar.entrando : textos.entrar.entrar}
        </button>
      </form>
      {usandoConvite ? (
        <section className="flex flex-col gap-2 border-t border-borda pt-4">
          <p className={classes.textoSuave}>{textos.convite.explicacaoDoCodigo}</p>
          <CampoDeCodigoDeConvite />
        </section>
      ) : (
        <button type="button" onClick={() => setUsandoConvite(true)} className={classes.botaoSecundario}>
          {textos.convite.recebiUmConvite}
        </button>
      )}
    </main>
  );
}
