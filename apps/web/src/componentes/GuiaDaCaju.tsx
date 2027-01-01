import { Fala } from "../componentes/Radical";
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { pode } from "../api/financeiro";
import { useUsuarioAtual } from "../api/usuario";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";

const Contexto = createContext({ iniciar: () => {}, visto: false, ativo: false });
export function useGuiaAtivo() { return useContext(Contexto).ativo; }

type Sessao = { origem: string; indice: number; rolagem: number };

export function PasseioDaCaju({ children }: { children: ReactNode }) {
  const { familia } = useFamiliaAtual();
  const usuario = useUsuarioAtual();
  const chave = "caju-guia-v2-" + usuario.data?.uid;
  const t = useTextos().caju;
  const navegar = useNavigate();
  const local = useLocation();
  const [sessao, definir] = useState<Sessao>();
  const [dispensado, marcar] = useState(false);
  const passos = t.passos.filter(p => p.alvo !== "lancar" || pode(familia, "lancar", "comprar", "fixos"));
  const indice = sessao?.indice ?? 0;
  const passo = passos[indice];
  const anterior = useRef<HTMLElement | null>(null);
  let visto = dispensado;
  try { visto ||= localStorage.getItem(chave) === "sim"; } catch { /* Apenas nesta sessão. */ }

  function ir(n: number) {
    const destino = passos[n];
    if (!destino) return;
    if (!sessao) anterior.current = document.activeElement as HTMLElement;
    definir({ origem: sessao?.origem ?? local.pathname + local.search + local.hash,
      rolagem: sessao?.rolagem ?? window.scrollY, indice: n });
    if (local.pathname !== destino.rota) void navegar(destino.rota, { replace: true });
  }

  function fechar() {
    if (!sessao) return;
    try { localStorage.setItem(chave, "sim"); } catch { /* Apenas nesta sessão. */ }
    marcar(true);
    definir(undefined);
    void navegar(sessao.origem, { replace: true });
    requestAnimationFrame(() => {
      window.scrollTo(0, sessao.rolagem);
      const alvo = anterior.current?.isConnected ? anterior.current : document.querySelector<HTMLElement>("[data-abrir-guia], main h1");
      if (alvo) {
        if (alvo.tagName === "H1") alvo.tabIndex = -1;
        alvo.focus({ preventScroll: true });
      }
    });
  }

  return <Contexto.Provider value={{ iniciar: () => ir(0), visto, ativo: !!sessao }}>
    {children}
    {sessao && passo && <Etapa key={passo.alvo} alvo={passo.alvo} titulo={passo.titulo} texto={passo.texto}
      pronta={local.pathname === passo.rota} indice={indice} total={passos.length} ir={ir} fechar={fechar} />}
  </Contexto.Provider>;
}

