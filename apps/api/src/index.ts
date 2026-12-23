import type { Hono } from "hono";
import { app } from "./app.ts";
import { validarAmbienteNaPartida } from "./firebase.ts";
import type { AmbienteDaRequisicao } from "./middlewares.ts";

validarAmbienteNaPartida();

const aplicacao: Hono<AmbienteDaRequisicao> = app;

export default aplicacao;
