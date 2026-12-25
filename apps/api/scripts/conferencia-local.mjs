import { randomBytes } from "node:crypto";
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
  PORTA_LOCAL: "8787", API_LOCAL_URL: "http://127.0.0.1:8787",
};
delete ambiente.GOOGLE_APPLICATION_CREDENTIALS;

import { spawnSync } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

Object.assign(process.env, ambiente);
delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
const email = "demo-" + segredo().slice(0,10) + "@example.test";
const senha = segredo();
const { validarAmbienteNaPartida, obterAutenticacao, obterBanco } = await import("../src/firebase.ts");
validarAmbienteNaPartida();
await obterAutenticacao().createUser({email,password:senha});
const { app } = await import("../src/app.ts");
let cookie = "", base = "/api";
async function chamar(path, body, method = body ? "POST" : "GET", esperado, key = crypto.randomUUID()) {
  const resposta = await app.request(base + path, {
    method, headers: { cookie, "Content-Type":"application/json", "Idempotency-Key":key,
      Origin:ambiente.ORIGEM_PERMITIDA, "x-forwarded-for":"127.0.0.1" },
    body: body ? JSON.stringify(body) : undefined
  });
  if (resposta.headers.has("set-cookie")) cookie = resposta.headers.getSetCookie().map(x => x.split(";")[0]).join("; ");
  const resultado = await resposta.json().catch(() => null);
  console.log(method,path,resposta.status,resposta.headers.get("X-Documentos-Estimados") ?? "-");
  if (esperado ? resposta.status !== esperado : !resposta.ok) throw Error(resultado?.mensagem ?? resultado?.codigo ?? "Resposta inesperada");
  return resultado;
}
await chamar("/auth/entrar",{email,senha});
const familia = await chamar("/familias",{nome:"Família fictícia", fuso:"America/Sao_Paulo"});
base += "/familias/" + familia.id;
const data = new Date().toLocaleDateString("sv-SE",{timeZone:familia.fuso});
const mes = data.slice(0,7);
const conta = await chamar("/contas",{nome:"Banco",tipo:"corrente",saldoInicialCentavos:100000});
const chave = crypto.randomUUID();
const dados = { origemId:conta.id, destinoId:"padrao", valorCentavos:5000 };
const mov = await chamar("/transferencias",dados,"POST",201,chave);
await chamar("/transferencias",dados,"POST",201,chave);
await chamar("/operacoes",{acao:"estornarTransferencia",id:mov.id});
await chamar("/operacoes",{acao:"estornarTransferencia",id:mov.id},"POST",409);
await chamar("/operacoes",{acao:"ajustar",contaId:conta.id,esperado:100000,saldoCentavos:101000,motivo:"Conferência local"});
await chamar("/contas/"+conta.id+"/extrato?mes="+mes);
const l = await chamar("/lancamentos",{titulo:"Despesa",tipo:"despesa",vencimento:data,valorCentavos:10000});
const revisao = (await chamar("/lancamentos?mes="+mes)).lancamentos.find(x => x.id === l.id).revisao;
const path = "/lancamentos/"+l.id;
await chamar(path,{titulo:"Energia",revisao},"PATCH");
await chamar(path,{titulo:"Conflito",revisao},"PATCH",409);
await chamar(path,null,"DELETE");
await chamar("/lixeira");
await chamar("/operacoes",{acao:"restaurar",id:l.id});
await chamar(path+"/pagamentos",{valorCentavos:3000,data,contaId:conta.id});
const cartao = await chamar("/cartoes",{nome:"Crédito",titular:"Exemplo",emissor:"outro",bandeira:"semBandeira",limiteCentavos:500000,limiteJaUsadoCentavos:30000,diaDeFechamento:20,diaDeVencimento:28});
const cartoes = "/cartoes/"+cartao.id;
await chamar(cartoes+"/compras",{data,parcelas:3,saldoAnteriorMes:mes,valorCentavos:30000});
await chamar(cartoes+"/compras",{data,parcelas:1,lancamentoId:l.id,abertoEsperadoCentavos:7000,valorCentavos:7500});
const fat = cartoes+"/faturas/"+mes;
const {fatura} = await chamar(fat);
const total = fatura.totalCentavos;
await chamar("/operacoes",{acao:"conferir",cartaoId:cartao.id,mes,esperado:total,valorCentavos:total});
await chamar("/operacoes",{acao:"tetos",cartaoId:null,alerta:80,valorCentavos:10000});
const pagamento = {modo:"total",valorCentavos:total,data,contaId:conta.id};
await chamar(fat+"/pagamentos",{...pagamento,abertoEsperadoCentavos:total+1},"POST",409);
await chamar(fat+"/pagamentos",{...pagamento,abertoEsperadoCentavos:total});
const prazoMes = String(Number(mes.slice(0,4))+1)+mes.slice(4);
await chamar("/metas",{nome:"Viagem",valorAlvoCentavos:20000,prazoMes,jaGuardadoCentavos:5000});
const reserva = (await chamar("/contas")).contas.find(c=>c.tipo==="reserva");
await chamar("/transferencias",{...dados,destinoId:reserva.id},"POST",400);
await chamar("/operacoes",{acao:"resgatar",origemId:reserva.id,destinoId:conta.id,valorCentavos:1000});
const resumo = await chamar("/resumo");
console.log("Saldo disponível e reservado",resumo.saldoDisponivelCentavos,resumo.saldoReservadoCentavos);
const avisos = await chamar("/notificacoes");
console.log("Alerta de teto", avisos.notificacoes.some(a => a.tipo === "tetoMensal"));
console.log("Meses", (await chamar("/plano")).meses.length);
const caminhoFamilia = base;
const convite = await chamar("/convites",{papel:"editor",permissoes:["lancar"],recebeNotificacoes:true});
const dono = cookie;
base = "/api";
const segundo = "membro-"+segredo().slice(0,10)+"@example.test";
const usuario = await obterAutenticacao().createUser({email:segundo,password:senha});
cookie = "";
await chamar("/auth/entrar",{email:segundo,senha});
await chamar("/convites/"+convite.codigo+"/aceite",{},"POST");
const membro = cookie;
cookie = dono;
await chamar("/familias");
base = caminhoFamilia;
cookie = membro;
await chamar("/resumo");
await chamar("/transferencias",dados,"POST",403);
await chamar("/exportacao",{senha},"POST",403);
await chamar("/operacoes",{acao:"ajustar",contaId:conta.id,esperado:89000,saldoCentavos:0,motivo:"Sem acesso"},"POST",403);
cookie = dono;
await chamar("/membros/"+usuario.uid,{papel:"editor",permissoes:["transferir"]},"PATCH");
cookie = membro;
const outra = await chamar("/transferencias",dados);
cookie = dono;
await chamar("/operacoes",{acao:"estornarTransferencia",id:outra.id});
await chamar("/membros/"+usuario.uid,{papel:"leitor",permissoes:[]},"PATCH");
cookie = membro;
await chamar("/transferencias",dados,"POST",403);
cookie = dono;
const provisoria = await chamar("/contas",{nome:"Provisória",tipo:"corrente",saldoInicialCentavos:0});
await chamar("/transferencias",{...dados,destinoId:provisoria.id});
await chamar("/contas/"+provisoria.id+"/exclusao",{contaDestinoId:"padrao"});
const historico = await chamar("/historico");
await chamar("/historico?cursor="+historico.at(-1).id);
const arquivo = join(mkdtempSync(join(tmpdir(),"finance-demo-")),"exportacao.json");
writeFileSync(arquivo,JSON.stringify(await chamar("/exportacao",{senha})));
const resultado = spawnSync(process.execPath,[raiz+"apps/api/scripts/reconciliar.mjs",arquivo],{stdio:"inherit"});
base = "/api";
const nomeDoResponsavel = "Nome ficticio exemplo";
await chamar("/eu/recuperacao",{senhaAtual:senha,nome:nomeDoResponsavel,responsavel:"mae"});
await chamar("/auth/solicitar-recuperacao",{email});
const codigos = await fetch("http://127.0.0.1:9099/emulator/v1/projects/demo-finance-board/oobCodes",{redirect:"error"}).then(r=>r.json());
const codigoDoEmail = codigos.oobCodes.find(c=>c.email===email)?.oobCode;
if (!codigoDoEmail) throw Error("Link local ausente");
const anterior = cookie;
await esperar(1100);
await chamar("/auth/recuperar",{email,nomeDoResponsavel,codigoDoEmail,novaSenha:segredo()});
const nova = cookie;
cookie = anterior;
await chamar("/familias",null,"GET",401);
cookie = nova;
await chamar("/familias/"+familia.id+"/resumo");
await obterBanco().terminate();
process.exitCode = resultado.status ?? 1;
