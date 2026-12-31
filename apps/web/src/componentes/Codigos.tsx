import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { chamarApi } from "../api/cliente";
import type { Preferencias } from "../api/usuario";
import { classes } from "../tema/classes";
import { Secao } from "./Visual";

export function Codigos({ preferencias }: { preferencias: Preferencias }) {
  const cliente = useQueryClient();
  const [codigo, digitar] = useState("");
  const [segredo, revelar] = useState("");
  const [previa, confirmar] = useState(false);
  const [ocupado, aguardar] = useState(false);
  const [aviso, avisar] = useState("");
  function limpar() {
    confirmar(false);
    digitar("");
    revelar("");
    avisar("");
  }
  async function enviar(acao: "consultar" | "ativar" | "remover" | "revelar") {
    if (ocupado) return;
    aguardar(true);
    avisar("");
    try {
      const resposta = await chamarApi<{recurso:"radical"; codigo?:string}>({
        caminho:"/api/eu/codigos", metodo:"POST",
        corpo: acao === "ativar" || acao === "consultar" ? {acao,codigo} : {acao}
      });
      if (acao === "revelar") return revelar(resposta.codigo ?? "");
      if (acao === "consultar") return confirmar(true);
      limpar();
      await cliente.invalidateQueries({queryKey:["preferencias"]});
      avisar(acao === "ativar" ? "Personalidade Radical ativada." : "A Caju voltou ao normal.");
    } catch (e) {
      avisar(e instanceof Error ? e.message : "Tente de novo.");
    } finally {
      aguardar(false);
    }
  }
  return <Secao titulo="Códigos">
    <fieldset disabled={ocupado} className={classes.cartao+" grid min-w-0 gap-3"}>
      {preferencias.radical || previa ? <>
        <strong>Personalidade Radical {preferencias.radical && "· ativa"}</strong>
        <p>As dicas da Caju terão palavrões, insultos e provocações só na sua conta. Você pode voltar ao normal aqui.</p>
        <p className={classes.textoSuave}>“Abre o olho, seu desastre ambulante. O boleto não vai se pagar sozinho, porra!”</p>
        {preferencias.radical
          ? <button className={classes.botaoSecundario} onClick={()=>enviar("remover")}>Voltar ao normal</button>
          : <><button className={classes.botaoPrimario} onClick={()=>enviar("ativar")}>Quero ativar</button>
            <button className={classes.botaoSecundario} onClick={limpar}>Cancelar</button></>}
      </> : <form className="grid min-w-0 gap-2" onSubmit={e=>{e.preventDefault();void enviar("consultar")}}>
        <label>Inserir código<input className={classes.campo+" w-full"} type="password" autoComplete="off" maxLength={80} value={codigo} onChange={e=>digitar(e.target.value)} /></label>
        <button className={classes.botaoPrimario} disabled={!codigo.trim()}>Verificar código</button>
      </form>}
      {preferencias.podeVerCodigos && <>
        <button className={classes.linkDeAcao} onClick={()=>segredo ? revelar("") : enviar("revelar")}>{segredo ? "Ocultar código" : "Ver código da Personalidade Radical"}</button>
        {segredo && <code className="break-all select-all">{segredo}</code>}
      </>}
      <span role="status">{ocupado ? "Aguarde…" : aviso}</span>
    </fieldset>
  </Secao>;
}
