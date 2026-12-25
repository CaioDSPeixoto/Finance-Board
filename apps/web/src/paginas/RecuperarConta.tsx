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
  const [email, setEmail] = useState("");
  const [nomeDoResponsavel, setNomeDoResponsavel] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const senhasDiferentes = confirmacao.length > 0 && novaSenha !== confirmacao;

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    recuperar.mutate(
      { email: email.trim().toLowerCase(), nomeDoResponsavel, novaSenha },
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
      </form>
      <Link to="/entrar" className={`${classes.botaoSecundario} h-12`}>
        {textos.recuperacao.voltarParaEntrar}
      </Link>
    </main>
  );
}
