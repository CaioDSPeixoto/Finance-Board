import { useState } from "react";
import { Link, useNavigate } from "react-router";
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
import { useFamiliaAtual } from "../contexto/familia";
import { CriarFamilia } from "./CriarFamilia";

const ROTULOS_DO_PAPEL = { dono: "Dono", editor: "Editor", leitor: "Leitor" } as const;
const DESCRICOES_DO_PAPEL = { editor: "Lança, edita e paga", leitor: "Só vê" } as const;

export function Familia() {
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
          mostrarAviso({ texto: `Família ${criada.nome} criada` });
        }}
      />
    );
  }

  return (
    <main className="flex flex-col gap-6 p-4">
      <header>
        <Link to="/mais" className="text-sm text-slate-400">
          ← Mais
        </Link>
        <h1 className="text-xl font-bold">{familia.nome}</h1>
        <p className="text-sm text-slate-400">Você é {ROTULOS_DO_PAPEL[familia.papel].toLowerCase()} desta família.</p>
      </header>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Trocar de família</h2>
        {outrasFamilias.length === 0 && <p className="text-sm text-slate-400">Você só tem esta família.</p>}
        {outrasFamilias.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => escolherFamilia(item.id)}
            className="flex items-center justify-between rounded-xl bg-slate-800/70 p-3 text-left"
          >
            <span>{item.nome}</span>
            <span className="text-xs text-slate-400">{ROTULOS_DO_PAPEL[item.papel]}</span>
          </button>
        ))}
        <button type="button" onClick={() => setCriandoNova(true)} className="rounded-lg bg-slate-800 p-3">
          Criar nova família
        </button>
      </section>

      <Membros />
      {ehDono && <Convites />}
      <ZonaDeSaida />
    </main>
  );
}

