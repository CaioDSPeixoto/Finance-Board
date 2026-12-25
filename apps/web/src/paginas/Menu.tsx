import { Link } from "react-router";
import { useSair, useUsuarioAtual } from "../api/usuario";
import { Icone, type NomeDoIcone } from "../componentes/Icone";
import { IconeEmCirculo } from "../componentes/Visual";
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
      <ul className={classes.listaAgrupada}>
        <ItemDoMenu para="/contas" icone="contas" titulo={textos.contas.titulo} descricao={textos.contas.descricaoNoMenu} />
        <ItemDoMenu para="/fixos" icone="fixos" titulo={textos.fixos.titulo} descricao={textos.fixos.descricaoNoMenu} />
        <ItemDoMenu para="/metas" icone="meta" titulo={textos.metas.titulo} descricao={textos.metas.descricaoNoMenu} />
        <ItemDoMenu para="/familia" icone="familia" titulo={textos.familia.titulo} descricao={textos.familia.descricaoNoMenu} />
        <ItemDoMenu para="/configuracoes" icone="configuracoes" titulo={textos.configuracoes.titulo} descricao={textos.configuracoes.descricaoNoMenu} />
        {usuario.data?.podeConvidar && (
          <ItemDoMenu para="/convidar" icone="convite" titulo={textos.convidarPessoas.titulo} descricao={textos.convidarPessoas.descricaoNoMenu} />
        )}
        {usuario.data?.ehAdministrador && (
          <ItemDoMenu para="/usuarios" icone="familia" titulo={textos.usuariosDoSistema.titulo} descricao={textos.usuariosDoSistema.descricaoNoMenu} />
        )}
      </ul>
      <button type="button" onClick={() => sair.mutate()} disabled={sair.isPending} className={`${classes.botaoPerigoSuave} h-12 w-full`}>
        <Icone nome="sair" />
        {textos.menu.sairDoApp}
      </button>
    </main>
  );
}

function ItemDoMenu({ para, icone, titulo, descricao }: { para: string; icone: NomeDoIcone; titulo: string; descricao: string }) {
  return (
    <li>
      <Link to={para} className={classes.linhaClicavel}>
        <IconeEmCirculo icone={icone} tom="destaque" />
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
