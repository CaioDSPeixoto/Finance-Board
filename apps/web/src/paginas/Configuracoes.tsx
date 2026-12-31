import { Codigos } from "../componentes/Codigos";
import { PreferenciaLocal } from "../componentes/PrivacidadeLocal";
import { Link } from "react-router";
import { versao } from "../versao";
import { AvisosPush } from "../componentes/AvisosPush";
import { PreferenciasDaCaju } from "../componentes/PreferenciasDaCaju";
import { useState, type FormEvent } from "react";
import {
  useConfigurarRecuperacao,
  useSair,
  useSairDeTodosOsAparelhos,
  useSalvarPreferencias,
  useTrocarSenha,
  usePreferencias,
  useUsuarioAtual,
  type Preferencias,
} from "../api/usuario";
import { CamposDaRecuperacao, type ResponsavelDaRecuperacao } from "../componentes/CamposDaRecuperacao";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { Icone } from "../componentes/Icone";
import { JanelaDeConfirmacao } from "../componentes/JanelaDeConfirmacao";
import { EstadoDeErro, EsqueletoDeLista, Secao } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { DESTAQUES, obterAmostraDoDestaque, obterAmostraDoTema, TAMANHOS_DA_FONTE, TEMAS } from "../tema/temas";
import { useTextos } from "../textos";

const TAMANHO_MINIMO_DA_SENHA = 8;
const TAMANHO_MINIMO_DO_NOME_DO_RESPONSAVEL = 8;

export function Configuracoes() {
  const textos = useTextos();
  const usuario = useUsuarioAtual();
  const preferencias = usePreferencias({ ativo: true });
  return (
    <main className={classes.pagina}>
      <CabecalhoDeSubpagina titulo={textos.configuracoes.titulo} />
      <PreferenciasDaCaju />
      {preferencias.data && usuario.data && <Codigos key={usuario.data.uid} preferencias={preferencias.data} />}
      <AvisosPush />
      {usuario.data && <PreferenciaLocal uid={usuario.data.uid}/> }
      <Secao titulo={textos.configuracoes.conta}>
        <div className={`${classes.cartao} flex flex-col gap-1`}>
          <span className={classes.textoPequenoSuave}>{textos.configuracoes.email}</span>
          <span className="break-all font-medium">{usuario.data?.email}</span>
        </div>
      </Secao>
      {preferencias.isPending && <EsqueletoDeLista linhas={3} />}
      {preferencias.isError && <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(preferencias.error.message)} aoTentarDeNovo={() => void preferencias.refetch()} />}
      {preferencias.data && <Aparencia preferencias={preferencias.data} />}
      {preferencias.data && <Privacidade preferencias={preferencias.data} />}
      <TrocaDeSenha />
      <RecuperacaoDaConta />
      <Sessoes />
      <details className={classes.cartao+" text-sm"}>
        <summary className="cursor-pointer py-2 font-semibold">Atualizar o aplicativo Android</summary>
        <p>As telas são atualizadas pela web. Para atualizar o instalador, baixe o APK da versão mais recente e instale por cima do anterior. Use o mesmo navegador para manter as preferências locais.</p>
        <a className={classes.linkDeAcao} href="https://github.com/CaioDSPeixoto/Finance-Board/releases/latest" target="_blank" rel="noopener noreferrer">Ver APK e notas no GitHub ↗</a>
      </details>
      <Link to="/novidades" className={classes.linkDeAcao}>Versão {versao} · Ver novidades</Link>
    </main>
  );
}

