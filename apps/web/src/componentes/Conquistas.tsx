import { useState } from "react";
import type { Meta } from "../api/financeiro";
import { useValoresOcultos } from "../api/usuario";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarNomeDoMes } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { Icone } from "./Icone";

export function evolucaoDasMetas(metas: Meta[]) {
  const meses = new Map<string, { nome: string; id: string; pagoCentavos: number }[]>();
  for (const meta of metas) {
    for (const { mes, pagoCentavos } of meta.aportesPorVencimento ?? []) {
      const itens = meses.get(mes) ?? [];
      if (pagoCentavos > 0) itens.push({ nome: meta.nome, id: meta.id, pagoCentavos });
      meses.set(mes, itens);
    }
  }
  return [...meses].sort(([a], [b]) => a.localeCompare(b)).map(([mes, itens]) => ({
    mes, itens, total: itens.reduce((soma, item) => soma + item.pagoCentavos, 0),
  }));
}

export function Conquistas({ metas }: { metas: Meta[] }) {
  const t = useTextos().conquistas;
  const [escolha, selecionar] = useState("");
  const ocultos = useValoresOcultos();
  if (ocultos) return null;
  const meses = evolucaoDasMetas(metas);
  const atual = meses.find(m => m.mes === escolha) ?? meses.at(-1);
  if (!atual) return null;
  const comAporte = meses.filter(m => m.total > 0).length;
  return (
    <details id="conquistas" className={"scroll-mt-20 " + classes.cartao}>
      <summary className="cursor-pointer font-semibold">{t.titulo}
        <span className="mt-1 block text-sm font-normal text-texto-suave">{t.frequencia(comAporte, meses.length)}</span>
      </summary>
      <div className="mt-4 grid gap-3">
        <div role="group" aria-label={t.periodo} className="grid grid-cols-4 gap-1">
          {meses.map(({ mes, total }) => (
            <button type="button" key={mes} aria-pressed={mes === atual.mes}
              aria-label={formatarNomeDoMes({ mes }) + ", " + (total ? t.com : t.sem)}
              onClick={() => selecionar(mes)}
              className={"grid min-h-16 justify-items-center gap-1 rounded-xl border py-2 text-sm font-semibold capitalize " +
                (mes === atual.mes ? "border-destaque bg-destaque-fundo text-destaque-claro" : "border-borda text-texto-suave")}>
              {formatarNomeDoMes({ mes }).slice(0, 3)}
              {total ? <Icone nome="confirmar" tamanho={18} /> : <span>—</span>}
            </button>
          ))}
        </div>
        <div aria-live="polite" aria-atomic="true" className="grid gap-2 text-sm">
          <strong className="capitalize">{formatarNomeDoMes(atual)}</strong>
          {atual.itens.map(item => (
            <div className="flex flex-wrap justify-between gap-1" key={item.id}>
              <span className="break-all">{item.nome}</span>
              <span className={classes.numero}>{formatarCentavos(item.pagoCentavos)}</span>
            </div>
          ))}
          {atual.total ? <strong className="flex flex-wrap justify-between gap-1 border-t border-borda pt-2">
            {t.total}<span className={classes.numero}>{formatarCentavos(atual.total)}</span>
          </strong> : <p>{t.sem}</p>}
        </div>
        <p className={classes.ajudaDoCampo}>{t.criterio}</p>
      </div>
    </details>
  );
}
