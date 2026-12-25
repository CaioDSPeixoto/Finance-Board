import { useState } from "react";
import { useCancelarConviteDoSistema, useConvitesDoSistema, useGerarConviteDoSistema, useUsuarioAtual, type ConviteDoSistema } from "../api/usuario";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { Icone } from "../componentes/Icone";
import { EsqueletoDeLista, EstadoDeErro, EstadoVazio } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarDataEHora } from "../utilidades/datas";

export function ConvidarPessoas() {
  const textos = useTextos();
  const { mostrarAviso } = useFamiliaAtual();
  const usuario = useUsuarioAtual();
  const convites = useConvitesDoSistema();
  const gerar = useGerarConviteDoSistema();
  const [podeConvidar, setPodeConvidar] = useState(false);
  const [codigoNovo, setCodigoNovo] = useState<string | null>(null);
  const lista = [...(convites.data ?? [])].sort((a, b) => Number(b.codigo === codigoNovo) - Number(a.codigo === codigoNovo));

  return (
    <main className={classes.pagina}>
      <CabecalhoDeSubpagina titulo={textos.convidarPessoas.titulo} />
      <section className={`${classes.cartao} flex flex-col gap-4`}>
        <p className={classes.textoSuave}>{textos.convidarPessoas.explicacao}</p>
        {usuario.data?.ehAdministrador && (
          <label className="flex items-center justify-between gap-3">
            <span className="font-medium">{textos.convidarPessoas.podeConvidar}</span>
            <input type="checkbox" checked={podeConvidar} onChange={(evento) => setPodeConvidar(evento.target.checked)} />
          </label>
        )}
        <button
          type="button"
          disabled={gerar.isPending}
          onClick={() =>
            gerar.mutate({ podeConvidar }, { onSuccess: (convite) => setCodigoNovo(convite.codigo), onError: (erro) => mostrarAviso({ texto: erro.message }) })
          }
          className={`${classes.botaoPrimario} h-12`}
        >
          <Icone nome="convite" tamanho={18} />
          {gerar.isPending ? textos.convidarPessoas.gerando : textos.convidarPessoas.gerarConvite}
        </button>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className={classes.tituloDaSecaoSemMargem}>{textos.convidarPessoas.convitesAtivos}</h2>
        {convites.isPending && <EsqueletoDeLista linhas={2} />}
        {convites.isError && <EstadoDeErro mensagem={convites.error.message} aoTentarDeNovo={() => void convites.refetch()} />}
        {convites.data && lista.length === 0 && <EstadoVazio icone="convite" titulo={textos.convidarPessoas.nenhumConvite} />}
        <ul className="flex flex-col gap-2">
          {lista.map((convite) => (
            <CartaoDoConvite key={convite.codigo} convite={convite} novo={convite.codigo === codigoNovo} />
          ))}
        </ul>
      </section>
    </main>
  );
}

function CartaoDoConvite({ convite, novo }: { convite: ConviteDoSistema; novo: boolean }) {
  const textos = useTextos();
  const { mostrarAviso } = useFamiliaAtual();
  const cancelar = useCancelarConviteDoSistema();
  const link = `${window.location.origin}/convite/${convite.codigo}`;

  async function compartilhar() {
    try {
      if (navigator.share) await navigator.share({ title: textos.geral.nomeDoApp, text: textos.convidarPessoas.textoDoCompartilhamento, url: link });
      else {
        await navigator.clipboard.writeText(link);
        mostrarAviso({ texto: textos.familia.linkCopiado });
      }
    } catch (erro) {
      if ((erro as Error).name !== "AbortError") mostrarAviso({ texto: textos.familia.naoFoiPossivelCompartilhar });
    }
  }

  return (
    <li className={`${classes.itemDeLista} flex flex-col gap-3 p-4 ${novo ? "ring-2 ring-destaque" : ""}`}>
      {novo && <p className="text-sm font-semibold text-destaque-claro">{textos.familia.conviteGerado}</p>}
      <span className="font-mono text-lg tracking-widest">{convite.codigo}</span>
      <p className={`break-all ${classes.textoPequenoSuave}`}>{link}</p>
      <p className={classes.textoPequenoSuave}>
        {convite.podeConvidar ? textos.convidarPessoas.podeConvidarNoConvite : textos.convidarPessoas.naoPodeConvidarNoConvite}
        {textos.formato.separador}
        {textos.familia.valeAte(formatarDataEHora({ instante: convite.expiraEm }))}
      </p>
      <div className="flex gap-2">
        <button type="button" onClick={compartilhar} className={`${classes.botaoPrimario} flex-1`}>
          <Icone nome="compartilhar" tamanho={18} />
          {textos.familia.compartilhar}
        </button>
        <button
          type="button"
          disabled={cancelar.isPending}
          onClick={() => cancelar.mutate({ codigo: convite.codigo }, { onSuccess: () => mostrarAviso({ texto: textos.familia.conviteExcluido }) })}
          className={classes.botaoPerigoSuave}
          aria-label={textos.familia.excluirConvite}
        >
          <Icone nome="lixeira" tamanho={18} />
        </button>
      </div>
    </li>
  );
}
