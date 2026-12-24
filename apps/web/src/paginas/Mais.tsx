import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useContas, useCriarConta } from "../api/financeiro";
import { useSair } from "../api/usuario";
import { CampoDeValor } from "../componentes/CampoDeValor";
import { useFamiliaAtual } from "../contexto/familia";
import { formatarCentavos } from "../utilidades/dinheiro";

const ROTULOS_DO_TIPO_DE_CONTA = { corrente: "Conta corrente", poupanca: "Poupança", carteira: "Carteira" } as const;

export function Mais() {
  const { familia } = useFamiliaAtual();
  const contas = useContas({ familiaId: familia.id });
  const criarConta = useCriarConta({ familiaId: familia.id });
  const sair = useSair();
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState<keyof typeof ROTULOS_DO_TIPO_DE_CONTA>("corrente");
  const [saldoInicialCentavos, setSaldoInicialCentavos] = useState(0);

  function aoCriarConta(evento: FormEvent) {
    evento.preventDefault();
    criarConta.mutate(
      { nome: nome.trim(), tipo, saldoInicialCentavos },
      {
        onSuccess: () => {
          setNome("");
          setSaldoInicialCentavos(0);
        },
      },
    );
  }

  return (
    <main className="flex flex-col gap-6 p-4">
      <header>
        <p className="text-sm text-slate-400">{familia.nome}</p>
        <h1 className="text-xl font-bold">Mais</h1>
      </header>

      <Link to="/familia" className="flex items-center justify-between rounded-xl bg-slate-800/70 p-3">
        <span>
          <span className="block font-semibold">Família</span>
          <span className="block text-xs text-slate-400">Membros, convites e troca de família</span>
        </span>
        <span className="text-slate-400">›</span>
      </Link>
      <Link to="/fixos" className="flex items-center justify-between rounded-xl bg-slate-800/70 p-3">
        <span>
          <span className="block font-semibold">Contas fixas</span>
          <span className="block text-xs text-slate-400">Aluguel, luz, água, internet, salário e o que se repete todo mês</span>
        </span>
        <span className="text-slate-400">›</span>
      </Link>
      <section>
        <h2 className="mb-2 font-semibold">Contas bancárias</h2>
        {contas.data && contas.data.length === 0 && <p className="text-sm text-slate-400">Nenhuma conta cadastrada.</p>}
        <ul className="flex flex-col gap-2">
          {contas.data?.map((conta) => (
            <li key={conta.id} className="flex items-center justify-between rounded-xl bg-slate-800/70 p-3">
              <span>
                {conta.nome}
                <span className="block text-xs text-slate-400">{ROTULOS_DO_TIPO_DE_CONTA[conta.tipo]}</span>
              </span>
              <span className="font-semibold">{formatarCentavos(conta.saldoCentavos)}</span>
            </li>
          ))}
        </ul>

        {familia.papel !== "leitor" && (
          <form onSubmit={aoCriarConta} className="mt-3 flex flex-col gap-3 rounded-xl bg-slate-800/40 p-3">
            <input
              value={nome}
              onChange={(evento) => setNome(evento.target.value)}
              maxLength={60}
              required
              placeholder="Nome da conta"
              className="rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 focus:ring-sky-400"
            />
            <div className="flex gap-2">
              <select
                aria-label="Tipo da conta"
                value={tipo}
                onChange={(evento) => setTipo(evento.target.value as keyof typeof ROTULOS_DO_TIPO_DE_CONTA)}
                className="rounded-lg bg-slate-800 p-3"
              >
                {Object.entries(ROTULOS_DO_TIPO_DE_CONTA).map(([valor, rotulo]) => (
                  <option key={valor} value={valor}>
                    {rotulo}
                  </option>
                ))}
              </select>
              <div className="flex-1">
                <CampoDeValor centavos={saldoInicialCentavos} aoMudar={setSaldoInicialCentavos} tamanho="normal" />
              </div>
            </div>
            <p className="text-xs text-slate-400">O valor acima é o saldo atual da conta.</p>
            {criarConta.error && (
              <p role="alert" className="text-sm text-red-300">
                {criarConta.error.message}
              </p>
            )}
            <button type="submit" disabled={criarConta.isPending || !nome.trim()} className="rounded-lg bg-sky-500 p-3 font-semibold text-slate-950 disabled:opacity-60">
              {criarConta.isPending ? "Salvando..." : "Adicionar conta"}
            </button>
          </form>
        )}
      </section>

      <section>
        <button type="button" onClick={() => sair.mutate()} disabled={sair.isPending} className="w-full rounded-lg bg-slate-800 p-3 disabled:opacity-60">
          Sair
        </button>
      </section>
    </main>
  );
}
