import { useState, type FormEvent } from "react";
import { useCriarFamilia, type Familia } from "../api/financeiro";

export function CriarFamilia({ aoCriar }: { aoCriar: (familia: Familia) => void }) {
  const criar = useCriarFamilia();
  const [nome, setNome] = useState("Casa");

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    criar.mutate({ nome: nome.trim(), fuso: Intl.DateTimeFormat().resolvedOptions().timeZone }, { onSuccess: aoCriar });
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Vamos começar</h1>
        <p className="mt-2 text-slate-400">Crie o espaço onde ficam suas contas e lançamentos. Você pode convidar outras pessoas depois.</p>
      </div>
      <form onSubmit={aoEnviar} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm">
          Nome
          <input
            value={nome}
            onChange={(evento) => setNome(evento.target.value)}
            maxLength={60}
            required
            className="rounded-lg bg-slate-800 p-3 text-base outline-none focus:ring-2 focus:ring-sky-400"
          />
        </label>
        {criar.error && (
          <p role="alert" className="rounded-lg bg-red-950 p-3 text-sm text-red-200">
            {criar.error.message}
          </p>
        )}
        <button type="submit" disabled={criar.isPending || !nome.trim()} className="rounded-lg bg-sky-500 p-3 font-semibold text-slate-950 disabled:opacity-60">
          {criar.isPending ? "Criando..." : "Criar"}
        </button>
      </form>
    </main>
  );
}
