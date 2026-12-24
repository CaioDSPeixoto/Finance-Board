import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { ErroDaApi } from "../api/cliente";
import { useAceitarConvite, useCadastrar, useConsultaDeConvite, useEntrar, useSair, type Usuario } from "../api/usuario";
import { guardarFamiliaEscolhida } from "../utilidades/familiaEscolhida";

const ROTULOS_DO_PAPEL = { editor: "editor (lança, edita e paga)", leitor: "leitor (só vê)" } as const;
const CODIGO_DE_QUEM_JA_E_MEMBRO = "ja_e_membro";
const CODIGO_DE_CONTA_CRIADA_SEM_SESSAO = "conta_criada_sem_sessao";
const TAMANHO_MINIMO_DA_SENHA = 8;

export function Convite({ usuario }: { usuario: Usuario | null }) {
  const { codigo = "" } = useParams();
  const navegar = useNavigate();
  const consulta = useConsultaDeConvite({ codigo });
  const aceitar = useAceitarConvite();
  const entrar = useEntrar();
  const cadastrar = useCadastrar();
  const sair = useSair();
  const [contaCriadaSemSessao, setContaCriadaSemSessao] = useState(false);
  const [modo, setModo] = useState<"criar" | "entrar">("criar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const ocupado = aceitar.isPending || entrar.isPending || cadastrar.isPending;

  function irParaAFamilia(familiaId: string) {
    guardarFamiliaEscolhida({ familiaId });
    navegar("/", { replace: true });
  }

  async function usarConvite() {
    try {
      const familia = await aceitar.mutateAsync({ codigo });
      irParaAFamilia(familia.id);
    } catch (falha) {
      if (falha instanceof ErroDaApi && falha.codigo === CODIGO_DE_QUEM_JA_E_MEMBRO) {
        navegar("/", { replace: true });
        return;
      }
      throw falha;
    }
  }

  async function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    setErro(null);
    try {
      if (modo === "criar") {
        if (senha !== confirmacao) {
          setErro("As senhas não são iguais.");
          return;
        }
        const resposta = await cadastrar.mutateAsync({ email: email.trim().toLowerCase(), senha, codigo });
        irParaAFamilia(resposta.familia.id);
        return;
      }
      await entrar.mutateAsync({ email: email.trim().toLowerCase(), senha });
      await usarConvite();
    } catch (falha) {
      if (falha instanceof ErroDaApi && falha.codigo === CODIGO_DE_CONTA_CRIADA_SEM_SESSAO) setContaCriadaSemSessao(true);
      setErro(falha instanceof Error ? falha.message : "Não foi possível continuar.");
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-bold">Finance Board</h1>
      {consulta.isPending && <p className="text-slate-400">Conferindo o convite...</p>}
      {consulta.isError && (
        <div className="flex flex-col gap-3">
          <p role="alert" className="rounded-lg bg-red-950 p-3 text-red-200">
            {consulta.error.message}
          </p>
          <button type="button" onClick={() => navegar("/", { replace: true })} className="rounded-lg bg-slate-800 p-3">
            Ir para o início
          </button>
        </div>
      )}
      {consulta.data && (
        <>
          <p className="text-slate-300">
            Você foi convidado para a família <strong className="text-slate-100">{consulta.data.familiaNome}</strong> como{" "}
            {ROTULOS_DO_PAPEL[consulta.data.papel]}.
          </p>
          {usuario ? (
            <div className="flex flex-col gap-3">
              <p className="break-all text-sm text-slate-400">Você está entrando como {usuario.email}.</p>
              {erro && (
                <p role="alert" className="rounded-lg bg-red-950 p-3 text-sm text-red-200">
                  {erro}
                </p>
              )}
              <button
                type="button"
                disabled={ocupado}
                onClick={() => usarConvite().catch((falha: Error) => setErro(falha.message))}
                className="rounded-lg bg-sky-500 p-3 font-semibold text-slate-950 disabled:opacity-60"
              >
                {aceitar.isPending ? "Entrando..." : "Entrar na família"}
              </button>
              <button type="button" disabled={sair.isPending} onClick={() => sair.mutate()} className="rounded-lg bg-slate-800 p-3 text-sm disabled:opacity-60">
                Não sou {usuario.email}
              </button>
            </div>
          ) : (
            <form onSubmit={aoEnviar} className="flex flex-col gap-4">
              <div className="flex rounded-xl bg-slate-800 p-1 text-sm font-semibold">
                {(["criar", "entrar"] as const).map((opcao) => (
                  <button
                    key={opcao}
                    type="button"
                    onClick={() => {
                      setModo(opcao);
                      setErro(null);
                    }}
                    className={`flex-1 rounded-lg py-2 ${modo === opcao ? "bg-slate-950 text-sky-300" : "text-slate-400"}`}
                  >
                    {opcao === "criar" ? "Criar conta" : "Já tenho conta"}
                  </button>
                ))}
              </div>
              <label className="flex flex-col gap-1 text-sm">
                E-mail
                <input
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(evento) => setEmail(evento.target.value)}
                  className="rounded-lg bg-slate-800 p-3 text-slate-100 outline-none focus:ring-2 focus:ring-sky-400"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Senha{modo === "criar" ? ` (mínimo ${TAMANHO_MINIMO_DA_SENHA} caracteres)` : ""}
                <input
                  type="password"
                  autoComplete={modo === "criar" ? "new-password" : "current-password"}
                  required
                  minLength={modo === "criar" ? TAMANHO_MINIMO_DA_SENHA : undefined}
                  value={senha}
                  onChange={(evento) => setSenha(evento.target.value)}
                  className="rounded-lg bg-slate-800 p-3 text-slate-100 outline-none focus:ring-2 focus:ring-sky-400"
                />
              </label>
              {modo === "criar" && (
                <label className="flex flex-col gap-1 text-sm">
                  Repita a senha
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmacao}
                    onChange={(evento) => setConfirmacao(evento.target.value)}
                    className="rounded-lg bg-slate-800 p-3 text-slate-100 outline-none focus:ring-2 focus:ring-sky-400"
                  />
                </label>
              )}
              {erro && (
                <p role="alert" className="rounded-lg bg-red-950 p-3 text-sm text-red-200">
                  {erro}
                </p>
              )}
              {contaCriadaSemSessao ? (
                <button type="button" onClick={() => navegar("/entrar", { replace: true })} className="rounded-lg bg-sky-500 p-3 font-semibold text-slate-950">
                  Ir para a tela de entrar
                </button>
              ) : (
                <button type="submit" disabled={ocupado} className="rounded-lg bg-sky-500 p-3 font-semibold text-slate-950 disabled:opacity-60">
                  {ocupado ? "Aguarde..." : modo === "criar" ? "Criar conta e entrar" : "Entrar e usar o convite"}
                </button>
              )}
            </form>
          )}
        </>
      )}
    </main>
  );
}
