import { versao } from "../versao";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { chamarApi } from "../api/cliente";
import type { components } from "../api/tipos-gerados";
import { useUsuarioAtual } from "../api/usuario";
import { classes } from "../tema/classes";

type Chamado=components["schemas"]["Chamado"];
type Mensagem=components["schemas"]["MensagemChamado"];
const rotulos={aberto:"Aberto",respondido:"Respondido",finalizado:"Finalizado",encerrado:"Encerrado"};
const quando=(data:string)=>new Date(data).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"});
const consultar=<T,>(caminho:string)=>chamarApi<T>({metodo:"GET",caminho:"/api/chamados"+caminho});
const escopo=(admin:boolean)=>"?admin="+(admin?"sim":"nao");

export default function Chamados({admin=false}:{admin?:boolean}) {
  const usuario=useUsuarioAtual().data;
  const [params,definir]=useSearchParams();
  const alvo=params.get("chamado")??"";
  const id=(!admin && alvo==="novo") || /^\d{13}-[\da-f-]{36}$/.test(alvo) ? alvo : "";
  function abrir(valor:string){ definir(valor?{chamado:valor}:{}) }
  const [busca,pesquisar]=useState("");
  const [estado,filtrar]=useState("");
  const chave=["chamados",usuario?.uid,admin];
  const lista=useInfiniteQuery({queryKey:[...chave,"lista"],enabled:!id,
    initialPageParam:"",
    queryFn:({pageParam})=>consultar<Chamado[]>(escopo(admin)+(pageParam?"&cursor="+pageParam:"")),
    getNextPageParam:pagina=>pagina.length===20?pagina.at(-1)?.id:undefined});
  const termo=busca.trim().replace(/^#/,"").toLocaleLowerCase("pt-BR");
  const pendente=admin?"aberto":"respondido";
  const itens=Array.from(new Map((lista.data?.pages.flat()??[]).map(t=>[t.id,t])).values())
    .filter(t=>(!estado || t.estado===estado) && (t.titulo.toLocaleLowerCase("pt-BR").includes(termo) || t.id.includes(termo)))
    .sort((a,b)=>Number(b.estado===pendente)-Number(a.estado===pendente)||b.atualizadoEm.localeCompare(a.atualizadoEm));
  const detalhe=useQuery({queryKey:[...chave,id],enabled:!!id && id!=="novo",
    queryFn:()=>consultar<{chamado:Chamado;mensagens:Mensagem[]}>("/"+id+escopo(admin))});
  const atual=detalhe.data?.chamado;
  function selecionar(id:string){abrir(id);window.scrollTo(0,0)}
  return <main className={classes.pagina}>
    {id?<button className={classes.linkDeAcao+" justify-self-start"} onClick={()=>selecionar("")}>← Chamados</button>:
      <Link className={classes.linkDeAcao} to="/menu">← Menu</Link>}
    <h1 className={classes.tituloDaPagina}>{admin?"Gerenciar chamados":"Sugestões e problemas"}</h1>
    {!id?<><section data-guia="suporte" className={classes.cartao+" grid gap-2"}>
      {admin?<p>Primeiro, os chamados que aguardam a equipe.</p>:<>
        <p>Envie uma ideia ou relate um erro. Só você e os administradores podem ver esta conversa.</p>
        <button className={classes.botaoPrimario} onClick={()=>selecionar("novo")}>Abrir chamado</button>
      </>}
    </section>
    <div className="flex items-center justify-between"><h2 className="font-semibold">{admin?"Todos os chamados":"Meus chamados"}</h2>
      <button className={classes.linkDeAcao} onClick={()=>void lista.refetch()} disabled={lista.isFetching}>Atualizar</button></div>
    <div className="grid gap-2 sm:grid-cols-2">
      <input type="search" className={classes.campo} value={busca} onChange={e=>pesquisar(e.target.value)} aria-label="Buscar chamados" placeholder="Assunto ou número"/>
      <select aria-label="Filtrar chamados" className={classes.selecao} value={estado} onChange={e=>filtrar(e.target.value)}>
        <option value="">Todas as situações</option>
        <option value="aberto">Aguardando equipe</option>
        <option value="respondido">{admin?"Aguardando solicitante":"Aguardando você"}</option>
        <option value="finalizado">Finalizados</option><option value="encerrado">Encerrados</option>
      </select>
      {(busca || estado) && <button className={classes.linkDeAcao} onClick={()=>{pesquisar("");filtrar("")}}>Limpar filtros</button>}
    </div>
    {lista.error?<p role="alert">{lista.error.message}</p>:lista.isPending?<p>Carregando…</p>:!itens.length?<p>Nenhum resultado entre os chamados carregados.</p>:
      itens.map(t=><button key={t.id} className={classes.cartao+" grid gap-2 text-left [overflow-wrap:anywhere]"} onClick={()=>selecionar(t.id)}>
        <span className="flex flex-wrap justify-between gap-1 text-sm">{t.categoria==="erro"?"Problema":"Sugestão"} · #{t.id.slice(-6)}
          <b className="text-destaque-claro">{t.estado==="aberto"?"Aguardando equipe":t.estado==="respondido"?(admin?"Aguardando solicitante":"Aguardando você"):rotulos[t.estado]}</b></span>
        <strong>{t.titulo}</strong><span className={classes.textoPequenoSuave}>Última atualização · {quando(t.atualizadoEm)}</span>
      </button>)}
    {lista.hasNextPage && <button className={classes.botaoSecundario} disabled={lista.isFetching} onClick={()=>void lista.fetchNextPage()}>Carregar mais e incluir na busca</button>}
    </>:id==="novo"?<Formulario admin={false} concluir={t=>selecionar(t.id)}/>:
      detalhe.error?<button onClick={()=>void detalhe.refetch()}>Não foi possível abrir. Tentar novamente</button>:!atual?<p>Carregando…</p>:<>
        <section className={classes.cartao+" grid gap-1 [overflow-wrap:anywhere]"}>
          <h2 className="font-semibold">#{id.slice(-6)} · {atual.titulo}</h2>
          <p>{rotulos[atual.estado]} · {quando(atual.criadoEm)}{atual.versaoApp && " · App v"+atual.versaoApp}</p>
          <button className={classes.linkDeAcao} onClick={()=>void detalhe.refetch()}>Atualizar conversa</button>
        </section>
        {detalhe.data?.mensagens.map(m=><article key={m.numero} className={(m.admin?classes.cartaoDestaque:classes.cartao)+" grid gap-2"}>
          <header className="text-sm">{m.admin?"Equipe":admin?"Solicitante":"Você"} · {quando(m.data)} · {rotulos[m.estado]}</header>
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.texto}</p>
          {m.imagem && <Imagem id={id} numero={m.numero} admin={admin}/>}
        </article>)}
        {atual.estado==="encerrado" || atual.versao>=100?<p>Conversa encerrada. Para continuar, abra um novo chamado.</p>:
          atual.estado==="finalizado"?<Reabrir admin={admin} atual={atual} atualizar={()=>void detalhe.refetch()}/>:
          <Formulario key={id} admin={admin} atual={atual} concluir={()=>void detalhe.refetch()}/>}
      </>}
  </main>;
}