function Membros() {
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
      <h2 className="font-semibold">Membros</h2>
      {membros.isPending && <p className="text-sm text-slate-400">Carregando...</p>}
      {membros.isError && <p className="text-sm text-red-300">{membros.error.message}</p>}
      <ul className="flex flex-col gap-2">
        {membros.data?.map((membro: Membro) => (
          <li key={membro.uid} className="flex flex-col gap-2 rounded-xl bg-slate-800/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 break-all">
                {membro.email || "Sem e-mail"}
                {membro.ehVoce && <span className="text-slate-400"> (você)</span>}
              </span>
              {!ehDono || membro.papel === "dono" ? (
                <span className="shrink-0 text-xs text-slate-400">{ROTULOS_DO_PAPEL[membro.papel]}</span>
              ) : (
                <select
                  aria-label={`Papel de ${membro.email}`}
                  value={membro.papel}
                  disabled={mudarPapel.isPending}
                  onChange={(evento) =>
                    mudarPapel.mutate({ membroUid: membro.uid, papel: evento.target.value as "editor" | "leitor" }, { onError: aoFalhar })
                  }
                  className="shrink-0 rounded-lg bg-slate-900 p-2"
                >
                  <option value="editor">Editor</option>
                  <option value="leitor">Leitor</option>
                </select>
              )}
            </div>
            {ehDono && membro.papel !== "dono" && (
              removendo === membro.uid ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={remover.isPending}
                    onClick={() => remover.mutate({ membroUid: membro.uid, saindo: false }, { onError: aoFalhar, onSettled: () => setRemovendo(null) })}
                    className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    Remover
                  </button>
                  <button type="button" onClick={() => setRemovendo(null)} className="flex-1 rounded-lg bg-slate-700 px-3 py-2 text-sm">
                    Voltar
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setRemovendo(membro.uid)} className="self-start rounded-lg bg-slate-800 px-3 py-2 text-sm text-red-200">
                  Remover da família
                </button>
              )
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Convites() {
  const { familia, mostrarAviso } = useFamiliaAtual();
  const convites = useConvites({ familiaId: familia.id, ativo: true });
  const gerar = useGerarConvite({ familiaId: familia.id });
  const cancelar = useCancelarConvite({ familiaId: familia.id });
  const [papel, setPapel] = useState<"editor" | "leitor">("editor");

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">Convidar alguém</h2>
      <p className="text-sm text-slate-400">O convite vale por 24 horas e serve para uma pessoa só. Quem receber cria a conta pelo link.</p>
      <div className="flex gap-2">
        {(["editor", "leitor"] as const).map((opcao) => (
          <button
            key={opcao}
            type="button"
            onClick={() => setPapel(opcao)}
            className={`flex-1 rounded-lg p-2 text-sm ${papel === opcao ? "bg-sky-500 text-slate-950" : "bg-slate-800"}`}
          >
            <span className="block font-semibold">{ROTULOS_DO_PAPEL[opcao]}</span>
            <span className="block text-xs">{DESCRICOES_DO_PAPEL[opcao]}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={gerar.isPending}
        onClick={() => gerar.mutate({ papel }, { onError: (erro) => mostrarAviso({ texto: erro.message }) })}
        className="rounded-lg bg-sky-500 p-3 font-semibold text-slate-950 disabled:opacity-60"
      >
        {gerar.isPending ? "Gerando..." : "Gerar convite"}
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
  const { familia, mostrarAviso } = useFamiliaAtual();
  const link = `${window.location.origin}/convite/${convite.codigo}`;
  const validoAte = new Date(convite.expiraEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  async function compartilhar() {
    const texto = `Convite para a família ${familia.nome} no Finance Board`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Finance Board", text: texto, url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      mostrarAviso({ texto: "Link copiado" });
    } catch (erro) {
      if ((erro as Error).name !== "AbortError") mostrarAviso({ texto: "Não foi possível compartilhar. Copie o código." });
    }
  }

  return (
    <li className="flex flex-col gap-2 rounded-xl bg-slate-800/70 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-lg tracking-widest">{convite.codigo}</span>
        <span className="text-xs text-slate-400">{ROTULOS_DO_PAPEL[convite.papel]}</span>
      </div>
      <p className="text-xs text-slate-400">Vale até {validoAte}</p>
      <div className="flex gap-2">
        <button type="button" onClick={compartilhar} className="flex-1 rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-slate-950">
          Enviar link
        </button>
        <button type="button" disabled={cancelando} onClick={aoCancelar} className="rounded-lg bg-slate-700 px-3 py-2 text-sm disabled:opacity-60">
          Cancelar
        </button>
      </div>
    </li>
  );
}

function ZonaDeSaida() {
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
      <section className="border-t border-slate-800 pt-4">
        <button type="button" onClick={() => setConfirmando(true)} className="w-full rounded-lg bg-slate-800 p-3 text-red-200">
          {ehDono ? "Excluir família" : "Sair da família"}
        </button>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl bg-red-950/60 p-3">
      {ehDono ? (
        <>
          <p className="text-red-100">
            A família {familia.nome} sai da lista de todos os membros e os convites deixam de valer. Para confirmar, digite o nome da família.
          </p>
          <input
            value={nomeDigitado}
            onChange={(evento) => setNomeDigitado(evento.target.value)}
            aria-label="Nome da família"
            className="rounded-lg bg-slate-900 p-3 outline-none focus:ring-2 focus:ring-red-400"
          />
        </>
      ) : (
        <p className="text-red-100">Você deixa de ver a família {familia.nome}. Para voltar, precisa de um convite novo.</p>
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
          className="flex-1 rounded-lg bg-red-600 p-3 font-semibold text-white disabled:opacity-60"
        >
          {ehDono ? "Excluir" : "Sair"}
        </button>
        <button type="button" onClick={() => setConfirmando(false)} className="flex-1 rounded-lg bg-slate-700 p-3">
          Voltar
        </button>
      </div>
    </section>
  );
}
