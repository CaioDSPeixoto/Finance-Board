import { useState, type FormEvent } from "react";
import { useCriarFamilia, type Familia } from "../api/financeiro";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

export function CriarFamilia({ aoCriar }: { aoCriar: (familia: Familia) => void }) {
  const textos = useTextos();
  const criar = useCriarFamilia();
  const [nome, setNome] = useState(textos.criarFamilia.nomeSugerido);

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    criar.mutate({ nome: nome.trim(), fuso: Intl.DateTimeFormat().resolvedOptions().timeZone }, { onSuccess: aoCriar });
  }

  return (
    <main className={classes.paginaCentralizada}>
      <div>
        <h1 className={classes.tituloDaPagina}>{textos.criarFamilia.titulo}</h1>
        <p className={`mt-2 ${classes.textoSuave}`}>{textos.criarFamilia.explicacao}</p>
      </div>
      <form onSubmit={aoEnviar} className="flex flex-col gap-4">
        <label className={classes.rotuloDeCampo}>
          {textos.criarFamilia.nome}
          <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} required className={classes.campo} />
        </label>
        {criar.error && (
          <p role="alert" className={classes.alertaDeErro}>
            {criar.error.message}
          </p>
        )}
        <button type="submit" disabled={criar.isPending || !nome.trim()} className={classes.botaoPrimario}>
          {criar.isPending ? textos.criarFamilia.criando : textos.criarFamilia.criar}
        </button>
      </form>
    </main>
  );
}
