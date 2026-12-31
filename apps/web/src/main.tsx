import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import { ErroDaApi } from "./api/cliente";
import { trocarUsuarioDaSessao } from "./api/usuario";
import "./estilos.css";
import { aplicarPreferencias } from "./tema/aplicarPreferencias";
import { aplicarCores, CORES_PADRAO } from "./tema/cores";
import { lerPreferenciasGuardadas } from "./utilidades/preferenciasGuardadas";
import { obterTextos } from "./textos";

const MAXIMO_DE_TENTATIVAS = 2;
const CODIGO_DE_SENHA_ERRADA = "credenciais_invalidas";

function aoFalhar(erro: Error) {
  const sessaoPerdida = erro instanceof ErroDaApi && erro.status === 401 && erro.codigo !== CODIGO_DE_SENHA_ERRADA;
  if (!sessaoPerdida) return;
  void trocarUsuarioDaSessao({ clienteDeConsultas, usuario: null });
}

const clienteDeConsultas = new QueryClient({
  queryCache: new QueryCache({ onError: aoFalhar }),
  mutationCache: new MutationCache({ onError: aoFalhar, onSuccess:()=>{
    if(navigator.userActivation?.isActive && !matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate?.(18);
  } }),
  defaultOptions: {
    // Não enfileirar alterações financeiras para outra sessão após reconectar.
    mutations: { networkMode: "always", retry: false },
    queries: {
      retry: (tentativas, erro) => !(erro instanceof ErroDaApi && erro.status >= 400 && erro.status < 500) && tentativas < MAXIMO_DE_TENTATIVAS,
    },
  },
});

// Teclados flutuantes podem reduzir apenas o viewport visual.
function ajustarTeclado(){
  const v=window.visualViewport;
  const campo=document.activeElement;
  const aberto=v && v.scale===1 && innerHeight-v.height>110 && campo instanceof HTMLElement && campo.matches("input,textarea,select");
  document.documentElement.style.setProperty("--teclado",aberto?(innerHeight-v.height-v.offsetTop)+"px":"0px");
  if(aberto) requestAnimationFrame(()=>campo.scrollIntoView({block:"nearest"}));
}
window.visualViewport?.addEventListener("resize",ajustarTeclado);
document.addEventListener("focusin",ajustarTeclado);
document.addEventListener("focusout",()=>requestAnimationFrame(ajustarTeclado));

const preferenciasGuardadas = lerPreferenciasGuardadas();
if (preferenciasGuardadas) aplicarPreferencias({ preferencias: preferenciasGuardadas });
else aplicarCores({ cores: CORES_PADRAO });
document.title = obterTextos().geral.nomeDoApp;
document.documentElement.lang = obterTextos().formato.localidade;
const raiz = document.getElementById("raiz");
if (!raiz) throw new Error("Elemento #raiz não encontrado no index.html");

createRoot(raiz).render(
  <StrictMode>
    <QueryClientProvider client={clienteDeConsultas}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
