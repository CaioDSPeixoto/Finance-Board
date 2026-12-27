import { Link } from "react-router";
import { useState } from "react";
import { pode } from "../api/financeiro";
import { useUsuarioAtual } from "../api/usuario";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { Icone } from "./Icone";

export function PrimeirosPassos({ inicio = false }: { inicio?: boolean }) {
  const { familia } = useFamiliaAtual();
  const uid = useUsuarioAtual().data?.uid;
  const chave = "caju-passos:" + uid + ":" + familia.id;
  const [dispensado, dispensar] = useState(false);
  if (inicio) {
    if (!uid || dispensado) return null;
    try { if (localStorage.getItem(chave)) return null; } catch { /* Armazenamento indisponível */ }
  }
  const configurar = pode(familia, "contas", "fixos", "metas", "cartoes", "comprar");
  const link = <Link to="/comecar" className={classes.botaoSecundario+" w-full gap-2 py-2"}>
    <Icone nome="ideia" tamanho={18} />{configurar ? "Configurar com a Caju" : "Por onde começar?"}
  </Link>;
  if (!inicio) return link;
  return <div className={classes.cartaoCompacto+" flex flex-wrap items-center gap-2"}>
    <div className="min-w-0 flex-1">{link}</div>
    <button type="button" className={classes.botaoDeIcone} aria-label="Ocultar orientação inicial" onClick={()=>{
      dispensar(true);
      try { localStorage.setItem(chave,"1"); } catch { /* Somente nesta sessão */ }
    }}><Icone nome="fechar" /></button>
  </div>;
}
