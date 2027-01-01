import { Fala } from "../componentes/Radical";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useUsuarioAtual } from "../api/usuario";
import { ExpressaoDaCaju } from "../componentes/ExpressaoDaCaju";
import { classes } from "../tema/classes";
import { marcador } from "../versao";
import releases from "../releases.json";

export function Anuncio({ uid,aoFechar }: { uid: string; aoFechar:()=>void }) {
  const [aberto, mostrar] = useState(() => !marcador(uid,"anunciada") && !marcador(uid,"lida"));
  const janela=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialogo=janela.current;
    if(!aberto || !dialogo) return;
    const anterior=document.body.style.overflow;
    dialogo.showModal();
    document.body.style.overflow="hidden";
    return ()=>{dialogo.close();document.body.style.overflow=anterior};
  },[aberto]);
  function fechar(){
    marcador(uid,"anunciada",true);
    marcador(uid,"lida",true);
    mostrar(false);
    aoFechar();
  }
  if(!aberto) return null;
  return <dialog ref={janela} aria-labelledby="titulo-novidades" onCancel={e=>{e.preventDefault();fechar()}}
    className="m-auto max-h-[84dvh] w-[92vw] max-w-lg overflow-y-auto rounded-3xl border border-borda bg-superficie text-texto backdrop:bg-black/60">
    <header className="sticky top-0 flex items-center gap-3 border-b border-borda bg-superficie p-4">
      <ExpressaoDaCaju tipo="novidades"/>
      <h1 id="titulo-novidades" className="flex-1 font-bold"><Fala tom="festa"/>Novidades da Caju</h1>
      <button className={classes.botaoDeIcone} onClick={fechar} aria-label="Fechar novidades">✕</button>
    </header>
    <div className="grid gap-3 p-5">
      <Notas item={releases[0]!} aoSeguir={fechar}/>
      <button className={classes.botaoSecundario} onClick={fechar}>Entendi</button>
    </div>
  </dialog>;
}

const grupos = { novidades:"Novidades", melhorias:"Melhorias", correcoes:"Correções" } as const;
function Notas({ item,aoSeguir }: { aoSeguir?:()=>void; item: typeof releases[number] }) {
  return <div className="grid gap-5">
    <p className={classes.textoSuave}>v{item.versao} · {item.data.split("-").reverse().join("/")}</p>
    <h2 className="text-xl font-bold">{item.titulo}</h2>
    {(Object.keys(grupos) as (keyof typeof grupos)[]).map(k => item[k].length > 0 &&
      <section key={k}>
        <h3 className="font-bold text-destaque-claro">{grupos[k]}</h3>
        <ul className="mt-2 grid list-disc gap-2 pl-5">{item[k].map(t=><li key={t}>{t}</li>)}</ul>
      </section>)}
    <Link className={classes.botaoPrimario} onClick={aoSeguir} to={item.acao.rota}>{item.acao.texto}</Link>
  </div>;
}

export function Novidades() {
  const uid = useUsuarioAtual().data?.uid;
  useEffect(()=>{ if(uid) marcador(uid,"lida",true) },[uid]);
  return <main className={classes.pagina}>
    <header className="flex items-center gap-3">
      <ExpressaoDaCaju tipo="novidades" />
      <h1 className={classes.tituloDaPagina}><Fala tom="festa"/>Novidades da Caju</h1>
    </header>
    <article className={classes.cartao}><Notas item={releases[0]!} /></article>
    {releases.slice(1).map(item=><details key={item.versao} className={classes.cartao}>
      <summary className="cursor-pointer font-semibold">v{item.versao} · {item.titulo}</summary>
      <Notas item={item}/>
    </details>)}
    <Link className={classes.linkDeAcao} to="/menu">Voltar ao menu</Link>
  </main>;
}
