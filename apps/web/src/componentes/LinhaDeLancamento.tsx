import { useRef, useState } from "react";
import {
  useAdiarLancamento,
  useEstornarUltimoPagamento,
  useExcluirLancamento,
  usePagarLancamento,
  type Categoria,
  type Lancamento,
} from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { formatarDataCurta, obterHojeNoFuso, somarDias } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";

export function LinhaDeLancamento({ lancamento, categorias }: { lancamento: Lancamento; categorias: Categoria[] }) {
  const { familia, mostrarAviso } = useFamiliaAtual();
  const pagar = usePagarLancamento({ familiaId: familia.id });
  const estornar = useEstornarUltimoPagamento({ familiaId: familia.id });
  const adiar = useAdiarLancamento({ familiaId: familia.id });
  const excluir = useExcluirLancamento({ familiaId: familia.id });
  const [aberta, setAberta] = useState(false);
  const chaveDoPagamento = useRef(crypto.randomUUID());
  const podeEscrever = familia.papel !== "leitor";
  const [confirmandoValor, setConfirmandoValor] = useState(false);
  const [valorReal, setValorReal] = useState(lancamento.valorCentavos);
  const [novoVencimento, setNovoVencimento] = useState(somarDias({ data: obterHojeNoFuso({ fuso: familia.fuso }), dias: 1 }));

  const hoje = obterHojeNoFuso({ fuso: familia.fuso });
  const nomeDaCategoria = categorias.find((categoria) => categoria.id === lancamento.categoriaId)?.nome ?? "Sem categoria";
  const ehEntrada = lancamento.tipo === "entrada";
  const situacao = obterSituacao({ lancamento, hoje });
  const ocupado = pagar.isPending || estornar.isPending || adiar.isPending || excluir.isPending;

  async function executar(acao: () => Promise<unknown>) {
    try {
      await acao();
      setAberta(false);
    } catch (erro) {
      mostrarAviso({ texto: erro instanceof Error ? erro.message : "Não foi possível concluir a ação." });
    }
  }

  return (
    <li className="rounded-xl bg-slate-800/70">
      <button type="button" onClick={() => setAberta((valor) => !valor)} className="flex w-full items-center justify-between gap-3 p-3 text-left">
        <span className="min-w-0">
          <span className="block truncate font-medium">{lancamento.titulo ?? nomeDaCategoria}</span>
          <span className="block text-xs text-slate-400">
            {formatarDataCurta({ data: lancamento.vencimento })} · {nomeDaCategoria}
            {lancamento.fixoId && " · fixa"}
            {lancamento.valorEstimado && " · valor aproximado"}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block font-semibold ${ehEntrada ? "text-emerald-300" : "text-slate-100"}`}>
            {ehEntrada ? "+" : "-"} {formatarCentavos(lancamento.valorCentavos)}
          </span>
          <span className={`block text-xs ${situacao.classe}`}>{situacao.texto}</span>
        </span>
      </button>

      {aberta && podeEscrever && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-700 p-3">
          {!lancamento.quitado && confirmandoValor && (
            <span className="flex w-full items-center gap-2">
              <span className="text-sm text-slate-400">Valor real</span>
              <span className="flex-1">
                <CampoDeValor centavos={valorReal} aoMudar={setValorReal} tamanho="normal" />
              </span>
            </span>
          )}
          {!lancamento.quitado && (
            <button
              type="button"
              disabled={ocupado || (confirmandoValor && valorReal <= 0)}
              onClick={() => {
                if (lancamento.valorEstimado && !confirmandoValor) {
                  setValorReal(lancamento.valorCentavos);
                  setConfirmandoValor(true);
                  return;
                }
                executar(async () => {
                  await pagar.mutateAsync({
                    lancamentoId: lancamento.id,
                    data: hoje,
                    valorReal: confirmandoValor ? valorReal : undefined,
                    chaveDeIdempotencia: chaveDoPagamento.current,
                  });
                  chaveDoPagamento.current = crypto.randomUUID();
                  setConfirmandoValor(false);
                });
              }}
              className="rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60"
            >
              {confirmandoValor ? `${ehEntrada ? "Receber" : "Pagar"} ${formatarCentavos(valorReal)}` : ehEntrada ? "Receber" : "Pagar"}
            </button>
          )}
          {confirmandoValor && (
            <button type="button" onClick={() => setConfirmandoValor(false)} className="rounded-lg bg-slate-700 px-3 py-2 text-sm">
              Cancelar
            </button>
          )}
          {lancamento.pagoCentavos > 0 && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() =>
                executar(async () => {
                  await estornar.mutateAsync({ lancamentoId: lancamento.id, data: hoje });
                  chaveDoPagamento.current = crypto.randomUUID();
                })
              }
              className="rounded-lg bg-slate-700 px-3 py-2 text-sm disabled:opacity-60"
            >
              Estornar
            </button>
          )}
          {!lancamento.quitado && (
            <span className="flex items-center gap-2">
              <input
                type="date"
                value={novoVencimento}
                onChange={(evento) => setNovoVencimento(evento.target.value)}
                aria-label="Novo vencimento"
                className="rounded-lg bg-slate-900 p-2 text-sm"
              />
              <button
                type="button"
                disabled={ocupado || !novoVencimento}
                onClick={() => executar(() => adiar.mutateAsync({ lancamentoId: lancamento.id, vencimento: novoVencimento }))}
                className="rounded-lg bg-slate-700 px-3 py-2 text-sm disabled:opacity-60"
              >
                Adiar
              </button>
            </span>
          )}
          {familia.papel === "dono" && lancamento.pagoCentavos === 0 && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => executar(() => excluir.mutateAsync({ lancamentoId: lancamento.id }))}
              className="rounded-lg bg-red-950 px-3 py-2 text-sm text-red-200 disabled:opacity-60"
            >
              Excluir
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function obterSituacao({ lancamento, hoje }: { lancamento: Lancamento; hoje: string }): { texto: string; classe: string } {
  if (lancamento.quitado) return { texto: lancamento.tipo === "entrada" ? "Recebido" : "Pago", classe: "text-emerald-300" };
  if (lancamento.pagoCentavos > 0) return { texto: `Parcial, falta ${formatarCentavos(lancamento.abertoCentavos)}`, classe: "text-amber-300" };
  if (lancamento.vencimento < hoje) return { texto: "Vencido", classe: "text-red-300" };
  if (lancamento.vencimento === hoje) return { texto: "Vence hoje", classe: "text-amber-300" };
  return { texto: "Em aberto", classe: "text-slate-400" };
}