function Etapa({ alvo, titulo, texto, pronta, indice, total, ir, fechar }: {
  alvo: string; titulo: string; texto: string; pronta: boolean; indice: number; total: number;
  ir: (n: number) => void; fechar: () => void;
}) {
  const textos = useTextos();
  const t = textos.caju;
  const janela = useRef<HTMLDialogElement>(null);
  const avancar = useRef<HTMLButtonElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const foco = useRef<HTMLDivElement>(null);
  const [estado, atualizar] = useState<"espera" | "visivel" | "ausente">("espera");
  const final = indice === total - 1;

  useLayoutEffect(() => {
    const dialogo = janela.current!;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogo.showModal();
    avancar.current?.focus({ preventScroll: true });
    return () => { dialogo.close(); document.body.style.overflow = anterior; };
  }, []);

  useLayoutEffect(() => {
    if (!pronta) return;
    const inicio = performance.now();
    let quadro = 0;
    let ultimo: HTMLElement | undefined;
    let ajuste = false;
    function posicionar() {
      const destaque = foco.current!;
      const caixa = painel.current!;
      const elemento = Array.from(document.querySelectorAll<HTMLElement>('[data-guia="' + alvo + '"]'))
        .find(el => el.getClientRects().length && el.getBoundingClientRect().width > 0);
      if (!elemento) {
        destaque.hidden = true;
        if (performance.now() - inicio > 3000) atualizar("ausente");
      } else {
        if (elemento !== ultimo) {
          elemento.scrollIntoView({ block: "center", behavior: "instant" });
          ultimo = elemento;
          ajuste = false;
          atualizar("visivel");
        }
        const r = elemento.getBoundingClientRect();
        const h = window.innerHeight;
        const altura = caixa.offsetHeight;
        const abaixo = h - r.bottom >= r.top;
        const y = abaixo ? Math.min(h - altura - 10, r.bottom + 20) : Math.max(10, r.top - altura - 20);
        if (r.top < 62 || (abaixo && y < r.bottom + 10) || (!abaixo && y + altura > r.top - 10)) {
          const ideal = abaixo ? 76 : h - r.height - 100;
          if (!ajuste && Math.abs(r.top - ideal) > 1 && !elemento.closest(".sticky,aside")) {
            ajuste = true;
            window.scrollBy(0, r.top - ideal);
          }
        }
        destaque.hidden = false;
        Object.assign(destaque.style, { left: r.left - 5 + "px", top: r.top - 5 + "px",
          width: r.width + 10 + "px", height: r.height + 10 + "px" });
        caixa.style.top = Math.max(8, y) + "px";
        caixa.style.left = Math.max(10, Math.min(window.innerWidth - caixa.offsetWidth - 10, r.left + r.width / 2 - caixa.offsetWidth / 2)) + "px";
      }
      if (performance.now() - inicio < (elemento ? 600 : 3200)) quadro = requestAnimationFrame(posicionar);
    }
    function recalcular() { cancelAnimationFrame(quadro); quadro = requestAnimationFrame(posicionar); }
    const mudancas = new MutationObserver(recalcular);
    mudancas.observe(document.body, { childList: true, subtree: true });
    const observador = new ResizeObserver(recalcular);
    observador.observe(painel.current!);
    observador.observe(document.body);
    window.addEventListener("resize", recalcular);
    window.addEventListener("scroll", recalcular);
    posicionar();
    return () => {
      mudancas.disconnect();
      observador.disconnect();
      cancelAnimationFrame(quadro);
      window.removeEventListener("resize", recalcular);
      window.removeEventListener("scroll", recalcular);
    };
  }, [pronta, alvo]);

  return <dialog ref={janela} className="guia-caju" aria-labelledby="titulo-guia" aria-describedby="texto-guia"
    onCancel={e => { e.preventDefault(); fechar(); }}>
    <div hidden ref={foco} className="guia-alvo" />
    <div ref={painel} className="guia-painel rounded-3xl border border-borda bg-superficie p-4 text-texto shadow-xl">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-destaque-claro">{t.passo(indice + 1, total)}</span>
        <button type="button" className={classes.linkDeAcao} onClick={fechar}>{t.pular}</button>
      </div>
      <progress aria-label={t.guia} className="block h-1.5 w-full accent-destaque" value={indice+1} max={total} />
      <div className="my-4 flex items-start gap-3" aria-live="polite">
        <ExpressaoDaCaju tipo={final ? "muda" : "livro"} />
        <div><h2 className="text-lg font-black" id="titulo-guia">{titulo}</h2>
          <p className="mt-1 text-sm" id="texto-guia">{estado === "espera" ? textos.geral.carregando : estado === "ausente" ? t.indisponivel : <><Fala tom="guia"/>{texto}</>}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {indice > 0 && <button className={classes.botaoSecundario} onClick={() => ir(indice-1)}>{t.voltar}</button>}
        <button ref={avancar} className={classes.botaoPrimario + " flex-1"} onClick={() => final ? fechar() : ir(indice+1)}>{final ? t.concluir : t.proximo}</button>
      </div>
    </div>
  </dialog>;
}

export function GuiaDaCaju({ convite = false }: { convite?: boolean }) {
  const t = useTextos().caju;
  const { iniciar, visto, ativo } = useContext(Contexto);
  if (convite && visto) return null;
  return <button type="button" data-abrir-guia aria-haspopup="dialog" disabled={ativo} onClick={iniciar}
    className={convite ? classes.linkDeAcao : classes.botaoSecundario + " w-full"}>
    {!convite && <ExpressaoDaCaju pequena tipo="livro" />}
    {convite ? t.conhecer : t.guia}
  </button>;
}
