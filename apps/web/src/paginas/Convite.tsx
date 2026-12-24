import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { ErroDaApi } from "../api/cliente";
import { useAceitarConvite, useCadastrar, useConsultaDeConvite, useEntrar, useSair, type Usuario } from "../api/usuario";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { guardarFamiliaEscolhida } from "../utilidades/familiaEscolhida";

const CODIGO_DE_QUEM_JA_E_MEMBRO = "ja_e_membro";
const CODIGO_DE_CONTA_CRIADA_SEM_SESSAO = "conta_criada_sem_sessao";
const TAMANHO_MINIMO_DA_SENHA = 8;

export function Convite({ usuario }: { usuario: Usuario | null }) {
  const textos = useTextos();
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
          setErro(textos.convite.senhasDiferentes);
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
      setErro(falha instanceof Error ? falha.message : textos.convite.naoFoiPossivelContinuar);
    }
  }

  return (
    <main className={classes.paginaCentralizada}>
      <h1 className={classes.tituloDaPagina}>{textos.geral.nomeDoApp}</h1>
      {consulta.isPending && <p className={classes.textoSuave}>{textos.convite.conferindo}</p>}
      {consulta.isError && (
        <div className="flex flex-col gap-3">
          <p role="alert" className={classes.alertaDeErro}>
            {consulta.error.message}
          </p>
          <button type="button" onClick={() => navegar("/", { replace: true })} className={classes.botaoSecundario}>
            {textos.convite.irParaOInicio}
          </button>
        </div>
      )}
      {consulta.data && (
        <>
          <p>{textos.convite.convidadoPara(consulta.data.familiaNome, textos.convite.papelNoConvite[consulta.data.papel])}</p>
          {usuario ? (
            <div className="flex flex-col gap-3">
              <p className={`break-all ${classes.textoSuave}`}>{textos.convite.entrandoComo(usuario.email)}</p>
              {erro && (
                <p role="alert" className={classes.alertaDeErro}>
                  {erro}
                </p>
              )}
              <button
                type="button"
                disabled={ocupado}
                onClick={() => usarConvite().catch((falha: Error) => setErro(falha.message))}
                className={classes.botaoPrimario}
              >
                {aceitar.isPending ? textos.entrar.entrando : textos.convite.entrarNaFamilia}
              </button>
              <button type="button" disabled={sair.isPending} onClick={() => sair.mutate()} className={`${classes.botaoSecundario} text-sm`}>
                {textos.convite.naoSou(usuario.email)}
              </button>
            </div>
          ) : (
            <form onSubmit={aoEnviar} className="flex flex-col gap-4">
              <div className={classes.segmentado}>
                {(["criar", "entrar"] as const).map((opcao) => (
                  <button
                    key={opcao}
                    type="button"
                    onClick={() => {
                      setModo(opcao);
                      setErro(null);
                    }}
                    className={`${classes.opcaoDoSegmentado} ${modo === opcao ? classes.opcaoAtivaDoSegmentado : classes.opcaoInativaDoSegmentado}`}
                  >
                    {opcao === "criar" ? textos.convite.criarConta : textos.convite.jaTenhoConta}
                  </button>
                ))}
              </div>
              <label className={classes.rotuloDeCampo}>
                {textos.entrar.email}
                <input type="email" autoComplete="username" required value={email} onChange={(evento) => setEmail(evento.target.value)} className={classes.campo} />
              </label>
              <label className={classes.rotuloDeCampo}>
                {modo === "criar" ? textos.convite.senhaComMinimo(TAMANHO_MINIMO_DA_SENHA) : textos.entrar.senha}
                <input
                  type="password"
                  autoComplete={modo === "criar" ? "new-password" : "current-password"}
                  required
                  minLength={modo === "criar" ? TAMANHO_MINIMO_DA_SENHA : undefined}
                  value={senha}
                  onChange={(evento) => setSenha(evento.target.value)}
                  className={classes.campo}
                />
              </label>
              {modo === "criar" && (
                <label className={classes.rotuloDeCampo}>
                  {textos.convite.repitaASenha}
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmacao}
                    onChange={(evento) => setConfirmacao(evento.target.value)}
                    className={classes.campo}
                  />
                </label>
              )}
              {erro && (
                <p role="alert" className={classes.alertaDeErro}>
                  {erro}
                </p>
              )}
              {contaCriadaSemSessao ? (
                <button type="button" onClick={() => navegar("/entrar", { replace: true })} className={classes.botaoPrimario}>
                  {textos.convite.irParaEntrar}
                </button>
              ) : (
                <button type="submit" disabled={ocupado} className={classes.botaoPrimario}>
                  {ocupado ? textos.geral.aguarde : modo === "criar" ? textos.convite.criarContaEEntrar : textos.convite.entrarEUsarConvite}
                </button>
              )}
            </form>
          )}
        </>
      )}
    </main>
  );
}
