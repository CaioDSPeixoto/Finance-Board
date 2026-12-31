/// <reference types="vite-plugin-pwa/vanillajs" />
import { useEffect, useState } from "react";
import { useIsMutating } from "@tanstack/react-query";
import { registerSW } from "virtual:pwa-register";
import { classes } from "../tema/classes";

let solicitada = false;
let pendente = false;
const evento = "caju:atualizacao";
function avisar(valor: boolean) {
  pendente = valor;
  window.dispatchEvent(new Event(evento));
}
const atualizar = registerSW({
  onNeedRefresh: () => avisar(true),
  onNeedReload() {
    if (solicitada) window.location.reload();
    else avisar(false);
  },
  onRegisteredSW(_, registro) {
    if (!registro) return;
    setInterval(() => {
      if (!document.hidden && navigator.onLine && !(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData) registro.update().catch(()=>{});
    }, 3600000);
  },
});

export function Atualizacao() {
  const [disponivel, mostrar] = useState(pendente);
  const salvando = useIsMutating();
  useEffect(() => {
    const sincronizar = () => mostrar(pendente);
    window.addEventListener(evento,sincronizar);
    sincronizar();
    return () => window.removeEventListener(evento,sincronizar);
  },[]);
  if (!disponivel) return null;
  return <aside className={classes.cartaoCompacto+" mx-4 mt-4 flex flex-wrap items-center justify-between gap-2 md:mx-8"}>
    Atualização disponível. Salve os formulários antes de recarregar.
    <button className={classes.linkDeAcao} disabled={salvando > 0} onClick={()=>{
      if (!window.confirm("A página será recarregada. Já salvou suas alterações?")) return;
      solicitada = true;
      void atualizar();
    }}>Atualizar agora</button>
  </aside>;
}
