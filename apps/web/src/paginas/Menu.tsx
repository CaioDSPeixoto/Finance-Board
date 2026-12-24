import { Link } from "react-router";
import { useSair, useUsuarioAtual } from "../api/usuario";
import { Icone, type NomeDoIcone } from "../componentes/Icone";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

export function Menu() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const usuario = useUsuarioAtual();
  const sair = useSair();
  return (
    <main className={classes.pagina}>
      <header>
        <h1 className={classes.tituloDaPagina}>{textos.menu.titulo}</h1>
        <p className={`${classes.subtituloDaPagina} break-all`}>
          {familia.nome}
          {usuario.data?.email && `${textos.formato.separador}${usuario.data.email}`}
        </p>
      </header>
      <ul className={`${classes.itemDeLista} divide-y divide-borda overflow-hidden`}>
        <ItemDoMenu para="/contas" icone="contas" titulo={textos.contas.titulo} descricao={textos.contas.descricaoNoMenu} />
        <ItemDoMenu para="/fixos" icone="fixos" titulo={textos.fixos.titulo} descricao={textos.fixos.descricaoNoMenu} />
        <ItemDoMenu para="/familia" icone="familia" titulo={textos.familia.titulo} descricao={textos.familia.descricaoNoMenu} />
      </ul>
      <button
        type="button"
        onClick={() => sair.mutate()}
        disabled={sair.isPending}
        className={`${classes.itemDeLista} flex items-center gap-3 p-4 text-left text-perigo disabled:opacity-60`}
      >
        <Icone nome="sair" />
        <span className="font-medium">{textos.menu.sairDoApp}</span>
      </button>
    </main>
  );
}

function ItemDoMenu({ para, icone, titulo, descricao }: { para: string; icone: NomeDoIcone; titulo: string; descricao: string }) {
  return (
    <li>
      <Link to={para} className="flex items-center gap-3 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-superficie-alta text-destaque-claro">
          <Icone nome={icone} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{titulo}</span>
          <span className={`block ${classes.textoPequenoSuave}`}>{descricao}</span>
        </span>
        <span className="text-texto-apagado">
          <Icone nome="seguir" tamanho={18} />
        </span>
      </Link>
    </li>
  );
}
