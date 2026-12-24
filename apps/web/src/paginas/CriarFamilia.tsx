import { useState, type FormEvent } from "react";
import { useCriarFamilia, type Familia } from "../api/financeiro";
import { IconeEmCirculo, EstadoDeErro } from "../componentes/Visual";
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
      <div className="flex flex-col gap-4">
        <IconeEmCirculo icone="familia" tom="destaque" />
        <h1 className={classes.tituloDaPagina}>{textos.criarFamilia.titulo}</h1>
        <p className={`mt-2 ${classes.textoSuave}`}>{textos.criarFamilia.explicacao}</p>
      </div>
      <form onSubmit={aoEnviar} className={`${classes.cartao} flex flex-col gap-4 p-5`}>
        <label className={classes.rotuloDeCampo}>
          {textos.criarFamilia.nome}
          <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} required className={classes.campo} />
        </label>
        {criar.error && <EstadoDeErro mensagem={criar.error.message} />}
        <button type="submit" disabled={criar.isPending || !nome.trim()} className={classes.botaoPrimario}>
          {criar.isPending ? textos.criarFamilia.criando : textos.criarFamilia.criar}
        </button>
      </form>
    </main>
  );
}
