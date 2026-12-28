import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { ErroDaApi } from "../api/cliente";
import { useAceitarConvite, useCadastrar, useConsultaDeConvite, useEntrar, useSair, type Usuario } from "../api/usuario";
import { CamposDaRecuperacao, type ResponsavelDaRecuperacao } from "../componentes/CamposDaRecuperacao";
import { MarcaDoApp } from "../componentes/MarcaDoApp";
import { EstadoDeErro } from "../componentes/Visual";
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
  const [responsavel, setResponsavel] = useState<ResponsavelDaRecuperacao>("mae");
  const [nomeDoResponsavel, setNomeDoResponsavel] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const ocupado = aceitar.isPending || entrar.isPending || cadastrar.isPending;
  const ehDoSistema = consulta.data?.tipo === "sistema";
  const modosPossiveis = ehDoSistema ? (["criar"] as const) : consulta.data?.permiteContaNova === false ? (["entrar"] as const) : (["criar", "entrar"] as const);
  const modoEscolhido = (modosPossiveis as readonly string[]).includes(modo) ? modo : modosPossiveis[0];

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
      if (modoEscolhido === "criar") {
        if (senha !== confirmacao) {
          setErro(textos.convite.senhasDiferentes);
          return;
        }
        const resposta = await cadastrar.mutateAsync({ email: email.trim().toLowerCase(), senha, codigo, recuperacao: { responsavel, nome: nomeDoResponsavel } });
        if (resposta.familia) irParaAFamilia(resposta.familia.id);
        else navegar("/", { replace: true });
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
      <MarcaDoApp />
      {consulta.isPending && <p className={classes.textoSuave}>{textos.convite.conferindo}</p>}
      {consulta.isError && (
        <div className="flex flex-col gap-3">
          <EstadoDeErro mensagem={consulta.error.message} />
          <button type="button" onClick={() => navegar("/", { replace: true })} className={classes.botaoSecundario}>
            {textos.convite.irParaOInicio}
          </button>
        </div>
      )}
      {consulta.data && (
        <>
          <p className={`${classes.cartao} text-base`}>
            {consulta.data.tipo === "sistema" || !consulta.data.papel
              ? textos.convite.convidadoParaOSistema
              : textos.convite.convidadoParaUmaFamilia(textos.convite.papelNoConvite[consulta.data.papel])}
          </p>
          {consulta.data.tipo==="familia" && consulta.data.permissoes && <section className={classes.cartaoCompacto}>
            <strong>Seu acesso ao aceitar</strong>
            <p>{consulta.data.permissoes.map(p=>textos.permissoes[p]).join(" · ")||"Somente ver"}</p>
            <p>{consulta.data.recebeNotificacoes?"Recebe notificações":"Sem notificações"}</p>
          </section>}
          {usuario && ehDoSistema ? (
            <div className="flex flex-col gap-3">
              <p className={classes.textoSuave}>{textos.convite.conviteSoParaContaNova}</p>
              <button type="button" onClick={() => navegar("/", { replace: true })} className={classes.botaoSecundario}>
                {textos.convite.irParaOInicio}
              </button>
            </div>
          ) : usuario ? (
            <div className="flex flex-col gap-3">
              <p className={`break-all ${classes.textoSuave}`}>{textos.convite.entrandoComo(usuario.email)}</p>
              {erro && <EstadoDeErro mensagem={erro} />}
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
            <form onSubmit={aoEnviar} className={`${classes.cartao} flex flex-col gap-4 p-5`}>
              {modosPossiveis.length === 1 && modoEscolhido === "entrar" && <p className={classes.textoSuave}>{textos.convite.conviteSoParaQuemTemConta}</p>}
              {modosPossiveis.length > 1 && (
              <div className={classes.segmentado}>
                {modosPossiveis.map((opcao) => (
                  <button
                    key={opcao}
                    type="button"
                    onClick={() => {
                      setModo(opcao);
                      setErro(null);
                    }}
                    aria-pressed={modoEscolhido === opcao}
                className={`${classes.opcaoDoSegmentado} ${modoEscolhido === opcao ? classes.opcaoAtivaDoSegmentado : classes.opcaoInativaDoSegmentado}`}
                  >
                    {opcao === "criar" ? textos.convite.criarConta : textos.convite.jaTenhoConta}
                  </button>
                ))}
              </div>
              )}
              <label className={classes.rotuloDeCampo}>
                {textos.entrar.email}
                <input type="email" autoComplete="username" required value={email} onChange={(evento) => setEmail(evento.target.value)} className={classes.campo} />
              </label>
              <label className={classes.rotuloDeCampo}>
                {modoEscolhido === "criar" ? textos.convite.senhaComMinimo(TAMANHO_MINIMO_DA_SENHA) : textos.entrar.senha}
                <input
                  type="password"
                  autoComplete={modoEscolhido === "criar" ? "new-password" : "current-password"}
                  required
                  minLength={modoEscolhido === "criar" ? TAMANHO_MINIMO_DA_SENHA : undefined}
                  value={senha}
                  onChange={(evento) => setSenha(evento.target.value)}
                  className={classes.campo}
                />
              </label>
              {modoEscolhido === "criar" && (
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
              {modoEscolhido === "criar" && (
                <CamposDaRecuperacao responsavel={responsavel} nome={nomeDoResponsavel} aoMudarResponsavel={setResponsavel} aoMudarNome={setNomeDoResponsavel} />
              )}
              {erro && <EstadoDeErro mensagem={erro} />}
              {contaCriadaSemSessao ? (
                <button type="button" onClick={() => navegar("/entrar", { replace: true })} className={classes.botaoPrimario}>
                  {textos.convite.irParaEntrar}
                </button>
              ) : (
                <button type="submit" disabled={ocupado} className={classes.botaoPrimario}>
                  {ocupado ? textos.geral.aguarde : modoEscolhido === "criar" ? textos.convite.criarContaEEntrar : textos.convite.entrarEUsarConvite}
                </button>
              )}
            </form>
          )}
        </>
      )}
    </main>
  );
}
