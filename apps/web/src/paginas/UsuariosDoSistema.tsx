import { useState } from "react";
import { useAlterarUsuarioDoSistema, useUsuariosDoSistema, type UsuarioDoSistema } from "../api/usuario";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { Icone } from "../componentes/Icone";
import { JanelaDeConfirmacao } from "../componentes/JanelaDeConfirmacao";
import { EsqueletoDeLista, EstadoDeErro, EstadoVazio, IconeEmCirculo } from "../componentes/Visual";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarDataEHora } from "../utilidades/datas";

export function UsuariosDoSistema() {
  const textos = useTextos();
  const usuarios = useUsuariosDoSistema();
  return (
    <main className={classes.pagina}>
      <CabecalhoDeSubpagina titulo={textos.usuariosDoSistema.titulo} />
      {usuarios.isPending && <EsqueletoDeLista />}
      {usuarios.isError && <EstadoDeErro mensagem={usuarios.error.message} aoTentarDeNovo={() => void usuarios.refetch()} />}
      {usuarios.data?.length === 0 && <EstadoVazio icone="familia" titulo={textos.usuariosDoSistema.nenhumUsuario} />}
      <ul className={classes.listaAgrupada}>
        {usuarios.data?.map((usuario) => (
          <LinhaDoUsuario key={usuario.uid} usuario={usuario} />
        ))}
      </ul>
    </main>
  );
}

function LinhaDoUsuario({ usuario }: { usuario: UsuarioDoSistema }) {
  const textos = useTextos();
  const alterar = useAlterarUsuarioDoSistema();
  const [confirmandoBloqueio, setConfirmandoBloqueio] = useState(false);
  return (
    <li className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <IconeEmCirculo icone={usuario.bloqueado ? "alerta" : "familia"} tom={usuario.bloqueado ? "perigo" : usuario.ehAdministrador ? "destaque" : "neutro"} tamanho="pequeno" />
        <span className="min-w-0 flex-1">
          <span className="block break-all font-medium">{usuario.email}</span>
          <span className={`block ${classes.textoPequenoSuave}`}>
            {usuario.ultimoAcessoEm ? textos.usuariosDoSistema.ultimoAcesso(formatarDataEHora({ instante: usuario.ultimoAcessoEm })) : textos.usuariosDoSistema.nuncaEntrou}
          </span>
        </span>
        {usuario.ehAdministrador && <span className={classes.etiquetaNeutra}>{textos.usuariosDoSistema.administrador}</span>}
        {usuario.bloqueado && <span className={classes.etiquetaPerigo}>{textos.usuariosDoSistema.bloqueado}</span>}
      </div>
      {usuario.ehAdministrador ? (
        <p className={classes.textoPequenoSuave}>{textos.usuariosDoSistema.explicacaoDoAdministrador}</p>
      ) : (
        <div className="flex flex-col gap-2">
          <label className="flex items-center justify-between gap-3">
            <span>{textos.usuariosDoSistema.podeConvidar}</span>
            <input
              type="checkbox"
              checked={usuario.podeConvidar}
              disabled={alterar.isPending}
              onChange={(evento) => alterar.mutate({ uid: usuario.uid, alteracoes: { podeConvidar: evento.target.checked } })}
            />
          </label>
          <button
            type="button"
            disabled={alterar.isPending}
            onClick={() => (usuario.bloqueado ? alterar.mutate({ uid: usuario.uid, alteracoes: { bloqueado: false } }) : setConfirmandoBloqueio(true))}
            className={`${usuario.bloqueado ? classes.botaoSecundario : classes.botaoPerigoSuave} self-start text-sm`}
          >
            <Icone nome={usuario.bloqueado ? "confirmar" : "alerta"} tamanho={18} />
            {usuario.bloqueado ? textos.usuariosDoSistema.desbloquear : textos.usuariosDoSistema.bloquear}
          </button>
          {alterar.error && <EstadoDeErro mensagem={alterar.error.message} />}
        </div>
      )}
      {confirmandoBloqueio && (
        <JanelaDeConfirmacao
          titulo={textos.usuariosDoSistema.bloquear}
          texto={textos.usuariosDoSistema.confirmarBloqueio(usuario.email)}
          rotuloDeConfirmar={textos.usuariosDoSistema.bloquear}
          aoConfirmar={() => alterar.mutate({ uid: usuario.uid, alteracoes: { bloqueado: true } }, { onSuccess: () => setConfirmandoBloqueio(false) })}
          aoCancelar={() => setConfirmandoBloqueio(false)}
          ocupado={alterar.isPending}
          podeConfirmar
          perigosa
          erro={alterar.error?.message ?? null}
        />
      )}
    </li>
  );
}
