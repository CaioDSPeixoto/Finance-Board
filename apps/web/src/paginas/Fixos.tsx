import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import {
  useCategorias,
  useContas,
  useCriarFixo,
  useEditarFixo,
  useExcluirFixo,
  useFixos,
  useMudarSituacaoDoFixo,
  type Categoria,
  type Fixo,
} from "../api/financeiro";
import { CampoDeValor } from "../componentes/CampoDeValor";
import { useFamiliaAtual } from "../contexto/familia";
import { formatarNomeDoMes, obterHojeNoFuso, obterMesDaData } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";

const ROTULOS_DA_SITUACAO = { ativo: "", pausado: "Pausada", encerrado: "Encerrada" } as const;
const PADRAO_DE_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

export function Fixos() {
  const { familia } = useFamiliaAtual();
  const fixos = useFixos({ familiaId: familia.id });
  const categorias = useCategorias({ familiaId: familia.id });
  const [formularioAberto, setFormularioAberto] = useState(false);
  const podeEscrever = familia.papel !== "leitor";
  const lista = fixos.data ?? [];
  const ativos = lista.filter((fixo) => fixo.situacao === "ativo");
  const totalQueSai = ativos.filter((fixo) => fixo.tipo === "despesa").reduce((total, fixo) => total + fixo.valorCentavos, 0);
  const totalQueEntra = ativos.filter((fixo) => fixo.tipo === "entrada").reduce((total, fixo) => total + fixo.valorCentavos, 0);

  return (
    <main className="flex flex-col gap-6 p-4">
      <header className="flex items-center justify-between">
        <div>
          <Link to="/mais" className="text-sm text-slate-400">
            ← Mais
          </Link>
          <h1 className="text-xl font-bold">Contas fixas</h1>
        </div>
        {podeEscrever && !formularioAberto && (
          <button type="button" onClick={() => setFormularioAberto(true)} className="rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-slate-950">
            Adicionar
          </button>
        )}
      </header>

      {fixos.data && (

        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-800/70 p-3">
            <p className="text-xs text-slate-400">Sai todo mês</p>
            <p className="text-lg font-semibold">{formatarCentavos(totalQueSai)}</p>
          </div>
          <div className="rounded-xl bg-slate-800/70 p-3">
            <p className="text-xs text-slate-400">Entra todo mês</p>
            <p className="text-lg font-semibold text-emerald-300">{formatarCentavos(totalQueEntra)}</p>
          </div>
        </section>

      )}

      {formularioAberto && <FormularioDeFixo aoTerminar={() => setFormularioAberto(false)} />}

      {fixos.isPending && <p className="text-sm text-slate-400">Carregando...</p>}
      {fixos.isError && (
        <p role="alert" className="rounded-lg bg-red-950 p-3 text-sm text-red-200">
          Não foi possível carregar as contas fixas. {fixos.error.message}
        </p>
      )}
      {fixos.data && lista.length === 0 && !formularioAberto && (
        <p className="text-sm text-slate-400">Nenhuma conta fixa ainda. Cadastre aluguel, luz, água, internet, salário e o que mais se repete todo mês.</p>
      )}

      <ListaDeFixos titulo="Gastos fixos" fixos={lista.filter((fixo) => fixo.tipo === "despesa")} categorias={categorias.data ?? []} />
      <ListaDeFixos titulo="Entradas fixas" fixos={lista.filter((fixo) => fixo.tipo === "entrada")} categorias={categorias.data ?? []} />
    </main>
  );
}

function ListaDeFixos({ titulo, fixos, categorias }: { titulo: string; fixos: Fixo[]; categorias: Categoria[] }) {
  if (fixos.length === 0) return null;
  return (
    <section>
      <h2 className="mb-2 font-semibold">{titulo}</h2>
      <ul className="flex flex-col gap-2">
        {fixos.map((fixo) => (
          <ItemDeFixo key={fixo.id} fixo={fixo} categorias={categorias} />
        ))}
      </ul>
    </section>
  );
}

