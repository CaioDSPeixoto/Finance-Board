import type { Usuario } from "../api/usuario";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

export type ResponsavelDaRecuperacao = NonNullable<Usuario["responsavelDaRecuperacao"]>;

const RESPONSAVEIS: readonly ResponsavelDaRecuperacao[] = ["mae", "pai"];
const TAMANHO_MINIMO_DO_NOME = 8;

export function CamposDaRecuperacao({
  responsavel,
  nome,
  aoMudarResponsavel,
  aoMudarNome,
}: {
  responsavel: ResponsavelDaRecuperacao;
  nome: string;
  aoMudarResponsavel: (responsavel: ResponsavelDaRecuperacao) => void;
  aoMudarNome: (nome: string) => void;
}) {
  const textos = useTextos();
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className={`mb-1 ${classes.rotuloDeCampo}`}>{textos.recuperacao.titulo}</legend>
      <p className={`-mt-1 ${classes.ajudaDoCampo}`}>{textos.recuperacao.explicacao}</p>
      <div className={classes.segmentado}>
        {RESPONSAVEIS.map((opcao) => (
          <button
            key={opcao}
            type="button"
            aria-pressed={responsavel === opcao}
            onClick={() => aoMudarResponsavel(opcao)}
            className={`${classes.opcaoDoSegmentado} ${responsavel === opcao ? classes.opcaoAtivaDoSegmentado : classes.opcaoInativaDoSegmentado}`}
          >
            {textos.recuperacao.responsaveis[opcao]}
          </button>
        ))}
      </div>
      <label className={classes.rotuloDeCampo}>
        {textos.recuperacao.nomeCompleto[responsavel]}
        <input value={nome} onChange={(evento) => aoMudarNome(evento.target.value)} required minLength={TAMANHO_MINIMO_DO_NOME} maxLength={120} autoComplete="off" className={classes.campo} />
      </label>
    </fieldset>
  );
}
