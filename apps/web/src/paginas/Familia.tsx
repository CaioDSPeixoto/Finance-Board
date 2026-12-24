import { useState } from "react";
import { useNavigate } from "react-router";
import {
  useCancelarConvite,
  useConvites,
  useExcluirFamilia,
  useFamilias,
  useGerarConvite,
  useMembros,
  useMudarPapel,
  useRemoverMembro,
  type Convite,
  type Membro,
} from "../api/financeiro";
import { useUsuarioAtual } from "../api/usuario";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarDataEHora } from "../utilidades/datas";
import { CriarFamilia } from "./CriarFamilia";

export function Familia() {
  const textos = useTextos();
  const { familia, escolherFamilia, mostrarAviso } = useFamiliaAtual();
  const familias = useFamilias();
  const [criandoNova, setCriandoNova] = useState(false);
  const ehDono = familia.papel === "dono";
  const outrasFamilias = (familias.data ?? []).filter((item) => item.id !== familia.id);

  if (criandoNova) {
    return (
      <CriarFamilia
        aoCriar={(criada) => {
          escolherFamilia(criada.id);
          setCriandoNova(false);
          mostrarAviso({ texto: textos.familia.familiaCriada(criada.nome) });
        }}
      />
    );
  }

  return (
    <main className={classes.pagina}>
      <div>
        <CabecalhoDeSubpagina titulo={familia.nome} />
        <p className={classes.subtituloDaPagina}>{textos.familia.voceE[familia.papel]}</p>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className={classes.tituloDaSecao}>{textos.familia.trocarDeFamilia}</h2>
        {outrasFamilias.length === 0 && <p className={classes.textoSuave}>{textos.familia.soEstaFamilia}</p>}
        {outrasFamilias.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => escolherFamilia(item.id)}
            className={`${classes.itemDeLista} flex items-center justify-between p-4 text-left`}
          >
            <span>{item.nome}</span>
            <span className={classes.textoPequenoSuave}>{textos.papeis[item.papel]}</span>
          </button>
        ))}
        <button type="button" onClick={() => setCriandoNova(true)} className={classes.botaoSecundario}>
          {textos.familia.criarNovaFamilia}
        </button>
      </section>

      <Membros />
      {ehDono && <Convites />}
      <ZonaDeSaida />
    </main>
  );
}

