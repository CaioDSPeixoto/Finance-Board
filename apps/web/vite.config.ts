import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { CORES_PADRAO } from "./src/tema/cores";
import { ptBR } from "./src/textos/pt-BR";

export default defineConfig(({ command, mode }) => {
  const variaveis = loadEnv(mode, ".", "");
  const destinoDaApi = variaveis.API_LOCAL_URL;
  if (command === "serve" && !destinoDaApi) {
    throw new Error("Variável de ambiente ausente: API_LOCAL_URL (veja .env.example)");
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: "autoUpdate",
        manifest: {
          name: ptBR.geral.nomeDoApp,
          short_name: ptBR.geral.nomeDoApp,
          lang: ptBR.formato.localidade,
          start_url: "/",
          display: "standalone",
          background_color: CORES_PADRAO.fundo,
          theme_color: CORES_PADRAO.fundo,
          icons: [{ src: "icone.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
        },
        workbox: { navigateFallbackDenylist: [/^\/api\//] },
      }),
    ],
    server: {
      port: 5173,
      strictPort: true,
      proxy: destinoDaApi ? { "/api": { target: destinoDaApi, changeOrigin: false } } : undefined,
    },
  };
});
