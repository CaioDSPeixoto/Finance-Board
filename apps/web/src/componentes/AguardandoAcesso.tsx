import { useSair } from "../api/usuario";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { Icone } from "./Icone";
import { MarcaDoApp } from "./MarcaDoApp";

export function AguardandoAcesso({ aoAtualizar, atualizando, aoCriarFamilia, aoTrocar }: { aoTrocar?:()=>void; aoAtualizar: () => void; atualizando: boolean; aoCriarFamilia: () => void }) {
  const textos = useTextos();
  const sair = useSair();
  return (
    <main className={classes.paginaCentralizada}>
      <MarcaDoApp subtitulo={textos.familia.aguardandoAcessoTitulo} />
      <p className={`${classes.cartao} text-base`}>{textos.familia.aguardandoAcessoTexto}</p>
      <button type="button" onClick={aoAtualizar} disabled={atualizando} className={`${classes.botaoPrimario} h-12`}>
        <Icone nome="atualizar" tamanho={18} />
        {atualizando ? textos.geral.aguarde : textos.familia.verificarDeNovo}
      </button>
      {aoTrocar && <button type="button" className={classes.botaoSecundario} onClick={aoTrocar}>Escolher outra família</button>}
      <button type="button" onClick={aoCriarFamilia} className={`${classes.botaoSecundario} h-12`}>
        <Icone nome="mais" tamanho={18} />
        {textos.familia.criarMinhaFamilia}
      </button>
      <button type="button" onClick={() => sair.mutate()} disabled={sair.isPending} className={`${classes.botaoSecundario} h-12`}>
        <Icone nome="sair" tamanho={18} />
        {textos.menu.sairDoApp}
      </button>
    </main>
  );
}
