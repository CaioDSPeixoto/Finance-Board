import { useSyncExternalStore } from "react";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

const chave = "caju-frequencia";
const modos = ["sempre", "diaria", "contexto", "manual"] as const;
type Modo = typeof modos[number];
let temporario: Modo | undefined;

function ler(): Modo {
  if (temporario) return temporario;
  try {
    const valor = localStorage.getItem(chave);
    return modos.find(m => m === valor) ?? "sempre";
  } catch { return "sempre"; }
}

function observar(atualizar: () => void) {
  window.addEventListener(chave, atualizar);
  window.addEventListener("storage", atualizar);
  return () => {
    window.removeEventListener(chave, atualizar);
    window.removeEventListener("storage", atualizar);
  };
}

export function useFrequenciaDaCaju() {
  return useSyncExternalStore(observar, ler, () => "sempre" as const);
}

export function PreferenciasDaCaju() {
  const t = useTextos().caju;
  const modo = useFrequenciaDaCaju();
  function escolher(valor: Modo) {
    try {
      localStorage.setItem(chave, valor);
      temporario = undefined;
      localStorage.removeItem("caju-recolhida");
      localStorage.removeItem("caju-plano-recolhida");
    } catch { temporario = valor; }
    window.dispatchEvent(new Event(chave));
  }
  return <fieldset className={classes.cartao}>
    <legend className="px-2 font-semibold">{t.frequencia}</legend>
    {modos.map(m => <label key={m} className="flex min-h-11 cursor-pointer items-center gap-3">
      <input type="radio" name={chave} checked={modo === m} onChange={() => escolher(m)} />
      {t.modos[m]}
    </label>)}
    <p className={classes.ajudaDoCampo}>{t.local}</p>
  </fieldset>;
}