function Membros() {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const membros = useMembros({ familiaId: familia.id });
  const mudarPapel = useMudarPapel({ familiaId: familia.id });
  const remover = useRemoverMembro({ familiaId: familia.id });
  const [removendo, setRemovendo] = useState<string | null>(null);
  const ehDono = familia.papel === "dono";

  function aoFalhar(erro: Error) {
    mostrarAviso({ texto: erro.message });
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className={classes.tituloDaSecao}>{textos.familia.membros}</h2>
      {membros.isPending && <p className={classes.textoSuave}>{textos.geral.carregando}</p>}
      {membros.isError && <p className={classes.alertaDeErro}>{membros.error.message}</p>}
      <ul className="flex flex-col gap-2">
        {membros.data?.map((membro: Membro) => (
          <li key={membro.uid} className={`${classes.itemDeLista} flex flex-col gap-2 p-4`}>
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 break-all">
                {membro.email || textos.geral.semEmail}
                {membro.ehVoce && <span className="text-texto-suave"> {textos.geral.voce}</span>}
              </span>
              {!ehDono || membro.papel === "dono" ? (
                <span className={`shrink-0 ${classes.textoPequenoSuave}`}>{textos.papeis[membro.papel]}</span>
              ) : (
                <select
                  aria-label={textos.familia.papelDe(membro.email)}
                  value={membro.papel}
                  disabled={mudarPapel.isPending}
                  onChange={(evento) =>
                    mudarPapel.mutate({ membroUid: membro.uid, papel: evento.target.value as "editor" | "leitor" }, { onError: aoFalhar })
                  }
                  className={`${classes.selecao} shrink-0`}
                >
                  <option value="editor">{textos.papeis.editor}</option>
                  <option value="leitor">{textos.papeis.leitor}</option>
                </select>
              )}
            </div>
            {ehDono &&
              membro.papel !== "dono" &&
              (removendo === membro.uid ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={remover.isPending}
                    onClick={() => remover.mutate({ membroUid: membro.uid, saindo: false }, { onError: aoFalhar, onSettled: () => setRemovendo(null) })}
                    className={`${classes.botaoPerigo} flex-1 text-sm`}
                  >
                    {textos.familia.remover}
                  </button>
                  <button type="button" onClick={() => setRemovendo(null)} className={`${classes.botaoSecundario} flex-1 text-sm`}>
                    {textos.geral.voltar}
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setRemovendo(membro.uid)} className={`${classes.botaoPerigoSuave} self-start text-sm`}>
                  {textos.familia.removerDaFamilia}
                </button>
              ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Convites() {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const convites = useConvites({ familiaId: familia.id, ativo: true });
  const gerar = useGerarConvite({ familiaId: familia.id });
  const cancelar = useCancelarConvite({ familiaId: familia.id });
  const [papel, setPapel] = useState<"editor" | "leitor">("editor");

  return (
    <section className="flex flex-col gap-3">
      <h2 className={classes.tituloDaSecao}>{textos.familia.convidarAlguem}</h2>
      <p className={classes.textoSuave}>{textos.familia.explicacaoDoConvite}</p>
      <div className="flex gap-2">
        {(["editor", "leitor"] as const).map((opcao) => (
          <button
            key={opcao}
            type="button"
            onClick={() => setPapel(opcao)}
            className={`flex-1 rounded-xl p-2 text-sm ${papel === opcao ? classes.chipAtivo : classes.chipInativo}`}
          >
            <span className="block font-semibold">{textos.papeis[opcao]}</span>
            <span className="block text-xs">{textos.papeis.descricoes[opcao]}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={gerar.isPending}
        onClick={() => gerar.mutate({ papel }, { onError: (erro) => mostrarAviso({ texto: erro.message }) })}
        className={classes.botaoPrimario}
      >
        {gerar.isPending ? textos.familia.gerando : textos.familia.gerarConvite}
      </button>
      <ul className="flex flex-col gap-2">
        {convites.data?.map((convite) => (
          <ItemDeConvite
            key={convite.codigo}
            convite={convite}
            aoCancelar={() => cancelar.mutate({ codigo: convite.codigo }, { onError: (erro) => mostrarAviso({ texto: erro.message }) })}
            cancelando={cancelar.isPending}
          />
        ))}
      </ul>
    </section>
  );
}

function ItemDeConvite({ convite, aoCancelar, cancelando }: { convite: Convite; aoCancelar: () => void; cancelando: boolean }) {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const link = `${window.location.origin}/convite/${convite.codigo}`;

  async function compartilhar() {
    const texto = textos.familia.textoDoCompartilhamento(familia.nome);
    try {
      if (navigator.share) {
        await navigator.share({ title: textos.geral.nomeDoApp, text: texto, url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      mostrarAviso({ texto: textos.familia.linkCopiado });
    } catch (erro) {
      if ((erro as Error).name !== "AbortError") mostrarAviso({ texto: textos.familia.naoFoiPossivelCompartilhar });
    }
  }

  return (
    <li className={`${classes.itemDeLista} flex flex-col gap-2 p-4`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-lg tracking-widest">{convite.codigo}</span>
        <span className={classes.textoPequenoSuave}>{textos.papeis[convite.papel]}</span>
      </div>
      <p className={classes.textoPequenoSuave}>{textos.familia.valeAte(formatarDataEHora({ instante: convite.expiraEm }))}</p>
      <div className="flex gap-2">
        <button type="button" onClick={compartilhar} className={`${classes.botaoPrimario} flex-1 text-sm`}>
          {textos.familia.enviarLink}
        </button>
        <button type="button" disabled={cancelando} onClick={aoCancelar} className={`${classes.botaoSecundario} text-sm`}>
          {textos.geral.cancelar}
        </button>
      </div>
    </li>
  );
}

function ZonaDeSaida() {
  const textos = useTextos();
  const { familia, escolherFamilia, mostrarAviso } = useFamiliaAtual();
  const navegar = useNavigate();
  const usuario = useUsuarioAtual();
  const familias = useFamilias();
  const sair = useRemoverMembro({ familiaId: familia.id });
  const excluir = useExcluirFamilia({ familiaId: familia.id });
  const [confirmando, setConfirmando] = useState(false);
  const [nomeDigitado, setNomeDigitado] = useState("");
  const ehDono = familia.papel === "dono";
  const meuUid = usuario.data?.uid;
  const proximaFamilia = (familias.data ?? []).find((item) => item.id !== familia.id);

  function irParaOutraFamilia() {
    if (proximaFamilia) escolherFamilia(proximaFamilia.id);
    navegar("/", { replace: true });
  }

  if (!confirmando) {
    return (
      <section className="border-t border-borda pt-4">
        <button type="button" onClick={() => setConfirmando(true)} className={`${classes.botaoPerigoSuave} w-full`}>
          {ehDono ? textos.familia.excluirFamilia : textos.familia.sairDaFamilia}
        </button>
      </section>
    );
  }

  return (
    <section className={classes.caixaDeConfirmacao}>
      {ehDono ? (
        <>
          <p>{textos.familia.confirmarExcluir(familia.nome)}</p>
          <input
            value={nomeDigitado}
            onChange={(evento) => setNomeDigitado(evento.target.value)}
            aria-label={textos.familia.nomeDaFamilia}
            className={classes.campo}
          />
        </>
      ) : (
        <p>{textos.familia.confirmarSair(familia.nome)}</p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={excluir.isPending || sair.isPending || (ehDono ? !nomeDigitado.trim() : !meuUid)}
          onClick={() =>
            ehDono
              ? excluir.mutate({ nome: nomeDigitado }, { onSuccess: irParaOutraFamilia, onError: (erro) => mostrarAviso({ texto: erro.message }) })
              : meuUid && sair.mutate({ membroUid: meuUid, saindo: true }, { onSuccess: irParaOutraFamilia, onError: (erro) => mostrarAviso({ texto: erro.message }) })
          }
          className={`${classes.botaoPerigo} flex-1`}
        >
          {ehDono ? textos.geral.excluir : textos.familia.sair}
        </button>
        <button type="button" onClick={() => setConfirmando(false)} className={`${classes.botaoSecundario} flex-1`}>
          {textos.geral.voltar}
        </button>
      </div>
    </section>
  );
}
