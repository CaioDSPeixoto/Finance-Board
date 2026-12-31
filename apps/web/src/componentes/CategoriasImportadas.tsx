import { useEffect, useState } from "react";
import { useCategorias } from "../api/financeiro";
import { useUsuarioAtual } from "../api/usuario";
import { classes } from "../tema/classes";
import { estabelecimento, sugerirCategoria } from "../utilidades/sugestoesImportacao";
import type { Movimento } from "../utilidades/importarExtrato";

type Linha = Movimento & {chave:string};

export function useCategoriasImportadas(familiaId:string,linhas:Linha[],cartao:boolean,alterou:()=>void) {
  const categorias = useCategorias({familiaId}).data ?? [];
  const uid = useUsuarioAtual().data?.uid;
  const prefixo = "caju-cat:"+uid+":"+familiaId+":";
  const [lembrar,ativar] = useState(false);
  const [memoria,guardar] = useState<Record<string,string>>({});
  const [escolhas,escolher] = useState<Record<string,string>>({});
  const [falha,avisar] = useState(false);
  function chave(m:Linha) {return (!cartao && m.valor>0?"entrada":"despesa")+":"+estabelecimento(m.titulo)}
  async function indice(nome:string) {
    const hash = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(prefixo+nome));
    return prefixo+Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,"0")).join("");
  }
  const nomes = JSON.stringify([...new Set(linhas.map(chave))]);
  useEffect(()=>{
    let ativo = true;
    if (uid) void Promise.all((JSON.parse(nomes) as string[]).map(async nome=>[nome,localStorage.getItem(await indice(nome))??""]))
      .then(itens=>{if(ativo)guardar(Object.fromEntries(itens))}).catch(()=>avisar(true));
    return ()=>{ativo=false};
  },[nomes,prefixo]);
  useEffect(()=>{
    function atualizar(event:Event){
      const {origem,nome,valor}=(event as CustomEvent).detail;
      if(origem===prefixo && (JSON.parse(nomes) as string[]).includes(nome)){
        guardar(antes=>({...antes,[nome]:valor}));
        alterou();
      }
    }
    window.addEventListener("caju-categoria",atualizar);
    return ()=>window.removeEventListener("caju-categoria",atualizar);
  },[prefixo,nomes,alterou]);
  function opcoes(m:Linha) {
    return categorias.filter(c=>c.tipo===(!cartao && m.valor>0?"entrada":"despesa"));
  }
  function categoria(m:Linha) {
    const id = escolhas[m.chave] ?? (memoria[chave(m)] || sugerirCategoria(m.titulo,!cartao && m.valor>0));
    return opcoes(m).some(c=>c.id===id)?id:undefined;
  }
  async function salvar(m:Linha) {
    if (!uid || !lembrar || escolhas[m.chave]===undefined || !estabelecimento(m.titulo)) return;
    try {
      const k = await indice(chave(m));
      const valor = categoria(m);
      if (valor) localStorage.setItem(k,valor);
      else localStorage.removeItem(k);
      window.dispatchEvent(new CustomEvent("caju-categoria",{detail:{origem:prefixo,nome:chave(m),valor:valor??""}}));
    } catch { avisar(true); }
  }
  return {categoria,salvar,
    preferencia:<div className="text-sm">
      <label><input type="checkbox" checked={lembrar} onChange={e=>ativar(e.target.checked)}/> Lembrar categorias que eu corrigir neste navegador</label>
      {falha && <p role="status">Memória local indisponível.</p>}
    </div>,
    campo:(m:Linha)=>{
      const outras=escolhas[m.chave] && estabelecimento(m.titulo) ? linhas.filter(l=>chave(l)===chave(m) && escolhas[l.chave]===undefined && categoria(l)!==categoria(m)) : [];
      return <><label className="grid gap-1 text-sm">{escolhas[m.chave]!==undefined?"Categoria":memoria[chave(m)]?"Categoria lembrada":categoria(m)?"Categoria sugerida":"Categoria"}
      <select className={classes.selecao+" w-full"} value={categoria(m)??""} onChange={e=>{escolher({...escolhas,[m.chave]:e.target.value});alterou()}}>
        <option value="">Sem sugestão</option>
        {opcoes(m).map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}
      </select></label>
      {!!outras.length && <button type="button" className={classes.linkDeAcao} onClick={()=>{
        escolher({...escolhas,...Object.fromEntries(outras.map(l=>[l.chave,escolhas[m.chave]!]))});
        alterou();
      }}>Aplicar a mais {outras.length} do mesmo estabelecimento neste arquivo</button>}</>;
    }};
}
