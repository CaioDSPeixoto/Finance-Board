import { serve } from "@hono/node-server";
import { app } from "./app.ts";
import { validarAmbienteNaPartida } from "./firebase.ts";

const porta = Number(process.env.PORTA_LOCAL);
if (!Number.isInteger(porta) || porta <= 0) {
  throw new Error("Variável de ambiente ausente ou inválida: PORTA_LOCAL");
}

validarAmbienteNaPartida();

serve({ hostname: "127.0.0.1", fetch: app.fetch, port: porta }, () => {
  console.log(`API local em http://localhost:${porta}`);
});
