import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { chamarApi } from "../api/cliente";
import type { Preferencias } from "../api/usuario";
import { classes } from "../tema/classes";
import { Secao } from "./Visual";

export function Codigos({ preferencias }: { preferencias: Preferencias }) {
  const cliente = useQueryClient();
  const [codigo, digitar] = useState("");
  const [ocupado, aguardar] = useState(false);
  const [aviso, avisar] = useState("");

  async function enviar(acao: "ativar" | "remover") {
    if (ocupado) return;
    aguardar(true);
    avisar("");
    try {
      await chamarApi({
        caminho:"/api/eu/codigos", metodo:"POST",
        corpo: acao === "ativar" ? {acao,codigo:codigo.trim()} : {acao}
      });
      digitar("");
      await cliente.cancelQueries({queryKey:["preferencias"]});
      cliente.setQueryData<Preferencias>(["preferencias"], atual => atual && {...atual, radical:acao==="ativar"});
      if (acao === "remover") avisar("Código removido.");
    } catch {
      avisar(acao === "ativar" ? "Código não aplicado." : "Não foi possível remover o código.");
    } finally {
      aguardar(false);
    }
  }

  return <Secao titulo="Códigos">
    <fieldset disabled={ocupado} className={classes.cartao+" grid min-w-0 gap-3"}>
      {!preferencias.radical && <form className="grid min-w-0 gap-2" onSubmit={e=>{e.preventDefault();void enviar("ativar")}}>
        <label>Inserir código<input className={classes.campo+" w-full"} type="password" autoComplete="off" maxLength={80} value={codigo} onChange={e=>{digitar(e.target.value);avisar("")}} /></label>
        <button className={classes.botaoPrimario} disabled={!codigo.trim()}>Aplicar código</button>
      </form>}
      <span role="status" className="empty:hidden">{ocupado ? "Aguarde…" : aviso || (preferencias.radical ? "Código aplicado." : "")}</span>
      {preferencias.radical && <button className={classes.botaoSecundario} onClick={()=>enviar("remover")}>Remover código</button>}
    </fieldset>
  </Secao>;
}
