import { useRef, useState, type FormEvent } from "react";
import {
  useCategorias,
  useContas,
  useCriarFixo,
  useCriarLancamento,
  useEstornarUltimoPagamento,
  useExcluirFixo,
  useExcluirLancamento,
  usePagarLancamento,
} from "../api/financeiro";
import type { Lancamento } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { obterHojeNoFuso, obterMesDaData, somarDias } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";

const QUANTIDADE_DE_CATEGORIAS_RAPIDAS = 6;

export function FolhaDeLancar({ aoFechar }: { aoFechar: () => void }) {
  const { familia, mostrarAviso } = useFamiliaAtual();
  const categorias = useCategorias({ familiaId: familia.id });
  const contas = useContas({ familiaId: familia.id });
  const criar = useCriarLancamento({ familiaId: familia.id });
  const criarFixo = useCriarFixo({ familiaId: familia.id });
  const excluirFixo = useExcluirFixo({ familiaId: familia.id });
  const pagar = usePagarLancamento({ familiaId: familia.id });
  const estornar = useEstornarUltimoPagamento({ familiaId: familia.id });
  const excluir = useExcluirLancamento({ familiaId: familia.id });

  const hoje = obterHojeNoFuso({ fuso: familia.fuso });
  const chaveDaCriacao = useRef<{ assinatura: string; chave: string } | null>(null);
  const [chaveDoPagamento] = useState(() => crypto.randomUUID());
  const [tipo, setTipo] = useState<"despesa" | "entrada">("despesa");
  const [centavos, setCentavos] = useState(0);
  const [titulo, setTitulo] = useState("");
  const [categoriaId, setCategoriaId] = useState<string | undefined>(undefined);
  const [contaId, setContaId] = useState("");
  const [vencimento, setVencimento] = useState(hoje);
  const [outraData, setOutraData] = useState(false);
  const [jaPago, setJaPago] = useState(false);
  const [repeteTodoMes, setRepeteTodoMes] = useState(false);
  const [valorEstimado, setValorEstimado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [lancamentoCriado, setLancamentoCriado] = useState<Lancamento | null>(null);

  const categoriasDoTipo = (categorias.data ?? []).filter((categoria) => categoria.tipo === tipo && !categoria.sistema);
  const ocupado = criar.isPending || pagar.isPending || criarFixo.isPending;
  const faltaNomeDoFixo = repeteTodoMes && !titulo.trim();

  function trocarTipo(novoTipo: "despesa" | "entrada") {
    setTipo(novoTipo);
    setCategoriaId(undefined);
  }

  async function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    setErro(null);
    try {
      if (repeteTodoMes) {
        await salvarComoFixo();
        return;
      }
      const dados = {
        tipo,
        titulo: titulo.trim() || undefined,
        valorCentavos: centavos,
        vencimento,
        categoriaId,
        contaId: contaId || undefined,
      };
      const assinatura = JSON.stringify(dados);
      if (chaveDaCriacao.current?.assinatura !== assinatura) chaveDaCriacao.current = { assinatura, chave: crypto.randomUUID() };
      const lancamento = lancamentoCriado ?? (await criar.mutateAsync({ dados, chaveDeIdempotencia: chaveDaCriacao.current.chave }));
      setLancamentoCriado(lancamento);
      if (jaPago) await pagar.mutateAsync({ lancamentoId: lancamento.id, data: hoje, contaId: contaId || undefined, chaveDeIdempotencia: chaveDoPagamento });
      const podeDesfazer = familia.papel === "dono";
      mostrarAviso({
        texto: `${tipo === "entrada" ? "Entrada" : "Gasto"} de ${formatarCentavos(centavos)} lançado`,
        aoDesfazer: podeDesfazer
          ? async () => {
              if (jaPago) await estornar.mutateAsync({ lancamentoId: lancamento.id, data: hoje });
              await excluir.mutateAsync({ lancamentoId: lancamento.id });
            }
          : undefined,
      });
      aoFechar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Não foi possível lançar.");
    }
  }

  async function salvarComoFixo() {
    const dados = {
      tipo,
      titulo: titulo.trim(),
      valorCentavos: centavos,
      valorEstimado,
      categoriaId,
      contaId: contaId || undefined,
      diaDoVencimento: Number(vencimento.slice(8)),
      primeiroMes: obterMesDaData({ data: vencimento }),
    };
    const assinatura = JSON.stringify(dados);
    if (chaveDaCriacao.current?.assinatura !== assinatura) chaveDaCriacao.current = { assinatura, chave: crypto.randomUUID() };
    const fixo = await criarFixo.mutateAsync({ dados, chaveDeIdempotencia: chaveDaCriacao.current.chave });
    mostrarAviso({
      texto: `${tipo === "entrada" ? "Entrada fixa" : "Conta fixa"} cadastrada para todo dia ${dados.diaDoVencimento}`,
      aoDesfazer: familia.papel === "dono" ? () => excluirFixo.mutateAsync({ fixoId: fixo.id }) : undefined,
    });
    aoFechar();
  }
  return (
    <div className="fixed inset-0 z-30 flex items-end bg-black/60" onClick={aoFechar}>
      <form
        onSubmit={aoSalvar}
        onClick={(evento) => evento.stopPropagation()}
        className="mx-auto flex max-h-[92dvh] w-full max-w-xl flex-col gap-4 overflow-y-auto rounded-t-2xl bg-slate-900 p-4 pb-8"
      >
        <fieldset disabled={lancamentoCriado !== null} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
        <div className="flex rounded-xl bg-slate-800 p-1 text-sm font-semibold">
          {(["despesa", "entrada"] as const).map((opcao) => (
            <button
              key={opcao}
              type="button"
              onClick={() => trocarTipo(opcao)}
              className={`flex-1 rounded-lg py-2 ${tipo === opcao ? "bg-slate-950 text-sky-300" : "text-slate-400"}`}
            >
              {opcao === "despesa" ? "Gasto" : "Entrada"}
            </button>
          ))}
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-xl text-slate-400">R$</span>
          <CampoDeValor centavos={centavos} aoMudar={setCentavos} tamanho="grande" />
        </div>

        <div className="flex flex-wrap gap-2">
          {categoriasDoTipo.slice(0, QUANTIDADE_DE_CATEGORIAS_RAPIDAS).map((categoria) => (
            <button
              key={categoria.id}
              type="button"
              onClick={() => setCategoriaId(categoriaId === categoria.id ? undefined : categoria.id)}
              className={`rounded-full px-3 py-1.5 text-sm ${categoriaId === categoria.id ? "bg-sky-500 text-slate-950" : "bg-slate-800"}`}
            >
              {categoria.nome}
            </button>
          ))}
          {categoriasDoTipo.length > QUANTIDADE_DE_CATEGORIAS_RAPIDAS && (
            <select
              aria-label="Mais categorias"
              value={categoriasDoTipo.slice(0, QUANTIDADE_DE_CATEGORIAS_RAPIDAS).some((c) => c.id === categoriaId) ? "" : (categoriaId ?? "")}
              onChange={(evento) => setCategoriaId(evento.target.value || undefined)}
              className="rounded-full bg-slate-800 px-3 py-1.5 text-sm"
            >
              <option value="">Mais categorias</option>
              {categoriasDoTipo.slice(QUANTIDADE_DE_CATEGORIAS_RAPIDAS).map((categoria) => (
                <option key={categoria.id} value={categoria.id}>
                  {categoria.nome}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          {[
            { rotulo: "Hoje", data: hoje },
            { rotulo: "Amanhã", data: somarDias({ data: hoje, dias: 1 }) },
          ].map((opcao) => (
            <button
              key={opcao.rotulo}
              type="button"
              onClick={() => {
                setVencimento(opcao.data);
                setOutraData(false);
              }}
              className={`rounded-full px-3 py-1.5 ${!outraData && vencimento === opcao.data ? "bg-sky-500 text-slate-950" : "bg-slate-800"}`}
            >
              {opcao.rotulo}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOutraData(true)}
            className={`rounded-full px-3 py-1.5 ${outraData ? "bg-sky-500 text-slate-950" : "bg-slate-800"}`}
          >
            Outra data
          </button>
          {outraData && (
            <input
              type="date"
              value={vencimento}
              onChange={(evento) => setVencimento(evento.target.value)}
              aria-label="Vencimento"
              className="rounded-lg bg-slate-800 p-2"
            />
          )}
        </div>

        <div className="flex gap-2">
          <input
            value={titulo}
            onChange={(evento) => setTitulo(evento.target.value)}
            maxLength={120}
            placeholder={repeteTodoMes ? "Nome da conta fixa" : "Descrição (opcional)"}
            className="min-w-0 flex-1 rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 focus:ring-sky-400"
          />
          {(contas.data?.length ?? 0) > 0 && (
            <select
              aria-label="Conta"
              value={contaId}
              onChange={(evento) => setContaId(evento.target.value)}
              className="rounded-lg bg-slate-800 p-3"
            >
              <option value="">Sem conta</option>
              {contas.data?.map((conta) => (
                <option key={conta.id} value={conta.id}>
                  {conta.nome}
                </option>
              ))}
            </select>
          )}
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={repeteTodoMes}
            onChange={(evento) => {
              setRepeteTodoMes(evento.target.checked);
              setJaPago(false);
            }}
          />
          {repeteTodoMes ? `Repete todo mês, todo dia ${Number(vencimento.slice(8))}` : "Repete todo mês"}
        </label>
        {repeteTodoMes ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={valorEstimado} onChange={(evento) => setValorEstimado(evento.target.checked)} />
            O valor muda todo mês (você confirma ao pagar)
          </label>
        ) : (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={jaPago} onChange={(evento) => setJaPago(evento.target.checked)} />
            {tipo === "entrada" ? "Já recebi" : "Já paguei"}
          </label>
        )}
        </fieldset>
        {erro && (
          <p role="alert" className="rounded-lg bg-red-950 p-3 text-sm text-red-200">
            {erro}
          </p>
        )}

        <button
          type="submit"
          disabled={ocupado || centavos <= 0 || faltaNomeDoFixo}
          className="rounded-xl bg-sky-500 p-3 text-base font-semibold text-slate-950 disabled:opacity-50"
        >
          {ocupado ? "Salvando..." : lancamentoCriado ? "Tentar pagar de novo" : "Salvar"}
        </button>
      </form>
    </div>
  );
}
