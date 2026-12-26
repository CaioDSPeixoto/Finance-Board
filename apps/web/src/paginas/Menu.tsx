import { GuiaDaCaju } from "../componentes/GuiaDaCaju";
import { useState } from "react";
import { chamarApi } from "../api/cliente";
import { pode } from "../api/financeiro";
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
      <GuiaDaCaju />
      <ul className="menu-caju grid gap-3 sm:grid-cols-2">
        <ItemDoMenu para="/cartoes" icone="cartoes" titulo={textos.cartoes.titulo} descricao={textos.gestao.menuCartoes} />
        <ItemDoMenu para="/contas" icone="contas" titulo={textos.contas.titulo} descricao={textos.contas.descricaoNoMenu} />
        <ItemDoMenu para="/fixos" icone="fixos" titulo={textos.fixos.titulo} descricao={textos.fixos.descricaoNoMenu} />
        <ItemDoMenu para="/metas" icone="meta" titulo={textos.metas.titulo} descricao={textos.metas.descricaoNoMenu} />
        <ItemDoMenu para="/familia" icone="familia" titulo={textos.familia.titulo} descricao={textos.familia.descricaoNoMenu} />
        <ItemDoMenu para="/configuracoes" icone="configuracoes" titulo={textos.configuracoes.titulo} descricao={textos.configuracoes.descricaoNoMenu} />
        {usuario.data?.podeConvidar && (
          <ItemDoMenu para="/convidar" icone="convite" titulo={textos.convidarPessoas.titulo} descricao={textos.convidarPessoas.descricaoNoMenu} />
        )}
        {usuario.data?.ehAdministrador && (
          <li className="rounded-xl border border-destaque bg-destaque-fundo"><span className="block px-4 pt-3 text-xs font-bold uppercase text-destaque-claro">{textos.admin}</span><ul><ItemDoMenu para="/usuarios" icone="familia" titulo={textos.usuariosDoSistema.titulo} descricao={textos.usuariosDoSistema.descricaoNoMenu} /></ul></li>
        )}
      </ul>
      {pode(familia,"exportar") && <Exportar key={familia.id} />}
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
      <Link data-guia={para.slice(1)} to={para} className={classes.linhaClicavel + " h-full"}>
        <IconeEmCirculo icone={icone} tom="destaque" />
        <span className="min-w-0 flex-1">
          <span className="block font-extrabold">{titulo}</span>
          <span className={`block ${classes.textoPequenoSuave}`}>{descricao}</span>
        </span>
        <span className="text-texto-apagado">
          <Icone nome="seguir" tamanho={18} />
        </span>
      </Link>
    </li>
  );
}

function Exportar() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const [ocupado, processar] = useState(false);
  const [mensagem, informar] = useState("");
  return <details className={classes.cartao}>
    <summary className="cursor-pointer font-semibold">{textos.baixar}</summary>
    <form className="mt-3 grid gap-3" onSubmit={async e => {
      e.preventDefault();
      if (ocupado) return;
      const senha = new FormData(e.currentTarget).get("senha");
      e.currentTarget.reset();
      processar(true);
      informar("");
      try {
        const dados = await chamarApi({ caminho: "/api/familias/" + familia.id + "/exportacao", metodo: "POST", corpo: { senha } });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([JSON.stringify(dados,null,2)], {type:"application/json"}));
        link.download = "finance-board-" + new Date().toISOString().slice(0,10) + ".json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        informar(textos.prontoExportar);
      } catch (erro) { informar((erro as Error).message); }
      finally { processar(false); }
    }}>
      <p className={classes.textoSuave}>{textos.avisoExportar}</p>
      <label className={classes.rotuloDeCampo}>{textos.senhaExportar}
        <input className={classes.campo} name="senha" type="password" autoComplete="current-password" required disabled={ocupado} />
      </label>
      <button className={classes.botaoPrimario} disabled={ocupado}>{textos.baixar}</button>
      <p role="status">{mensagem}</p>
    </form>
  </details>;
}
