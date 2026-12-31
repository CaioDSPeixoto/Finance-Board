import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { CORES_PADRAO } from "./src/tema/cores.ts";
import { ptBR } from "./src/textos/pt-BR.ts";

export default defineConfig(({ command, mode }) => {
  const variaveis = loadEnv(mode, ".", "");
  const destinoDaApi = variaveis.API_LOCAL_URL;
  if (command === "serve" && !destinoDaApi) {
    throw new Error("Variável de ambiente ausente: API_LOCAL_URL (veja .env.example)");
  }

  return {
    // WebView de contingência do emulador Android 11. TWA exige navegador atualizado.
    build: {
      target: ["chrome83", "edge83", "firefox78", "safari14"],
      rolldownOptions: { output: { codeSplitting: { groups: [
        { name: "bibliotecas", test: /node_modules[\\/](?!pdfjs-dist)/ }
      ] } } }
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: "prompt",
        manifest: {
          name: ptBR.geral.nomeDoApp,
          short_name: ptBR.geral.nomeDoApp,
          lang: ptBR.formato.localidade,
          shortcuts: [
            {name:"Lançamentos",url:"/lancamentos"},
            {name:"Planejar",url:"/planejamento"},
            {name:"Metas",url:"/metas"},
          ],
          start_url: "/",
          display: "standalone",
          background_color: CORES_PADRAO.fundo,
          theme_color: CORES_PADRAO.fundo,
          icons: [192, 512].map(n => ({ src: "caju-" + n + ".png", sizes: n + "x" + n, type: "image/png", purpose: "any" })),
        },
        workbox: { globIgnores:["**/pdf.worker*.mjs","**/faturaPdf-*.js"], importScripts: ["/push-caju.js"], globPatterns: ["**/*.{js,mjs,css,html,png,svg,woff2}"], navigateFallbackDenylist: [/^\/api\//] },
      }),
    ],
    server: {
      port: 5173,
      strictPort: true,
      proxy: destinoDaApi ? { "/api": { target: destinoDaApi, changeOrigin: false } } : undefined,
    },
  };
});
