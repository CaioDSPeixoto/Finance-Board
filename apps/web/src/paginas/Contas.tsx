import { useState } from "react";
import { useCategorias, useLancamentos } from "../api/financeiro";
import { LinhaDeLancamento } from "../componentes/LinhaDeLancamento";
import { useFamiliaAtual } from "../contexto/familia";
import { deslocarMes, formatarNomeDoMes, obterHojeNoFuso, obterMesDaData } from "../utilidades/datas";

export function Contas() {
  const { familia } = useFamiliaAtual();
  const [mes, setMes] = useState(() => obterMesDaData({ data: obterHojeNoFuso({ fuso: familia.fuso }) }));
  const lancamentos = useLancamentos({ familiaId: familia.id, mes });
  const categorias = useCategorias({ familiaId: familia.id });

  const emAberto = (lancamentos.data ?? []).filter((lancamento) => !lancamento.quitado);
  const quitados = (lancamentos.data ?? []).filter((lancamento) => lancamento.quitado);

  return (
    <main className="flex flex-col gap-5 p-4">
      <header className="flex items-center justify-between">
        <button type="button" onClick={() => setMes(deslocarMes({ mes, deslocamento: -1 }))} aria-label="Mês anterior" className="rounded-lg bg-slate-800 px-3 py-2">
          ‹
        </button>
        <h1 className="text-lg font-bold capitalize">{formatarNomeDoMes({ mes })}</h1>
        <button type="button" onClick={() => setMes(deslocarMes({ mes, deslocamento: 1 }))} aria-label="Próximo mês" className="rounded-lg bg-slate-800 px-3 py-2">
          ›
        </button>
      </header>

      {lancamentos.isPending && <p className="text-slate-400">Carregando...</p>}
      {lancamentos.isError && <p className="text-red-300">Não foi possível carregar. {lancamentos.error.message}</p>}

      {lancamentos.data && (
        <>
          <Secao titulo="Em aberto" vazio="Nada em aberto neste mês.">
            {emAberto.map((lancamento) => (
              <LinhaDeLancamento key={lancamento.id} lancamento={lancamento} categorias={categorias.data ?? []} />
            ))}
          </Secao>
          <Secao titulo="Pagos e recebidos" vazio="Nada pago ainda neste mês.">
            {quitados.map((lancamento) => (
              <LinhaDeLancamento key={lancamento.id} lancamento={lancamento} categorias={categorias.data ?? []} />
            ))}
          </Secao>
        </>
      )}
    </main>
  );
}

function Secao({ titulo, vazio, children }: { titulo: string; vazio: string; children: React.ReactNode[] }) {
  return (
    <section>
      <h2 className="mb-2 font-semibold">{titulo}</h2>
      {children.length === 0 ? <p className="text-sm text-slate-400">{vazio}</p> : <ul className="flex flex-col gap-2">{children}</ul>}
    </section>
  );
}
