import { useQueryClient } from "@tanstack/react-query";
import type { Resumo } from "../api/financeiro";
import { formatarCentavos } from "../utilidades/dinheiro";
import { classes } from "../tema/classes";
import { useEffect, useState } from "react";

export function EstadoDaRede({familiaId,privado}:{familiaId:string;privado:boolean}) {
  const cache=useQueryClient();
  const [offline, definir] = useState(!navigator.onLine);
  useEffect(() => {
    const atualizar = () => definir(!navigator.onLine);
    window.addEventListener("online", atualizar);
    window.addEventListener("offline", atualizar);
    return () => {
      window.removeEventListener("online", atualizar);
      window.removeEventListener("offline", atualizar);
    };
  }, []);
  if (!offline) return null;
  const estado=cache.getQueryState<Resumo>(["familia",familiaId,"resumo"]);
  const dados=estado?.data;
  return <aside className={classes.cartao+" mx-4 mt-3 text-sm"}>
    <p role="status">Sem conexão. Alterações não serão enviadas.</p>
    {dados && !privado && estado?<details>
      <summary className="cursor-pointer py-2">Último resumo · {new Date(estado.dataUpdatedAt).toLocaleString("pt-BR")}</summary>
      <p>Disponível nas contas · {formatarCentavos(dados.saldoDisponivelCentavos)}</p>
      <p>Vencidos · {formatarCentavos(dados.vencidos.totalCentavos)}</p>
      <p>A pagar em 7 dias · {formatarCentavos(dados.aPagarNosProximosDiasCentavos)}</p>
      <p>A receber em 7 dias · {formatarCentavos(dados.aReceberNosProximosDiasCentavos)}</p>
    </details>:<p>Conecte-se para atualizar as informações.</p>}
  </aside>;
}