function ItemDeFixo({ fixo, categorias }: { fixo: Fixo; categorias: Categoria[] }) {
  const { familia, mostrarAviso } = useFamiliaAtual();
  const editar = useEditarFixo({ familiaId: familia.id });
  const mudarSituacao = useMudarSituacaoDoFixo({ familiaId: familia.id });
  const excluir = useExcluirFixo({ familiaId: familia.id });
  const [aberto, setAberto] = useState(false);
  const [confirmando, setConfirmando] = useState<"encerrar" | "excluir" | null>(null);
  const [valorCentavos, setValorCentavos] = useState(fixo.valorCentavos);
  const [dia, setDia] = useState(fixo.diaDoVencimento);
  const mesAtual = obterMesDaData({ data: obterHojeNoFuso({ fuso: familia.fuso }) });
  const nomeDaCategoria = categorias.find((categoria) => categoria.id === fixo.categoriaId)?.nome ?? "Sem categoria";
  const ocupado = editar.isPending || mudarSituacao.isPending || excluir.isPending;
  const encerrado = fixo.situacao === "encerrado";
  const encerraEm = fixo.ultimoMes && !encerrado ? fixo.ultimoMes : null;
  const mudouAlgo = valorCentavos !== fixo.valorCentavos || dia !== fixo.diaDoVencimento;
  const podeEscrever = familia.papel !== "leitor";

  function aoFalhar(erro: Error) {
    mostrarAviso({ texto: erro.message });
  }

  function alternarDetalhes() {
    if (!aberto) {
      setValorCentavos(fixo.valorCentavos);
      setDia(fixo.diaDoVencimento);
    }
    setConfirmando(null);
    setAberto(!aberto);
  }

  function salvarAlteracoes() {
    editar.mutate(
      {
        fixoId: fixo.id,
        alteracoes: {
          ...(valorCentavos !== fixo.valorCentavos ? { valorCentavos } : {}),
          ...(dia !== fixo.diaDoVencimento ? { diaDoVencimento: dia } : {}),
        },
      },
      { onSuccess: () => setAberto(false), onError: aoFalhar },
    );
  }

  return (
    <li className="rounded-xl bg-slate-800/70">
      <button type="button" onClick={alternarDetalhes} className="flex w-full items-center justify-between gap-3 p-3 text-left">
        <span className="min-w-0">
          <span className="block truncate font-medium">{fixo.titulo}</span>
          <span className="block text-xs text-slate-400">
            Todo dia {fixo.diaDoVencimento} · {nomeDaCategoria}
            {ROTULOS_DA_SITUACAO[fixo.situacao] && ` · ${ROTULOS_DA_SITUACAO[fixo.situacao]}`}
            {encerraEm && ` · Encerra em ${formatarNomeDoMes({ mes: encerraEm })}`}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block font-semibold ${fixo.situacao === "ativo" ? "" : "text-slate-500"}`}>{formatarCentavos(fixo.valorCentavos)}</span>
          {fixo.valorEstimado && <span className="block text-xs text-slate-400">valor aproximado</span>}
        </span>
      </button>
      {aberto && podeEscrever && encerrado && (
        <div className="flex flex-wrap gap-2 border-t border-slate-700 p-3 text-sm">
          <button
            type="button"
            disabled={ocupado}
            onClick={() => mudarSituacao.mutate({ fixoId: fixo.id, acao: "reabertura" }, { onError: aoFalhar })}
            className="rounded-lg bg-sky-500 px-3 py-2 font-semibold text-slate-950 disabled:opacity-60"
          >
            Reabrir
          </button>
        </div>
      )}
      {aberto && podeEscrever && !encerrado && (
        <div className="flex flex-col gap-3 border-t border-slate-700 p-3 text-sm">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <CampoDeValor centavos={valorCentavos} aoMudar={setValorCentavos} tamanho="normal" />
            </div>
            <label className="flex items-center gap-1">
              Dia
              <input
                type="number"
                min={1}
                max={31}
                value={dia}
                onChange={(evento) => setDia(Number(evento.target.value))}
                className="w-16 rounded-lg bg-slate-900 p-2"
              />
            </label>
          </div>
          <p className="text-xs text-slate-400">A mudança vale deste mês em diante, só para as contas ainda não pagas.</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={ocupado || !mudouAlgo || valorCentavos <= 0 || dia < 1 || dia > 31}
              onClick={salvarAlteracoes}
              className="rounded-lg bg-sky-500 px-3 py-2 font-semibold text-slate-950 disabled:opacity-60"
            >
              Salvar
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => mudarSituacao.mutate({ fixoId: fixo.id, acao: fixo.situacao === "pausado" ? "retomada" : "pausa" }, { onError: aoFalhar })}
              className="rounded-lg bg-slate-700 px-3 py-2 disabled:opacity-60"
            >
              {fixo.situacao === "pausado" ? "Retomar" : "Pausar"}
            </button>
          </div>
          {confirmando === null ? (
            <div className="flex flex-wrap gap-2 border-t border-slate-700 pt-3">
              {encerraEm ? (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => mudarSituacao.mutate({ fixoId: fixo.id, acao: "reabertura" }, { onError: aoFalhar })}
                  className="rounded-lg bg-slate-800 px-3 py-2 text-sky-300 disabled:opacity-60"
                >
                  Desfazer encerramento
                </button>
              ) : (
                <button type="button" disabled={ocupado} onClick={() => setConfirmando("encerrar")} className="rounded-lg bg-slate-800 px-3 py-2 text-red-200 disabled:opacity-60">
                  Encerrar depois deste mês
                </button>
              )}
              {familia.papel === "dono" && (
                <button type="button" disabled={ocupado} onClick={() => setConfirmando("excluir")} className="rounded-lg bg-slate-800 px-3 py-2 text-red-200 disabled:opacity-60">
                  Excluir
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-2 rounded-lg bg-red-950/60 p-3">
              <p className="text-red-100">
                {confirmando === "encerrar"
                  ? "As contas a partir do mês que vem, ainda não pagas, saem da lista. Você pode reabrir depois."
                  : "O fixo e todas as contas dele ainda não pagas saem da lista. As já pagas ficam."}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() =>
                    confirmando === "encerrar"
                      ? mudarSituacao.mutate({ fixoId: fixo.id, acao: "encerramento", ultimoMes: mesAtual }, { onError: aoFalhar, onSuccess: () => setConfirmando(null) })
                      : excluir.mutate({ fixoId: fixo.id }, { onError: aoFalhar })
                  }
                  className="flex-1 rounded-lg bg-red-600 px-3 py-2 font-semibold text-white disabled:opacity-60"
                >
                  {confirmando === "encerrar" ? "Encerrar" : "Excluir"}
                </button>
                <button type="button" onClick={() => setConfirmando(null)} className="flex-1 rounded-lg bg-slate-700 px-3 py-2">
                  Voltar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function FormularioDeFixo({ aoTerminar }: { aoTerminar: () => void }) {
  const { familia } = useFamiliaAtual();
  const categorias = useCategorias({ familiaId: familia.id });
  const contas = useContas({ familiaId: familia.id });
  const criar = useCriarFixo({ familiaId: familia.id });
  const mesAtual = obterMesDaData({ data: obterHojeNoFuso({ fuso: familia.fuso }) });
  const chaveDaCriacao = useRef<{ assinatura: string; chave: string } | null>(null);
  const [tipo, setTipo] = useState<"despesa" | "entrada">("despesa");
  const [titulo, setTitulo] = useState("");
  const [valorCentavos, setValorCentavos] = useState(0);
  const [valorEstimado, setValorEstimado] = useState(false);
  const [categoriaId, setCategoriaId] = useState("");
  const [contaId, setContaId] = useState("");
  const [dia, setDia] = useState(10);
  const [primeiroMes, setPrimeiroMes] = useState(mesAtual);
  const categoriasDoTipo = (categorias.data ?? []).filter((categoria) => categoria.tipo === tipo && !categoria.sistema);

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    const dados = {
      tipo,
      titulo: titulo.trim(),
      valorCentavos,
      valorEstimado,
      categoriaId: categoriaId || undefined,
      contaId: contaId || undefined,
      diaDoVencimento: dia,
      primeiroMes,
    };
    const assinatura = JSON.stringify(dados);
    if (chaveDaCriacao.current?.assinatura !== assinatura) chaveDaCriacao.current = { assinatura, chave: crypto.randomUUID() };
    criar.mutate({ dados, chaveDeIdempotencia: chaveDaCriacao.current.chave }, { onSuccess: aoTerminar });
  }

  return (
    <form onSubmit={aoSalvar} className="flex flex-col gap-3 rounded-xl bg-slate-800/40 p-3">
      <div className="flex rounded-xl bg-slate-800 p-1 text-sm font-semibold">
        {(["despesa", "entrada"] as const).map((opcao) => (
          <button
            key={opcao}
            type="button"
            onClick={() => {
              setTipo(opcao);
              setCategoriaId("");
            }}
            className={`flex-1 rounded-lg py-2 ${tipo === opcao ? "bg-slate-950 text-sky-300" : "text-slate-400"}`}
          >
            {opcao === "despesa" ? "Gasto" : "Entrada"}
          </button>
        ))}
      </div>
      <input
        value={titulo}
        onChange={(evento) => setTitulo(evento.target.value)}
        maxLength={120}
        required
        placeholder={tipo === "despesa" ? "Nome (ex.: aluguel, luz, internet)" : "Nome (ex.: salário)"}
        className="rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 focus:ring-sky-400"
      />
      <CampoDeValor centavos={valorCentavos} aoMudar={setValorCentavos} tamanho="normal" />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={valorEstimado} onChange={(evento) => setValorEstimado(evento.target.checked)} />
        O valor muda todo mês (você confirma ao pagar)
      </label>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Categoria" value={categoriaId} onChange={(evento) => setCategoriaId(evento.target.value)} className="rounded-lg bg-slate-800 p-3">
          <option value="">Sem categoria</option>
          {categoriasDoTipo.map((categoria) => (
            <option key={categoria.id} value={categoria.id}>
              {categoria.nome}
            </option>
          ))}
        </select>
        {(contas.data?.length ?? 0) > 0 && (
          <select aria-label="Conta" value={contaId} onChange={(evento) => setContaId(evento.target.value)} className="rounded-lg bg-slate-800 p-3">
            <option value="">Sem conta</option>
            {contas.data?.map((conta) => (
              <option key={conta.id} value={conta.id}>
                {conta.nome}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          Vence todo dia
          <input
            type="number"
            min={1}
            max={31}
            value={dia}
            onChange={(evento) => setDia(Number(evento.target.value))}
            className="w-16 rounded-lg bg-slate-800 p-2"
          />
        </label>
        <label className="flex items-center gap-2">
          A partir de
          <input
            type="month"
            placeholder="AAAA-MM"
            value={primeiroMes}
            onChange={(evento) => setPrimeiroMes(evento.target.value)}
            className="rounded-lg bg-slate-800 p-2"
          />
        </label>
      </div>
      {criar.error && (
        <p role="alert" className="text-sm text-red-300">
          {criar.error.message}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={criar.isPending || !titulo.trim() || valorCentavos <= 0 || dia < 1 || dia > 31 || !PADRAO_DE_MES.test(primeiroMes)}
          className="flex-1 rounded-lg bg-sky-500 p-3 font-semibold text-slate-950 disabled:opacity-60"
        >
          {criar.isPending ? "Salvando..." : "Salvar"}
        </button>
        <button type="button" onClick={aoTerminar} className="rounded-lg bg-slate-800 px-4">
          Cancelar
        </button>
      </div>
    </form>
  );
}
