import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useUsuarioAtual } from "../api/usuario";
import { ExpressaoDaCaju } from "../componentes/ExpressaoDaCaju";
import { classes } from "../tema/classes";
import { marcador, versao } from "../versao";
import releases from "../releases.json";

export function Anuncio({ uid }: { uid: string }) {
  const [aberto, mostrar] = useState(() => !marcador(uid,"anunciada") && !marcador(uid,"lida"));
  useEffect(() => { if (aberto) marcador(uid,"anunciada",true) }, [uid,aberto]);
  if (!aberto) return null;
  return <aside className={classes.cartaoCompacto+" mx-4 mt-4 flex items-center gap-3 md:mx-8"}>
    <ExpressaoDaCaju tipo="novidades" />
    <div><strong>Tem novidade na v{versao}!</strong>
      <div className="flex flex-wrap gap-x-4 text-sm">
        <Link className={classes.linkDeAcao+" py-2"} to="/novidades">Ver novidades</Link>
        <button className="py-2" onClick={()=>mostrar(false)}>Agora não</button>
      </div>
    </div>
  </aside>;
}

const grupos = { novidades:"Novidades", melhorias:"Melhorias", correcoes:"Correções" } as const;
function Notas({ item }: { item: typeof releases[number] }) {
  return <div className="grid gap-5">
    <p className={classes.textoSuave}>v{item.versao} · {item.data.split("-").reverse().join("/")}</p>
    <h2 className="text-xl font-bold">{item.titulo}</h2>
    {(Object.keys(grupos) as (keyof typeof grupos)[]).map(k => item[k].length > 0 &&
      <section key={k}>
        <h3 className="font-bold text-destaque-claro">{grupos[k]}</h3>
        <ul className="mt-2 grid list-disc gap-2 pl-5">{item[k].map(t=><li key={t}>{t}</li>)}</ul>
      </section>)}
    <Link className={classes.botaoPrimario} to={item.acao.rota}>{item.acao.texto}</Link>
  </div>;
}

export function Novidades() {
  const uid = useUsuarioAtual().data?.uid;
  useEffect(()=>{ if(uid) marcador(uid,"lida",true) },[uid]);
  return <main className={classes.pagina}>
    <header className="flex items-center gap-3">
      <ExpressaoDaCaju tipo="novidades" />
      <h1 className={classes.tituloDaPagina}>Novidades da Caju</h1>
    </header>
    <article className={classes.cartao}><Notas item={releases[0]!} /></article>
    {releases.slice(1).map(item=><details key={item.versao} className={classes.cartao}>
      <summary className="cursor-pointer font-semibold">v{item.versao} · {item.titulo}</summary>
      <Notas item={item}/>
    </details>)}
    <Link className={classes.linkDeAcao} to="/menu">Voltar ao menu</Link>
  </main>;
}
