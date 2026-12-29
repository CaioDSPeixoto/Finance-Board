import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { setTimeout as esperar } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const projeto = "demo-finance-board";
const raiz = fileURLToPath(new URL("../../../", import.meta.url));
const segredo = () => randomBytes(32).toString("hex");
const ambiente = {
  ...process.env, GCLOUD_PROJECT: projeto, GOOGLE_CLOUD_PROJECT: projeto, AMBIENTE: "desenvolvimento", PROJETO_FIREBASE_ESPERADO: projeto,
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_WEB_API_KEY: "demo-key", FIREBASE_SERVICE_ACCOUNT_KEY_BASE64: "local",
  SEGREDO_DO_LIMITE_DE_TENTATIVAS: segredo(), SEGREDO_DAS_CHAVES_DA_SESSAO: segredo(),
  SEGREDO_DA_RECUPERACAO: segredo(), SESSAO_DURACAO_DIAS: "1", COOKIE_SEGURO: "false",
  ADMINISTRADORES_DO_SISTEMA: "demo@example.test", ORIGEM_PERMITIDA: "http://localhost:5173",
  PUSH_MODO:"simulado", PUSH_SEGREDO:randomBytes(32).toString("base64url"), CRON_SECRET:segredo(),
  PORTA_LOCAL: "8787", API_LOCAL_URL: "http://127.0.0.1:8787",
};
delete ambiente.GOOGLE_APPLICATION_CREDENTIALS;
const processos = [];
function iniciar(pasta, arquivo, ...args) {
  const filho = spawn(process.execPath, [arquivo, ...args], { cwd: raiz + pasta, env: ambiente, stdio: "inherit" });
  processos.push(filho);
  filho.once("exit", codigo => { for (const p of processos) p.kill(); process.exitCode = codigo ?? 1; });
}
for (const porta of [8080,9099]) {
  await fetch("http://127.0.0.1:" + porta, { signal: AbortSignal.timeout(3000), redirect: "error" })
    .catch(() => { throw new Error("Inicie os emuladores antes de abrir o ambiente local."); });
}
const senha = segredo();
const resposta = await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key", {
  method: "POST", redirect: "error", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: ambiente.ADMINISTRADORES_DO_SISTEMA, password: senha, returnSecureToken: true }),
});
if (!resposta.ok) throw new Error("Use uma sessão nova dos emuladores, sem dados importados.");
console.log("Conta local descartável", ambiente.ADMINISTRADORES_DO_SISTEMA, senha);
iniciar("apps/api", "src/servidor-local.ts");
await esperar(500);
if (processos[0].exitCode === null) iniciar("apps/web", "node_modules/vite/bin/vite.js");