function Imagem({id,numero,admin}:{id:string;numero:number;admin:boolean}){
  const [visivel,mostrar]=useState(false);
  const uid=useUsuarioAtual().data?.uid;
  const imagem=useQuery({queryKey:["chamados",uid,admin,id,numero],enabled:visivel,staleTime:Infinity,gcTime:0,
    queryFn:()=>consultar<{imagem:string}>("/"+id+"/imagens/"+numero+escopo(admin))});
  return <><button className={classes.linkDeAcao} onClick={()=>mostrar(!visivel)}>{visivel?"Fechar imagem":"Ver imagem"}</button>
    {visivel && (imagem.data?<img className="w-full rounded-xl" alt="Imagem anexada à mensagem" src={"data:image/jpeg;base64,"+imagem.data.imagem}/>:
      <p>{imagem.error?"Falha ao carregar a imagem.":"Carregando imagem…"}</p>)}</>;
}

async function compactar(f:File){
  if(!["image/png","image/jpeg","image/webp"].includes(f.type)||f.size>10*1024*1024)
    throw Error("Escolha um PNG, JPEG ou WebP de até 10 MB.");
  const foto=await createImageBitmap(f);
  try {
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d")!;
    for(const lado of [1800,1400,1000,720]){
      const escala=Math.min(1,lado/Math.max(foto.width,foto.height));
      canvas.width=Math.max(1,Math.round(foto.width*escala));
      canvas.height=Math.max(1,Math.round(foto.height*escala));
      ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(foto,0,0,canvas.width,canvas.height);
      const base=canvas.toDataURL("image/jpeg",0.83).split(",")[1];
      if(base && base.length<=450000)return base;
    }
    throw Error("Recorte a imagem para diminuir o tamanho.");
  } finally {foto.close()}
}