function Aparencia({ preferencias }: { preferencias: Preferencias }) {
  const textos = useTextos();
  const salvar = useSalvarPreferencias();
  return (
    <Secao titulo={textos.configuracoes.aparencia}>
      <div className={`${classes.cartao} flex flex-col gap-5`}>
        <fieldset className="flex flex-col gap-2">
          <legend className={`mb-2 ${classes.rotuloDeCampo}`}>{textos.configuracoes.tema}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TEMAS.map((tema) => {
              const amostra = obterAmostraDoTema({ tema });
              const escolhido = preferencias.tema === tema;
              return (
                <button
                  key={tema}
                  type="button"
                  aria-pressed={escolhido}
                  onClick={() => salvar.mutate({ tema })}
                  className={`flex flex-col gap-2 rounded-xl border-2 p-2 text-left text-sm font-medium ${escolhido ? "border-destaque" : "border-borda"}`}
                >
                  <span data-tema={tema} className="amostra-tema flex h-14 items-end gap-1 rounded-lg p-2" style={{ backgroundColor: amostra.fundo }}>
                    <span className="h-6 w-5 rounded-md" style={{ backgroundColor: amostra.superficie }} />
                    <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: amostra.texto }} />
                  </span>
                  {textos.configuracoes.temas[tema]}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className={`mb-2 ${classes.rotuloDeCampo}`}>{textos.configuracoes.corDeDestaque} · {textos.configuracoes.destaques[preferencias.corDeDestaque]}</legend>
          <div className="flex flex-wrap gap-3">
            {DESTAQUES.map((corDeDestaque) => {
              const escolhida = preferencias.corDeDestaque === corDeDestaque;
              return (
                <button
                  key={corDeDestaque}
                  type="button"
                  aria-pressed={escolhida}
                  title={textos.configuracoes.destaques[corDeDestaque]}
                  aria-label={textos.configuracoes.destaques[corDeDestaque]}
                  onClick={() => salvar.mutate({ corDeDestaque })}
                  className={`flex h-12 min-h-[44px] w-12 min-w-[44px] items-center justify-center rounded-full border-2 ${escolhida ? "border-texto" : "border-transparent"}`}
                >
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full text-texto-sobre-destaque"
                    style={{ backgroundColor: obterAmostraDoDestaque({ corDeDestaque, tema: preferencias.tema }) }}
                  >
                    {escolhida && <Icone nome="confirmar" tamanho={18} />}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className={`mb-2 ${classes.rotuloDeCampo}`}>{textos.configuracoes.tamanhoDaFonte}</legend>
          <div className={classes.segmentado}>
            {TAMANHOS_DA_FONTE.map((tamanhoDaFonte) => (
              <button
                key={tamanhoDaFonte}
                type="button"
                aria-pressed={preferencias.tamanhoDaFonte === tamanhoDaFonte}
                onClick={() => salvar.mutate({ tamanhoDaFonte })}
                className={`${classes.opcaoDoSegmentado} ${preferencias.tamanhoDaFonte === tamanhoDaFonte ? classes.opcaoAtivaDoSegmentado : classes.opcaoInativaDoSegmentado}`}
              >
                {textos.configuracoes.tamanhos[tamanhoDaFonte]}
              </button>
            ))}
          </div>
          <p className={classes.ajudaDoCampo}>{textos.configuracoes.explicacaoDoTamanho}</p>
        </fieldset>
        {salvar.error && <EstadoDeErro mensagem={salvar.error.message} />}
      </div>
    </Secao>
  );
}

function Privacidade({ preferencias }: { preferencias: Preferencias }) {
  const textos = useTextos();
  const salvar = useSalvarPreferencias();
  return (
    <Secao titulo={textos.configuracoes.privacidadeEAcessibilidade}>
      <div className={`${classes.cartao} flex flex-col gap-2`}>
        <label className="flex items-center justify-between gap-3">
          <span>
            <span className="block font-medium">{textos.configuracoes.ocultarValores}</span>
            <span className={classes.textoPequenoSuave}>{textos.configuracoes.explicacaoDeOcultarValores}</span>
          </span>
          <input type="checkbox" checked={preferencias.ocultarValores} onChange={(evento) => salvar.mutate({ ocultarValores: evento.target.checked })} />
        </label>
        <label className="flex items-center justify-between gap-3 border-t border-borda pt-2">
          <span>
            <span className="block font-medium">{textos.configuracoes.reduzirAnimacoes}</span>
            <span className={classes.textoPequenoSuave}>{textos.configuracoes.explicacaoDeReduzirAnimacoes}</span>
          </span>
          <input type="checkbox" checked={preferencias.reduzirAnimacoes} onChange={(evento) => salvar.mutate({ reduzirAnimacoes: evento.target.checked })} />
        </label>
      </div>
    </Secao>
  );
}

function RecuperacaoDaConta() {
  const textos = useTextos();
  const { mostrarAviso } = useFamiliaAtual();
  const usuario = useUsuarioAtual();
  const configurar = useConfigurarRecuperacao();
  const atual = usuario.data?.responsavelDaRecuperacao ?? null;
  const [responsavel, setResponsavel] = useState<ResponsavelDaRecuperacao>(atual ?? "mae");
  const [nome, setNome] = useState("");
  const [senhaAtual, setSenhaAtual] = useState("");

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    configurar.mutate(
      { senhaAtual, responsavel, nome },
      {
        onSuccess: () => {
          setNome("");
          setSenhaAtual("");
          mostrarAviso({ texto: textos.recuperacao.configurada });
        },
      },
    );
  }

  return (
    <Secao titulo={textos.recuperacao.tituloDaSecao}>
      <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-4`}>
        <p className={atual ? classes.textoSuave : classes.situacaoAtencao}>
          {atual ? textos.recuperacao.configuradaCom[atual] : textos.recuperacao.naoConfigurada}
        </p>
        <CamposDaRecuperacao responsavel={responsavel} nome={nome} aoMudarResponsavel={setResponsavel} aoMudarNome={setNome} />
        <label className={classes.rotuloDeCampo}>
          {textos.configuracoes.senhaAtual}
          <input type="password" autoComplete="current-password" required value={senhaAtual} onChange={(evento) => setSenhaAtual(evento.target.value)} className={classes.campo} />
        </label>
        {configurar.error && <EstadoDeErro mensagem={configurar.error.message} />}
        <button type="submit" disabled={configurar.isPending || nome.trim().length < TAMANHO_MINIMO_DO_NOME_DO_RESPONSAVEL || !senhaAtual} className={`${classes.botaoPrimario} h-12`}>
          {configurar.isPending ? textos.geral.salvando : textos.recuperacao.salvar}
        </button>
      </form>
    </Secao>
  );
}

function TrocaDeSenha() {
  const textos = useTextos();
  const { mostrarAviso } = useFamiliaAtual();
  const trocar = useTrocarSenha();
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const senhasDiferentes = confirmacao.length > 0 && novaSenha !== confirmacao;

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    trocar.mutate(
      { senhaAtual, novaSenha },
      {
        onSuccess: () => {
          setSenhaAtual("");
          setNovaSenha("");
          setConfirmacao("");
          mostrarAviso({ texto: textos.configuracoes.senhaTrocada });
        },
      },
    );
  }

  return (
    <Secao titulo={textos.configuracoes.trocarSenha}>
      <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-4`}>
        <label className={classes.rotuloDeCampo}>
          {textos.configuracoes.senhaAtual}
          <input type="password" autoComplete="current-password" required value={senhaAtual} onChange={(evento) => setSenhaAtual(evento.target.value)} className={classes.campo} />
        </label>
        <label className={classes.rotuloDeCampo}>
          {textos.convite.senhaComMinimo(TAMANHO_MINIMO_DA_SENHA)}
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={TAMANHO_MINIMO_DA_SENHA}
            value={novaSenha}
            onChange={(evento) => setNovaSenha(evento.target.value)}
            className={classes.campo}
          />
        </label>
        <label className={classes.rotuloDeCampo}>
          {textos.convite.repitaASenha}
          <input type="password" autoComplete="new-password" required value={confirmacao} onChange={(evento) => setConfirmacao(evento.target.value)} className={classes.campo} />
        </label>
        {senhasDiferentes && <EstadoDeErro mensagem={textos.convite.senhasDiferentes} />}
        {trocar.error && <EstadoDeErro mensagem={trocar.error.message} />}
        <p className={classes.ajudaDoCampo}>{textos.configuracoes.explicacaoDaSenha}</p>
        <button
          type="submit"
          disabled={trocar.isPending || !senhaAtual || novaSenha.length < TAMANHO_MINIMO_DA_SENHA || novaSenha !== confirmacao}
          className={classes.botaoPrimario}
        >
          {trocar.isPending ? textos.geral.salvando : textos.configuracoes.trocarSenha}
        </button>
      </form>
    </Secao>
  );
}

function Sessoes() {
  const textos = useTextos();
  const sair = useSair();
  const sairDeTodos = useSairDeTodosOsAparelhos();
  const [confirmando, setConfirmando] = useState(false);
  return (
    <Secao titulo={textos.configuracoes.sessoes}>
      <div className="flex flex-col gap-2">
        <button type="button" onClick={() => sair.mutate()} disabled={sair.isPending} className={`${classes.botaoSecundario} h-12`}>
          <Icone nome="sair" tamanho={18} />
          {textos.configuracoes.sairDesteAparelho}
        </button>
        <button type="button" onClick={() => setConfirmando(true)} className={`${classes.botaoPerigoSuave} h-12`}>
          <Icone nome="sair" tamanho={18} />
          {textos.configuracoes.sairDeTodos}
        </button>
      </div>
      {confirmando && (
        <JanelaDeConfirmacao
          titulo={textos.configuracoes.sairDeTodos}
          texto={textos.configuracoes.confirmarSairDeTodos}
          rotuloDeConfirmar={textos.configuracoes.sairDeTodos}
          aoConfirmar={() => sairDeTodos.mutate()}
          aoCancelar={() => {
            sairDeTodos.reset();
            setConfirmando(false);
          }}
          ocupado={sairDeTodos.isPending}
          podeConfirmar
          perigosa
          erro={sairDeTodos.error?.message ?? null}
        />
      )}
    </Secao>
  );
}
