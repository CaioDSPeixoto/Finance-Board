import { useState } from "react";
import { useUsuarioAtual } from "../api/usuario";
import type { Conta } from "../api/financeiro";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

export function SeletorDeConta({
  contas,
  valor,
  aoMudar,
  rotulo,
}: {
  contas: Conta[];
  valor: string;
  aoMudar: (contaId: string) => void;
  rotulo?: string;
}) {
  const textos = useTextos();
  const contasEscolhiveis = contas.filter((conta) => !conta.padrao && conta.tipo !== "reserva");
  const nomeDaPadrao = contas.find((conta) => conta.padrao)?.nome ?? textos.contas.padrao;
  if (!contas.length) return <span role="status">Carregando contas…</span>;
  if (!contasEscolhiveis.length) return <span className="break-words">{rotulo ?? textos.folha.conta} · {nomeDaPadrao}</span>;
  return (
    <label className={classes.rotuloDeCampo}>
      {rotulo ?? textos.folha.conta}
      <select value={valor} onChange={(evento) => aoMudar(evento.target.value)} className={`${classes.selecao} w-full`}>
        {valor==="?" && <option value="?" disabled>Escolha a conta</option>}
        <option value="">{nomeDaPadrao}</option>
        {contasEscolhiveis.map((conta) => (
          <option key={conta.id} value={conta.id}>
            {conta.nome}
          </option>
        ))}
      </select>
    </label>
  );
}

export function useContaPreferida(familiaId:string,contas?:Conta[],inicial?:string){
  const uid=useUsuarioAtual().data?.uid;
  const chave="conta-escolhida:"+uid+":"+familiaId;
  const [manual,selecionar]=useState<{chave:string;id:string}>();
  let anterior:string|null=null;
  try { anterior=localStorage.getItem(chave) } catch { /* armazenamento indisponível */ }
  const opcoes=contas?.filter(c=>c.tipo!=="reserva" && !c.padrao)??[];
  const preferida=manual?.chave===chave?manual.id:inicial ?? anterior;
  const id=preferida==="padrao" ? "" : preferida==="" || opcoes.some(c=>c.id===preferida)?preferida!:
    !opcoes.length?"":inicial!==undefined?"?":opcoes.length===1?opcoes[0]!.id:"?";
  function lembrar(){
    if(uid && id!=="?") try {localStorage.setItem(chave,id)} catch { /* opcional */ }
  }
  return {contaId:id,setContaId:(id:string)=>selecionar({chave,id}),lembrar,pronta:!!contas && id!=="?"};
}
