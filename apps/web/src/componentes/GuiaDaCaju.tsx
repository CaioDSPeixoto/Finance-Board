import { useEffect, useRef, useState } from "react";
import { useUsuarioAtual } from "../api/usuario";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";

const humores = ["livro", "recibo", "pensando", "muda"] as const;

export function GuiaDaCaju({ convite = false }: { convite?: boolean }) {
  const t = useTextos().caju;
  const usuario = useUsuarioAtual();
  const chave = "caju-guia-v1-" + usuario.data?.uid;
  const [visto, marcar] = useState(() => {
    try { return localStorage.getItem(chave) === "sim"; } catch { return false; }
  });
  const [aberto, abrir] = useState(false);
  const [indice, ir] = useState(0);
  const janela = useRef<HTMLDialogElement>(null);
  const passo = t.passos[indice]!;
  const ultimo = indice === t.passos.length - 1;
  useEffect(() => {
    const el = janela.current;
    if (!aberto || !el) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    return () => { el.close(); document.body.style.overflow = anterior; };
  }, [aberto]);

  function fechar() {
    try { localStorage.setItem(chave, "sim"); } catch { /* Sem armazenamento persistente. */ }
    marcar(true);
    abrir(false);
  }

  if (!usuario.data || (convite && visto)) return null;
  return <>
    <button type="button" className={convite ? classes.linkDeAcao + " text-sm" : classes.botaoSecundario}
      aria-haspopup="dialog" onClick={() => { ir(0); abrir(true); }}>
      {!convite && <img src="/caju-64.png" alt="" className="h-8 w-8" />}
      {convite ? t.conhecer : t.guia}
    </button>
    {aberto && <dialog ref={janela} aria-label={t.guia}
      onCancel={e => { e.preventDefault(); fechar(); }}
      className="m-auto max-h-[90dvh] w-[min(92vw,26rem)] overflow-y-auto rounded-3xl border border-borda bg-superficie p-0 text-texto backdrop:bg-sobreposicao">
      <div className="flex min-h-14 items-center justify-between gap-2 px-5">
        <span className={classes.textoPequenoSuave}>{t.passo(indice + 1,t.passos.length)}</span>
        {!ultimo && <button className={classes.linkDeAcao} onClick={fechar}>{t.pular}</button>}
      </div>
      <div className="flex gap-1.5 px-5" aria-hidden>
        {t.passos.map((p,i) => <span key={p.titulo} className={"h-1 flex-1 rounded-full " + (i <= indice ? "bg-destaque" : "bg-borda")} />)}
      </div>
      <div className="flex flex-col items-center gap-4 p-6 text-center" aria-live="polite" aria-atomic="true">
        <ExpressaoDaCaju key={indice} grande tipo={humores[indice] ?? "oi"} />
        <h2 className="text-2xl font-bold tracking-tight">{passo.titulo}</h2>
        <p>{passo.texto}</p>
        <p className={classes.textoPequenoSuave}>{t.leitura}</p>
      </div>
      <div className="flex gap-3 px-5 pb-5">
        {indice > 0 && <button className={classes.botaoSecundario} onClick={() => ir(indice-1)}>{t.voltar}</button>}
        <button className={classes.botaoPrimario + " flex-1"} onClick={() => ultimo ? fechar() : ir(indice+1)}>{ultimo ? t.concluir : t.proximo}</button>
      </div>
    </dialog>}
  </>;
}
