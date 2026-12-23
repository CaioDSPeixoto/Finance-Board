import { useCategorias, useResumo } from "../api/financeiro";
import { LinhaDeLancamento } from "../componentes/LinhaDeLancamento";
import { useFamiliaAtual } from "../contexto/familia";
import { formatarCentavos } from "../utilidades/dinheiro";

export function Inicio() {
  const { familia } = useFamiliaAtual();
  const resumo = useResumo({ familiaId: familia.id });
  const categorias = useCategorias({ familiaId: familia.id });

  if (resumo.isPending) return <p className="p-6 text-slate-400">Carregando...</p>;
  if (resumo.isError) return <p className="p-6 text-red-300">Não foi possível carregar o resumo. {resumo.error.message}</p>;

  const dados = resumo.data;
  const semContas = dados.contas.length === 0;

  return (
    <main className="flex flex-col gap-5 p-4">
      <header>
        <p className="text-sm text-slate-400">{familia.nome}</p>
        <h1 className="text-xl font-bold">Início</h1>
      </header>

      <section className="rounded-2xl bg-slate-800 p-4">
        <p className="text-sm text-slate-400">Saldo das contas</p>
        <p className="text-3xl font-bold">{formatarCentavos(dados.saldoTotalCentavos)}</p>
        {semContas && <p className="mt-2 text-sm text-slate-400">Cadastre suas contas em Mais para acompanhar o saldo.</p>}
      </section>

      <section className="grid grid-cols-3 gap-2 text-sm">
        <Cartao rotulo="Vencidos" valor={formatarCentavos(dados.vencidos.totalCentavos)} detalhe={`${dados.vencidos.quantidade} conta(s)`} alerta={dados.vencidos.quantidade > 0} />
        <Cartao rotulo="A pagar em 7 dias" valor={formatarCentavos(dados.aPagarNosProximosDiasCentavos)} detalhe="" alerta={false} />
        <Cartao rotulo="A receber em 7 dias" valor={formatarCentavos(dados.aReceberNosProximosDiasCentavos)} detalhe="" alerta={false} />
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Próximos vencimentos</h2>
        {dados.proximosVencimentos.length === 0 ? (
          <p className="text-sm text-slate-400">Nada vencendo nos próximos dias.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {dados.proximosVencimentos.map((lancamento) => (
              <LinhaDeLancamento key={lancamento.id} lancamento={lancamento} categorias={categorias.data ?? []} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function Cartao({ rotulo, valor, detalhe, alerta }: { rotulo: string; valor: string; detalhe: string; alerta: boolean }) {
  return (
    <div className={`rounded-xl p-3 ${alerta ? "bg-red-950" : "bg-slate-800"}`}>
      <p className="text-xs text-slate-400">{rotulo}</p>
      <p className="font-semibold">{valor}</p>
      {detalhe && <p className="text-xs text-slate-400">{detalhe}</p>}
    </div>
  );
}