function Formulario({admin,atual,concluir}:{admin:boolean;atual?:Chamado;concluir:(t:Chamado)=>void}){
  const [imagem,anexar]=useState("");
  const [erro,avisar]=useState("");
  const [ocupado,bloquear]=useState(false);
  const cache=useQueryClient();
  async function enviar(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(ocupado)return;
    const form=e.currentTarget;
    const dados=Object.fromEntries(new FormData(form));
    bloquear(true);avisar("");
    try{
      const salvo=await chamarApi<Chamado>({metodo:"POST",caminho:"/api/chamados",corpo:{...dados,imagem:imagem||undefined,
        ...(atual?{acao:"responder",id:atual.id,admin,versao:atual.versao}:{acao:"criar",versaoApp:versao})}});
      form.reset();anexar("");
      await cache.invalidateQueries({queryKey:["chamados"],refetchType:"none"});
      void cache.invalidateQueries({queryKey:["avisosChamados"]});
      concluir(salvo);
    }catch(e){avisar((e as Error).message)}
    finally{bloquear(false)}
  }
  return <form onSubmit={enviar} className={classes.cartao}>
    <fieldset disabled={ocupado} className="grid min-w-0 gap-3">
      {!atual && <>
        <label>Tipo<select name="categoria" className={classes.selecao+" w-full"}><option value="sugestao">Sugestão de melhoria</option><option value="erro">Relatar problema</option></select></label>
        <label>Assunto<input className={classes.campo} name="titulo" minLength={3} maxLength={110} required/></label>
      </>}
      <label>{atual?"Resposta":"Conte o que gostaria de melhorar ou o que aconteceu"}
        <textarea name="texto" className={classes.campo} rows={4} required maxLength={3500} placeholder={atual?"Escreva sua resposta":"Em qual tela? O que você esperava? O que aconteceu?"}/>
      </label>
      <p className={classes.ajudaDoCampo}>Não envie senhas ou dados bancários. Oculte informações pessoais no print antes de anexar.</p>
      <label className={classes.botaoSecundario+" cursor-pointer focus-within:ring-2"}>Anexar imagem
        <input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
          const f=e.target.files?.[0];e.target.value="";if(!f)return;
          bloquear(true);avisar("");anexar("");
          try{anexar(await compactar(f))}catch(e){avisar((e as Error).message)}finally{bloquear(false)}
        }}/>
      </label>
      {imagem && <><img alt="Prévia do anexo" className="max-h-56 max-w-full rounded-xl" src={"data:image/jpeg;base64,"+imagem}/>
        <button type="button" className={classes.linkDeAcao} onClick={()=>anexar("")}>Remover imagem</button></>}
      {admin && <label>Após enviar<select className={classes.selecao+" w-full"} name="estado" required>
        <option value="respondido">Aguardar resposta</option><option value="finalizado">Finalizar como resolvido</option>
        <option value="encerrado">Encerrar definitivamente</option>
      </select><span className={classes.ajudaDoCampo}>O usuário pode reabrir um chamado finalizado. Encerrar impede novas mensagens.</span></label>}
      <button className={classes.botaoPrimario}>{ocupado?"Processando…":atual?"Enviar resposta":"Enviar chamado"}</button>
      {erro && <p role="alert">{erro}</p>}
    </fieldset>
  </form>;
}

function Reabrir({admin,atual,atualizar}:{admin:boolean;atual:Chamado;atualizar:()=>void}) {
  const cache=useQueryClient();
  const [erro,avisar]=useState("");
  const [ocupado,bloquear]=useState(false);
  async function reabrir(){
    bloquear(true);
    try {
      await chamarApi({metodo:"POST",caminho:"/api/chamados",corpo:{acao:"reabrir",id:atual.id,versao:atual.versao,admin}});
      void cache.invalidateQueries({queryKey:["avisosChamados"]});
      void cache.invalidateQueries({queryKey:["chamados"],refetchType:"none"});
      atualizar();
    }catch(e){avisar((e as Error).message)}
    finally{bloquear(false)}
  }
  if(atual.versao>=99) return <p>Limite da conversa atingido. Abra outro chamado.</p>;
  return <section className={classes.cartao+" grid gap-3"}>
    <p>Chamado finalizado. Reabra a conversa para enviar uma nova mensagem.</p>
    <button disabled={ocupado} className={classes.botaoSecundario} onClick={reabrir}>Reabrir chamado</button>
    {erro && <p role="alert">{erro}</p>}
  </section>;
}
