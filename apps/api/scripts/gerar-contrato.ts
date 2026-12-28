import { VERSAO } from "../src/versao.ts";
import { mkdirSync, writeFileSync } from "node:fs";
import { app } from "../src/app.ts";

const caminhoDoContrato = new URL("../../../contrato/openapi.json", import.meta.url);

const documento = app.getOpenAPIDocument({
  openapi: "3.0.3",
  info: { title: "Finance Board API", version: VERSAO },
});

mkdirSync(new URL("./", caminhoDoContrato), { recursive: true });
writeFileSync(caminhoDoContrato, `${JSON.stringify(documento, null, 2)}\n`, "utf8");
console.log("Contrato gerado em contrato/openapi.json");
