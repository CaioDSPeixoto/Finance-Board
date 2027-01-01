import { useState } from "react";
import { chamarApi } from "../api/cliente";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { classes } from "../tema/classes";

export function CodigosAdmin() {
  const [codigo, mostrar] = useState("");
  const [aviso, avisar] = useState("");
  const [ocupado, aguardar] = useState(false);

  async function alternar() {
    avisar("");
    if (codigo) return mostrar("");
    aguardar(true);
    try {
      const resultado = await chamarApi<{codigo:string}>({
        caminho:"/api/eu/codigos", metodo:"POST", corpo:{acao:"revelar"}
      });
      mostrar(resultado.codigo);
    } catch {
      avisar("Não foi possível consultar o código.");
    } finally {
      aguardar(false);
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
      avisar("Código copiado.");
    } catch {
      avisar("Selecione o código e copie manualmente.");
    }
  }

  return <main className={classes.pagina}>
    <CabecalhoDeSubpagina titulo="Códigos secretos"/>
    <article className={classes.cartao+" grid min-w-0 gap-3"}>
      <h2 className={classes.tituloDaSecao}>Personalidade Radical</h2>
      <p className={classes.textoSuave}>Avise quem receber o código que a Caju usa gestos ofensivos e palavrões, inclusive nas notificações da tela bloqueada.</p>
      {codigo && <code className="select-all break-all">{codigo}</code>}
      <button disabled={ocupado} className={classes.botaoSecundario} onClick={alternar}>
        {ocupado ? "Consultando…" : codigo ? "Ocultar código" : "Revelar código"}
      </button>
      {codigo && <button className={classes.botaoPrimario} onClick={copiar}>Copiar código</button>}
      <span role="status" className="empty:hidden">{aviso}</span>
    </article>
  </main>;
}
