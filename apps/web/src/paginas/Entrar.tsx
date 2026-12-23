import { useState, type FormEvent } from "react";
import { ErroDaApi } from "../api/cliente";
import { useEntrar } from "../api/usuario";

export function Entrar() {
  const entrar = useEntrar();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    entrar.mutate({ email: email.trim().toLowerCase(), senha });
  }

  const mensagemDeErro = entrar.error instanceof ErroDaApi ? entrar.error.message : entrar.error ? "Erro inesperado." : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-bold">Finance Board</h1>
      <form onSubmit={aoEnviar} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm">
          E-mail
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(evento) => setEmail(evento.target.value)}
            className="rounded-lg bg-slate-800 p-3 text-base text-slate-100 outline-none focus:ring-2 focus:ring-sky-400"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Senha
          <input
            type="password"
            autoComplete="current-password"
            required
            value={senha}
            onChange={(evento) => setSenha(evento.target.value)}
            className="rounded-lg bg-slate-800 p-3 text-base text-slate-100 outline-none focus:ring-2 focus:ring-sky-400"
          />
        </label>
        {mensagemDeErro && (
          <p role="alert" className="rounded-lg bg-red-950 p-3 text-sm text-red-200">
            {mensagemDeErro}
          </p>
        )}
        <button
          type="submit"
          disabled={entrar.isPending}
          className="rounded-lg bg-sky-500 p-3 font-semibold text-slate-950 disabled:opacity-60"
        >
          {entrar.isPending ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </main>
  );
}
