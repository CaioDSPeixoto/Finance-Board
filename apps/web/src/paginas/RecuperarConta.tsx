import { chamarApi } from "../api/cliente";
import { useEffect } from "react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { useRecuperarConta } from "../api/usuario";
import { MarcaDoApp } from "../componentes/MarcaDoApp";
import { EstadoDeErro } from "../componentes/Visual";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

const TAMANHO_MINIMO_DA_SENHA = 8;

export function RecuperarConta() {
  const textos = useTextos();
  const navegar = useNavigate();
  const recuperar = useRecuperarConta();
  const [link, setLink] = useState(() => location.search.includes("oobCode=") ? location.href : "");
  const [enviado, setEnviado] = useState(Boolean(link));
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  useEffect(() => { if (location.search) navegar("/recuperar", { replace: true }); }, [navegar]);
  const [email, setEmail] = useState("");
  const [nomeDoResponsavel, setNomeDoResponsavel] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const senhasDiferentes = confirmacao.length > 0 && novaSenha !== confirmacao;

  async function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    setErro("");
    if (!enviado) {
      setEnviando(true);
      try {
        await chamarApi({ caminho: "/api/auth/solicitar-recuperacao", metodo: "POST", corpo: { email: email.trim() } });
        setEnviado(true);
      } catch (falha) { setErro((falha as Error).message); }
      finally { setEnviando(false); }
      return;
    }
    let codigoDoEmail = "";
    try { codigoDoEmail = new URL(link.trim()).searchParams.get("oobCode") ?? ""; } catch { /* mensagem abaixo */ }
    if (!codigoDoEmail) return setErro(textos.recuperacao.linkInvalido);
    recuperar.mutate(
      { email: email.trim().toLowerCase(), nomeDoResponsavel, novaSenha, codigoDoEmail },
      { onSuccess: () => navegar("/", { replace: true }) },
    );
  }

  return (
    <main className={classes.paginaCentralizada}>
      <MarcaDoApp subtitulo={textos.recuperacao.subtituloDaPagina} />
      <form onSubmit={aoEnviar} className={`${classes.cartao} flex flex-col gap-4 p-5`}>
        <label className={classes.rotuloDeCampo}>
          {textos.entrar.email}
          <input type="email" autoComplete="username" required value={email} onChange={(evento) => setEmail(evento.target.value)} className={classes.campo} />
        </label>
        {erro && <EstadoDeErro mensagem={erro} />}
        {!enviado ? <button className={classes.botaoPrimario} disabled={enviando}>{textos.recuperacao.solicitar}</button> : <>
        <p className={classes.ajudaDoCampo}>{textos.recuperacao.enviado}</p>
        <label className={classes.rotuloDeCampo}>{textos.recuperacao.link}
          <input type="password" required autoComplete="off" value={link} onChange={e => setLink(e.target.value)} className={classes.campo} />
        </label>
        <label className={classes.rotuloDeCampo}>
          {textos.recuperacao.nomeEscolhido}
          <input value={nomeDoResponsavel} onChange={(evento) => setNomeDoResponsavel(evento.target.value)} required minLength={8} maxLength={120} autoComplete="off" className={classes.campo} />
        </label>
        <p className={`-mt-2 ${classes.ajudaDoCampo}`}>{textos.recuperacao.explicacaoDoNomeEscolhido}</p>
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
        {recuperar.error && <EstadoDeErro mensagem={recuperar.error.message} />}
        <button
          type="submit"
          disabled={recuperar.isPending || novaSenha.length < TAMANHO_MINIMO_DA_SENHA || novaSenha !== confirmacao}
          className={`${classes.botaoPrimario} h-12`}
        >
          {recuperar.isPending ? textos.geral.aguarde : textos.recuperacao.trocarSenhaEEntrar}
        </button>
        <button type="button" className={classes.botaoSecundario} onClick={() => { setLink(""); setEnviado(false); recuperar.reset(); setErro(""); }}>{textos.recuperacao.solicitar}</button>
        </>}
      </form>
      <Link to="/entrar" className={`${classes.botaoSecundario} h-12`}>
        {textos.recuperacao.voltarParaEntrar}
      </Link>
    </main>
  );
}
