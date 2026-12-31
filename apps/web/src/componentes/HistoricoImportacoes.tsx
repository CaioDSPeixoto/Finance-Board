import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { chamarApi } from "../api/cliente";
import { useMembros } from "../api/financeiro";
import type { components } from "../api/tipos-gerados";
import { useFamiliaAtual } from "../contexto/familia";
import { useUsuarioAtual } from "../api/usuario";
import { classes } from "../tema/classes";
import { formatarCentavos } from "../utilidades/dinheiro";

type Registro = components["schemas"]["Importacao"];

export function HistoricoImportacoes({ocupado,bloquear,limpar}:{limpar:()=>void;ocupado:boolean;bloquear:(v:boolean)=>void}) {
  const {familia}=useFamiliaAtual();
  const dono=familia.papel==="dono";
  const uid=useUsuarioAtual().data?.uid;
  const [aberto,abrir]=useState(false);
  const [cursor,pagina]=useState("");
  const [alvo,selecionar]=useState("");
  const raiz="/api/familias/"+familia.id+"/importacoes";
  const membros=useMembros({familiaId:familia.id,enabled:aberto && dono});
  const cache=useQueryClient();
  const lista=useQuery({queryKey:["familia",familia.id,"importacoes",cursor],enabled:aberto,
    queryFn:()=>chamarApi<Registro[]>({caminho:raiz+(cursor?"?cursor="+cursor:""),metodo:"GET"})});
  const reversao=useMutation({
    mutationFn:({id,quantidade}:Registro)=>chamarApi({caminho:raiz+"/desfazer",metodo:"POST",corpo:{id,quantidade}}),
    onSuccess:async()=>{limpar();selecionar("");await cache.invalidateQueries({queryKey:["familia",familia.id]})},
    onSettled:()=>bloquear(false),
  });
  return <details id="historico-importacao" onToggle={e=>abrir(e.currentTarget.open)} className={classes.cartao+" text-sm"}>
    <summary className="cursor-pointer py-2 font-semibold">Histórico de importações</summary>
    {aberto && <fieldset disabled={ocupado || reversao.isPending} className="grid gap-3 min-w-0">
      {!dono && <p>Apenas o responsável pela família pode desfazer um lote.</p>}
      {lista.error?<button onClick={()=>void lista.refetch()}>Falha ao carregar. Tentar novamente</button>:
        !lista.data?<p>Carregando…</p>:!lista.data.length?<p>Sem importações nesta página.</p>:null}
      {lista.data?.map(r=><div className="border-t border-borda pt-3 grid gap-1 min-w-0" key={r.id}>
        <b className="break-all">{r.nome}</b>
        <span>{new Date(r.data).toLocaleString("pt-BR")} · {r.por===uid?"Você":membros.data?.find(m=>m.uid===r.por)?.email??"Membro "+r.por.slice(-6)}</span>
        <span>{r.tipo==="cartao"?"Cartão":"Conta"} · {r.quantidade} movimentos · {formatarCentavos(r.totalCentavos)} em valores absolutos{r.tipo==="cartao"?" com parcelas futuras":""}</span>
        {r.desfeita?<strong>Desfeita</strong>:dono && (alvo!==r.id?
          <button className={classes.linkDeAcao} onClick={()=>{reversao.reset();selecionar(r.id)}}>Desfazer lote</button>:
          <div className="grid gap-2">
            <p>Remover os lançamentos e parcelas deste lote e estornar as baixas bancárias? Ações separadas, como assinaturas e pagamentos de cartão, não serão desfeitas.</p>
            <button className={classes.botaoPerigoSuave} onClick={()=>{bloquear(true);reversao.mutate(r)}}>{reversao.isPending?"Desfazendo…":"Confirmar reversão"}</button>
            <button className={classes.botaoSecundario} onClick={()=>selecionar("")}>Cancelar</button>
            {reversao.error && <p role="alert">{reversao.error.message}</p>}
          </div>)}
      </div>)}
      {lista.data?.length===20 && <button onClick={()=>pagina(lista.data!.at(-1)!.id)}>Mais antigas</button>}
      {cursor && <button onClick={()=>pagina("")}>Voltar às recentes</button>}
    </fieldset>}
  </details>;
}
