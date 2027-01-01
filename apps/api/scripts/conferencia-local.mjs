import { randomBytes } from "node:crypto";
import { setTimeout as esperar } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const projeto = "demo-finance-board";
const raiz = fileURLToPath(new URL("../../../", import.meta.url));
const segredo = () => randomBytes(32).toString("hex");
const suporteLocal="suporte-"+segredo().slice(0,12)+"@example.test";
const ambiente = {
  ...process.env, GCLOUD_PROJECT: projeto, GOOGLE_CLOUD_PROJECT: projeto, AMBIENTE: "desenvolvimento", PROJETO_FIREBASE_ESPERADO: projeto,
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_WEB_API_KEY: "demo-key", FIREBASE_SERVICE_ACCOUNT_KEY_BASE64: "local",
  SEGREDO_DO_LIMITE_DE_TENTATIVAS: segredo(), SEGREDO_DAS_CHAVES_DA_SESSAO: segredo(),
  SEGREDO_DA_RECUPERACAO: segredo(), SESSAO_DURACAO_DIAS: "1", COOKIE_SEGURO: "false",
  ADMINISTRADORES_DO_SISTEMA: suporteLocal, ORIGEM_PERMITIDA: "http://localhost:5173",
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
let estimativa;
let cookie = "", base = "/api";
async function chamar(path, body, method = body ? "POST" : "GET", esperado, key = crypto.randomUUID()) {
  const resposta = await app.request(base + path, {
    method, headers: { cookie, "Content-Type":"application/json", "Idempotency-Key":key,
      Origin:ambiente.ORIGEM_PERMITIDA, "x-forwarded-for":"127.0.0.1" },
    body: body ? JSON.stringify(body) : undefined
  });
  if (resposta.headers.has("set-cookie")) cookie = resposta.headers.getSetCookie().map(x => x.split(";")[0]).join("; ");
  const resultado = await resposta.json().catch(() => null);
  estimativa = Number(resposta.headers.get("X-Documentos-Estimados"));
  console.log(method,path,resposta.status,resposta.headers.get("X-Documentos-Estimados") ?? "-");
  if (esperado ? resposta.status !== esperado : !resposta.ok) throw Error(resultado?.mensagem ?? resultado?.codigo ?? "Resposta inesperada");
  return resultado;
}
await chamar("/auth/entrar",{email,senha});
const familia = await chamar("/familias",{nome:"Família fictícia", fuso:"America/Sao_Paulo"});
base += "/familias/" + familia.id;
const data = new Date().toLocaleDateString("sv-SE",{timeZone:familia.fuso});
const mes = data.slice(0,7);
if (process.argv.includes("--volume")) {
  const { medir } = await import("./volume-local.mjs");
  await medir({ chamar, banco: obterBanco(), familia, mes, data, senha, documentos: () => estimativa });
  await obterBanco().terminate();
  process.exit(0);
}
const conta = await chamar("/contas",{nome:"Banco",tipo:"corrente",saldoInicialCentavos:100000});
const chave = crypto.randomUUID();
const dados = { origemId:conta.id, destinoId:"padrao", valorCentavos:5000 };
const mov = await chamar("/transferencias",dados,"POST",201,chave);
await chamar("/transferencias",dados,"POST",201,chave);
await chamar("/operacoes",{acao:"estornarTransferencia",id:mov.id});
await chamar("/operacoes",{acao:"estornarTransferencia",id:mov.id},"POST",409);
const ajusteLocal = {acao:"ajustar",contaId:conta.id,esperado:100000,saldoCentavos:101000,motivo:"Conferência local"};
const chaveAjuste = crypto.randomUUID();
const ajustarLocal = () => chamar("/operacoes",ajusteLocal,"POST",undefined,chaveAjuste);
const [primeiroAjuste, repeticao] = await Promise.all([ajustarLocal(), ajustarLocal()]);
if (primeiroAjuste.id !== repeticao.id) throw Error("Ajuste duplicado");
await chamar("/operacoes",{...ajusteLocal,saldoCentavos:102000},"POST",409,chaveAjuste);
await chamar("/operacoes",ajusteLocal,"POST",409);
const extratoAjustado = await chamar("/contas/"+conta.id+"/extrato?mes="+mes);
if (extratoAjustado.length !== 3 || extratoAjustado.reduce((s,l)=>s+l.valorCentavos,0)!==1000 ||
    !extratoAjustado.some(l=>l.id===primeiroAjuste.id && l.descricao===ajusteLocal.motivo))
  throw Error("Divergência no extrato após transferência, estorno e ajuste");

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
{
  const pedido={acao:"criar",categoria:"erro",titulo:"Tela de exemplo",texto:"Relato fictício"};
  const t=await chamar("/chamados",pedido);
  const url="/chamados/"+t.id;
  const resposta={acao:"responder",admin:true,versao:1,texto:"Resposta local",id:t.id};
  await chamar("/chamados",resposta,"POST",403);
  await chamar("/chamados?admin=sim",null,"GET",403);
  cookie=dono;
  await chamar(url+"?admin=nao",null,"GET",403);
  await chamar(url+"/imagens/1?admin=nao",null,"GET",403);
  if((await chamar("/chamados?admin=nao")).length)throw Error("Chamado visível a terceiro");
  await obterAutenticacao().createUser({email:suporteLocal,password:senha});
  cookie="";
  await chamar("/auth/entrar",{email:suporteLocal,senha});
  const equipe=cookie;
  if(!(await chamar("/chamados?admin=sim")).some(i=>i.id===t.id)) throw Error("Fila administrativa incompleta");
  await chamar("/chamados",resposta);
  await chamar("/chamados",resposta,"POST",409);
  await chamar("/chamados",{...resposta,versao:2,estado:"finalizado"});
  cookie=membro;
  await chamar("/chamados",{...resposta,admin:false,versao:3},"POST",409);
  const reaberto=await chamar("/chamados",{acao:"reabrir",id:t.id,admin:false,versao:3});
  if(reaberto.estado!=="aberto")throw Error("Reabertura");
  cookie=equipe;
  await chamar("/chamados",{...resposta,versao:4,estado:"encerrado"});
  cookie=membro;
  await chamar("/chamados",{...resposta,admin:false,versao:5},"POST",409);
  if((await chamar(url+"?admin=nao")).mensagens.length!==5)throw Error("Histórico de suporte");
}
cookie = dono;
await chamar("/familias");
base = caminhoFamilia;
cookie = membro;
await chamar("/resumo");
await chamar("/transferencias",dados,"POST",403);
await chamar(cartoes+"/gestao",{acao:"prever"},"POST",403);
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
// Somente no emulador. Reproduz a janela faltante de um fixo após a virada do mês.
const { somarMeses } = await import("../src/dominio/datas.ts");
const proximo = somarMeses({ mes, meses: 1 }) + "-01";
await chamar("/lancamentos",{tipo:"entrada",valorCentavos:300000,vencimento:proximo,pagamentoEm:proximo},"POST",400);
await chamar(path+"/pagamentos",{data:proximo,valorCentavos:1},"POST",400);
await chamar(fat+"/pagamentos",{...pagamento,abertoEsperadoCentavos:total,data:proximo},"POST",400);
const fixo = await chamar("/fixos",{tipo:"despesa",titulo:"Internet",valorCentavos:1000,valorEstimado:false,primeiroMes:mes,diaDoVencimento:31});
const ultimo = somarMeses({mes,meses:11});
const raizDemo = obterBanco().collection("familias").doc(familia.id);
if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8080" || projeto !== "demo-finance-board") throw Error("Somente emulador");
await raizDemo.collection("fixos").doc(fixo.id).update({geradoAte:somarMeses({mes,meses:10})});
await raizDemo.collection("lancamentos").doc("fixo_"+fixo.id+"_"+ultimo).delete();
await raizDemo.update({indiceFaturas:0});
cookie = membro;
await chamar("/operacoes",{acao:"indexarFaturas"},"POST",403);
const teto = {acao:"orcamento", categoriaId:"mercado",mes,valorCentavos:35000,esperado:0};
const analise = "/analise?mes="+mes+"&anual=nao";
await chamar(analise);
await chamar("/ia",null,"GET",403);
await chamar("/operacoes",teto,"POST",403);
await chamar("/relatorio",{mes,anual:"sim",senha,formato:"excel"},"POST",403);
const leitura = await chamar("/plano");
if ((await chamar("/resumo")).mes.saldoPrevistoNoFimDoMesCentavos !== leitura.meses[0].saldo) throw Error("Saldo do leitor divergente");
if (!leitura.estimativas.some(x=>x.referencia===fixo.id && x.vencimento.startsWith(ultimo))) throw Error("Janela do leitor incompleta");
cookie = dono;
await chamar("/operacoes",{acao:"indexarFaturas"});
await chamar("/operacoes",teto);
await chamar("/operacoes",teto,"POST",409);
const antesInicio = await chamar("/exportacao",{senha});
if(!antesInicio.orcamentos.some(o=>o.valorCentavos===35000)) throw Error("Orçamento ausente");
const painel = await chamar(analise);
const {jornada} = await import("../../web/src/utilidades/jornada.ts");
async function conferirJornada() {
  const metas = (await chamar("/metas")).metas;
  const registros = (await chamar("/lancamentos?mes="+mes)).lancamentos;
  const dados = await chamar(analise);
  return jornada(mes,metas,registros,dados);
}
const jardim = await conferirJornada();
if (!["inicio","meta"].every(id=>jardim.lista.some(s=>s.id===id && s.completo)) ||
    jardim.lista.find(s=>s.id==="metade").completo || jardim.meses.size) throw Error("Progresso da família divergente");
const pedidoIA = {pergunta:"Como está meu orçamento?",consentimento:true,versao:"resumo-v1",provedor:"Demonstração local"};
process.env.CAJU_IA = "";
if ((await chamar("/ia")).ativo) throw Error("IA ativa por padrão");
await chamar("/ia",pedidoIA,"POST",503);
await chamar("/ia",null,"DELETE",503);
process.env.CAJU_IA = "demonstracao";
await chamar("/ia",{...pedidoIA,consentimento:false},"POST",400);
await chamar("/ia",{...pedidoIA,acao:"pagar"},"POST",400);
const chaveIA = crypto.randomUUID();
const conversaIA = await chamar("/ia",pedidoIA,"POST",200,chaveIA);
if (conversaIA.usadas!==1 || conversaIA.historico[0]?.destino!=="orcamento") throw Error("Resposta divergente");
await chamar("/ia",pedidoIA,"POST",409,chaveIA);
const salvoIA = await raizDemo.collection("conversasIA").get();
if (!salvoIA.docs[0]?.get("resultado")?.startsWith("cfr") || JSON.stringify(salvoIA.docs[0].data()).includes(pedidoIA.pergunta)) throw Error("Conversa sem proteção");
if ((await chamar("/ia")).historico[0]?.pergunta!==pedidoIA.pergunta) throw Error("Histórico divergente");
await chamar("/ia",null,"DELETE");
const limpoIA = await chamar("/ia");
if (limpoIA.historico.length || limpoIA.usadas!==1) throw Error("Exclusão ou cota divergente");
await Promise.all(Array.from({length:4},()=>chamar("/ia",pedidoIA)));
await chamar("/ia",pedidoIA,"POST",429);
const fimIA = await chamar("/ia");
if(fimIA.usadas!==5 || fimIA.custoMicrosUSD || fimIA.historico.length!==4) throw Error("Cota divergente");
process.env.CAJU_IA = "";
console.log("Assistente local conferida");
if(painel.orcamentos[0]?.valorCentavos!==35000) throw Error("Orçamento incorreto");
for(const formato of ["excel","pdf"]) {
  const relatorio = await chamar("/relatorio",{mes,anual:formato==="excel"?"sim":"nao",senha,formato});
  if(relatorio.mensal[mes]?.despesasCentavos!==antesInicio.indicadores.mensal[mes]?.despesasCentavos) throw Error("Relatório divergente");
}
await chamar("/operacoes",{...teto,valorCentavos:0,esperado:35000});
if((await chamar(analise)).orcamentos.length) throw Error("Orçamento não removido");
const semTeto = await conferirJornada();
if (semTeto.ganhos!==jardim.ganhos || semTeto.lista.some(s=>s.id==="orcamento"))
  throw Error("Conquista após remoção incorreta");
console.log("Jornada da Caju conferida",jardim.ganhos,semTeto.ganhos);
await chamar("/resumo");
const aposInicio = await chamar("/plano");
if (leitura.meses.length !== 12 || leitura.meses[11].despesas !== aposInicio.meses[11].despesas ||
    leitura.meses[11].despesas !== antesInicio.planejamento.meses[11].despesas) throw Error("Divergência na virada de mês");
const novo = await chamar("/cartoes",{nome:"Mensal",titular:"Demo",emissor:"outro",bandeira:"semBandeira",limiteCentavos:100000,limiteJaUsadoCentavos:0,diaDeFechamento:20,diaDeVencimento:28});
const mensais = "/cartoes/"+novo.id+"/compras";
const sugeridas = (await chamar("/metas")).metas;
if (sugeridas.some(m => m.plano && (m.plano.recomendadoCentavos < 0 || m.plano.recomendadoCentavos > Math.max(0,m.plano.folgaDoMesCentavos)))) throw Error("Sugestão acima da folga");
const mensal = {titulo:"Streaming",categoriaId:"assinaturas",valorCentavos:2500};
const ass = await chamar("/operacoes",{acao:"assinatura",cartaoId:novo.id,...mensal,inicio:mes+"-01"});
const gerir = tarefa=>({acao:"gerirAssinatura",id:ass.id,proxima:mes+"-01",esperado:2500,tarefa});
cookie = membro;
await chamar("/operacoes",gerir("pausar"),"POST",403);
cookie = dono;
const inicioAtual = await chamar("/resumo");
const previsto = await chamar("/plano");
if (inicioAtual.mes.saldoPrevistoNoFimDoMesCentavos !== previsto.meses[0].saldo || inicioAtual.mes.assinaturasCentavos !== 2500) throw Error("Projeções divergentes");
const cobranca = {...mensal,assinaturaId:ass.id,data:mes+"-01",parcelas:1};
const compraMensal = await chamar(mensais,cobranca);
await chamar(mensais,cobranca,"POST",409);
if ((await chamar("/plano")).meses[0].despesas !== previsto.meses[0].despesas) throw Error("Cobrança duplicada");
await chamar(mensais+"/"+compraMensal.itens[0].compraId,null,"DELETE");
if ((await chamar("/plano")).assinaturas[0].proxima !== cobranca.data) throw Error("Confirmação não revertida");
await chamar("/operacoes",gerir("pular"));
await chamar("/operacoes",gerir("pular"),"POST",409);
const alterar = tarefa=>({...gerir(tarefa),proxima:proximo});
await chamar("/operacoes",alterar("pausar"));
if ((await chamar("/plano")).previsoes.length) throw Error("Assinatura pausada entrou no saldo");
await chamar("/operacoes",alterar("retomar"));
await chamar("/operacoes",{...alterar("alterar"),valorCentavos:2600});
if ((await chamar("/plano")).previsoes[0]?.valorCentavos !== 2600) throw Error("Valor mensal desatualizado");
const cicloMensal = "/cartoes/"+novo.id+"/faturas/"+mes;
await chamar(mensais,{titulo:"Cadeira",data:mes+"-01",valorCentavos:10000,parcelas:1});
const parcial = await chamar(cicloMensal+"/pagamentos",{data,modo:"parcial",valorCentavos:4000,abertoEsperadoCentavos:10000});
const uso = async () => (await chamar("/cartoes")).cartoes.find(c=>c.id===novo.id).usadoCentavos;
if (parcial.roladoCentavos !== 6000 || await uso() !== 6000) throw Error("Pagamento parcial inconsistente");
const pag = (await chamar(cicloMensal)).pagamentos[0].id;
const estorno = cicloMensal+"/pagamentos/"+pag+"/estorno";
await chamar(estorno,{data:proximo},"POST",400);
await chamar(estorno,{data:somarMeses({mes,meses:-1})+"-01"},"POST",400);
await chamar(estorno,{data});
if (await uso() !== 10000) throw Error("Limite após estorno inconsistente");
const antecipar = {data,modo:"antecipacao",valorCentavos:3000,abertoEsperadoCentavos:10000};
const chaveAntecipacao = crypto.randomUUID();
await chamar(cicloMensal+"/pagamentos",antecipar,"POST",201,chaveAntecipacao);
await chamar(cicloMensal+"/pagamentos",antecipar,"POST",201,chaveAntecipacao);
await chamar(cicloMensal+"/pagamentos",antecipar,"POST",409);
const aposAntecipacao = await chamar(cicloMensal);
const baixa = aposAntecipacao.pagamentos.filter(p=>!p.estornado);
if (aposAntecipacao.fatura.abertoCentavos!==7000 || aposAntecipacao.fatura.roladoCentavos ||
    baixa.length!==1 || await uso()!==7000) throw Error("Antecipação alterou o saldo incorretamente");
await chamar(cicloMensal+"/pagamentos/"+baixa[0].id+"/estorno",{data});
if(await uso()!==10000) throw Error("Estorno da antecipação inconsistente");
const janeiro = mes.slice(0,4)+"-01-31";
const longa = await chamar("/operacoes",{acao:"assinatura",cartaoId:novo.id,...mensal,inicio:janeiro});
const pular = proxima => chamar("/operacoes",{acao:"gerirAssinatura",id:longa.id,tarefa:"pular",proxima,esperado:2500});
await pular(janeiro);
const seguinte = async () => (await chamar("/plano")).assinaturas.find(a=>a.id===longa.id).proxima;
const fevereiro = await seguinte();
if (!/-02-2[89]$/.test(fevereiro)) throw Error("Fim de fevereiro incorreto");
await pular(fevereiro);
if (!(await seguinte()).endsWith("-03-31")) throw Error("Dia original perdido em março");
console.log("Virada, leitor, datas, pagamento parcial, estorno e assinatura conferidos");
const arquivo = join(mkdtempSync(join(tmpdir(),"finance-demo-")),"exportacao.json");
writeFileSync(arquivo,JSON.stringify(await chamar("/exportacao",{senha})));
const resultado = spawnSync(process.execPath,[raiz+"apps/api/scripts/reconciliar.mjs",arquivo],{stdio:"inherit"});
const nomeDoResponsavel = "Nome ficticio exemplo";
const {lerExtrato,dadosMovimento} = await import("../../web/src/utilidades/importarExtrato.ts");
const bancoCSV = await chamar("/contas",{nome:"Extrato local",tipo:"corrente",saldoInicialCentavos:0});
const movimentos = [
  ...lerExtrato("Data;Descrição;Valor\n"+data+';"Loja; Mercado";-20,30',"csv"),
  ...lerExtrato("<STMTRS><CURDEF>BRL<BANKTRANLIST><STMTTRN><DTPOSTED>"+data.replaceAll("-","")+"<TRNAMT>100.00<FITID>123<MEMO>Recebimento</STMTTRN></BANKTRANLIST></STMTRS>","ofx")
];
for (const m of movimentos) {
  const chave = crypto.randomUUID();
  const corpo = dadosMovimento(m,bancoCSV.id);
  await chamar("/lancamentos",corpo,"POST",201,chave);
  await chamar("/lancamentos",corpo,"POST",201,chave);
}
const conferidos = await chamar("/contas/"+bancoCSV.id+"/extrato?mes="+mes);
if(conferidos.length!==2 || conferidos.reduce((s,m)=>s+m.valorCentavos,0)!==7970)
  throw Error("Extrato divergente");
console.log("Extrato CSV e OFX conferido");
const {conciliar} = await import("../../web/src/utilidades/conciliacao.ts");
const compraAberta = await chamar("/lancamentos",{tipo:"despesa",contaId:bancoCSV.id,titulo:"Mercado",valorCentavos:3500,vencimento:data});
const linhasConta = (await chamar("/lancamentos?mes="+mes)).lancamentos;
const linhaBanco = {titulo:"MERCADO",valor:-3500,data};
const [previa,duplicado] = conciliar([linhaBanco,movimentos[0]],bancoCSV.id,linhasConta,conferidos,data);
if(previa.exato?.id!==compraAberta.id || !duplicado.aviso) throw Error("Conciliação divergente");
const rotaBaixa = "/lancamentos/"+compraAberta.id+"/pagamentos";
const loteBaixa={id:crypto.randomUUID(),nome:"baixa.csv"};
const pagamentoBanco = {lote:loteBaixa,data,contaId:bancoCSV.id,valorCentavos:3500,revisao:previa.exato.revisao};
await chamar(rotaBaixa,{...pagamentoBanco,revisao:"antiga"},"POST",409);
const chaveBanco = crypto.randomUUID();
await chamar(rotaBaixa,pagamentoBanco,"POST",201,chaveBanco);
await chamar(rotaBaixa,pagamentoBanco,"POST",201,chaveBanco);
await chamar(rotaBaixa,pagamentoBanco,"POST",409);
const saldoBanco = (await chamar("/contas")).contas.find(c=>c.id===bancoCSV.id).saldoCentavos;
if(saldoBanco!==4470) throw Error("Saldo incorreto após conciliação");
const loteCSV={id:crypto.randomUUID(),nome:"formatos.csv"};
const diaBR=data.split("-").reverse().join("/");
const arquivos=[
  "Extrato\nData;Histórico;Valor (R$)\n"+diaBR+";Compra;1,00 D",
  "Data;Lançamento;Débito;Crédito\n"+diaBR+";Compra;1,00;0,00",
  "Data\tDescrição\tValor em R$\n"+diaBR+"\tCompra\tR$ -1,00",
  "RELEASE_DATE,TRANSACTION_AMOUNT,DESCRIPTION\n"+data+",-1.00,Compra",
  "Data;Descrição;Valor\n"+diaBR+";Saldo anterior;100\n"+diaBR.replaceAll("/","-")+";Compra;- 1,00",
  "Data de lançamento;Histórico;Saída;Entrada\n"+diaBR+";Compra;1;",
  "Date,Title,Amount\n"+data+",Compra,-1.00",
];
for(const arquivo of arquivos){
  const itens=lerExtrato(arquivo,"csv");
  if(itens.length!==1||itens[0].valor!==-100||itens[0].data!==data) throw Error("Layout incompatível");
  await chamar("/lancamentos",{...dadosMovimento(itens[0],bancoCSV.id),lote:loteCSV});
}
const revCSV={id:loteCSV.id,quantidade:arquivos.length};
await chamar("/importacoes/desfazer",{...revCSV,quantidade:1},"POST",409);
await chamar("/importacoes/desfazer",revCSV,"POST",200);
await chamar("/importacoes/desfazer",revCSV,"POST",409);
if((await chamar("/contas")).contas.find(c=>c.id===bancoCSV.id).saldoCentavos!==saldoBanco) throw Error("Reversão bancária");
await chamar("/importacoes/desfazer",{id:loteBaixa.id,quantidade:1},"POST",200);
const reaberto=(await chamar("/lancamentos?mes="+mes)).lancamentos.find(l=>l.id===compraAberta.id);
if(!reaberto || reaberto.quitado || reaberto.pagoCentavos!==0) throw Error("Baixa não reaberta");
await chamar(rotaBaixa,{...pagamentoBanco,lote:undefined,revisao:reaberto.revisao});
console.log("Conciliação, formatos e reversão conferidos");
process.env.PUSH_MODO = "simulado";
process.env.PUSH_SEGREDO = segredo().slice(0,43);
process.env.CRON_SECRET = segredo();
const cronPush = async (autorizado=true)=>{
  const r = await app.request("/api/cron/push",{headers:autorizado?{Authorization:"Bearer "+process.env.CRON_SECRET}:{}});
  if(r.status!==(autorizado?200:401)) throw Error("Estado do cron inesperado "+r.status);
  return r.json();
};
await cronPush(false);
// Mantém o envio simulado fora do silêncio em qualquer horário da máquina.
const horaPush = Number(new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",hourCycle:"h23",timeZone:familia.fuso}).format(new Date()));
const push = {endpoint:"https://push.invalid/"+segredo(),acao:"ativar",preferencias:{contas:true,faturas:false,antecedencia:1,silencioInicio:(horaPush+6)%24,silencioFim:(horaPush+7)%24}};
if (!(await chamar("/push")).disponivel) throw Error("Push local desligado");
await chamar("/push",{...push,endpoint:"https://example.invalid/recusar"},"POST",400);
const silencioso = {...push,preferencias:{...push.preferencias,silencioInicio:(horaPush+23)%24,silencioFim:(horaPush+2)%24}};
await chamar("/push",silencioso);
const adiados = await Promise.all([cronPush(),cronPush()]);
if (adiados.some(x=>x.enviados || x.falhas)) throw Error("Falha no adiamento em silêncio");
await chamar("/push",{endpoint:push.endpoint,acao:"desativar"});
await chamar("/push",push);
if (!(await chamar("/push",{endpoint:push.endpoint,acao:"consultar"})).preferencias.contas) throw Error("Inscrição ausente");
await chamar("/lancamentos",{tipo:"despesa",titulo:"Pendência push",valorCentavos:1200,vencimento:data});
await chamar("/push",{...push,endpoint:"https://push.invalid/expirado"});
const lotes = await Promise.all([cronPush(),cronPush()]);
if (lotes.reduce((n,x)=>n+x.enviados,0)!==1 || (await cronPush()).enviados) throw Error("Falha de deduplicação");
await chamar("/push",{endpoint:push.endpoint,acao:"desativar"});
if ((await chamar("/push",{endpoint:push.endpoint,acao:"consultar"})).preferencias) throw Error("Push ainda ativo");
cookie = membro;
await chamar("/push",push);
cookie = dono;
await chamar("/membros/"+usuario.uid+"/notificacoes",{recebeNotificacoes:false},"PATCH");
cookie = membro;
await chamar("/push",push,"POST",403);
cookie = dono;
const bloqueado = await cronPush();
if (bloqueado.enviados || bloqueado.removidos!==1) throw Error("Entrega após revogação");
console.log("Push local conferido e revogação aplicada");
const marco = await chamar("/metas",{nome:"Meia meta",valorAlvoCentavos:20000,prazoMes,jaGuardadoCentavos:10000});
const metade = await conferirJornada();
if (!metade.lista.find(s=>s.id==="metade").completo || metade.meses.size || metade.nivel!==Math.floor(metade.ganhos/2))
  throw Error("Marco de 50% divergente");
await chamar("/operacoes",{acao:"resgatar",origemId:marco.contaId,destinoId:conta.id,valorCentavos:1});
const depoisDoResgate = await conferirJornada();
if (depoisDoResgate.lista.find(s=>s.id==="metade").completo || depoisDoResgate.ganhos!==metade.ganhos-1)
  throw Error("Marco após resgate divergente");
console.log("Jornada da Caju conferida após resgate de um centavo");
const inicial = await chamar("/cartoes",{nome:"Fatura local",titular:"Casa",emissor:"outro",bandeira:"semBandeira",
  limiteCentavos:100000,limiteJaUsadoCentavos:15000,diaDeFechamento:25,diaDeVencimento:5});
const rotaInicial = "/cartoes/"+inicial.id;
const existente = {data,parcelas:1,saldoAnteriorMes:prazoMes,saldoFaturaEsperadoCentavos:0,valorCentavos:15000,titulo:"Saldo da fatura"};
await chamar(rotaInicial+"/compras",existente);
const [ofxCartao] = lerExtrato("<CCSTMTRS><CURDEF>BRL<BANKTRANLIST><STMTTRN><DTPOSTED>"+data.replaceAll("-","")+"<TRNAMT>-35.00<FITID>local-9<MEMO>Compra local</STMTTRN></BANKTRANLIST></CCSTMTRS>","ofx",true);
const complemento = {lote:{id:crypto.randomUUID(),nome:"local.ofx"},referenciaOfx:"a".repeat(64),data:ofxCartao.data,parcelas:1,primeiroFechamento:prazoMes,saldoFaturaEsperadoCentavos:15000,valorCentavos:Math.abs(ofxCartao.valor),titulo:ofxCartao.titulo};
const chaveComplemento = crypto.randomUUID();
await chamar(rotaInicial+"/compras",complemento,"POST",201,chaveComplemento);
await chamar(rotaInicial+"/compras",complemento,"POST",201,chaveComplemento);
await chamar(rotaInicial+"/compras",complemento,"POST",409);
await chamar(rotaInicial+"/compras",{...complemento,titulo:"Outro nome",saldoFaturaEsperadoCentavos:18500,
  lote:{id:crypto.randomUUID(),nome:"novo.ofx"}},"POST",409);
await chamar(rotaInicial+"/compras",{...complemento,referenciaOfx:undefined,titulo:" COMPRA - local",saldoFaturaEsperadoCentavos:18500,
  lote:{id:crypto.randomUUID(),nome:"atualizada.csv"}},"POST",409);
const {fatura:futura,itens:itensOfx} = await chamar(rotaInicial+"/faturas/"+prazoMes);
if (itensOfx.filter(i=>i.titulo===ofxCartao.titulo && i.competencia===data && i.valorCentavos===3500).length!==1)
  throw Error("Compra OFX ausente ou repetida na fatura");
const vencimentoFuturo = futura.vencimento.slice(0,7);
const noMes = (await chamar("/faturas?mes="+vencimentoFuturo)).faturas.filter(f=>f.cartaoId===inicial.id);
const atualizado = (await chamar("/cartoes")).cartoes.find(c=>c.id===inicial.id);
if (prazoMes===vencimentoFuturo || noMes.length!==1 || noMes[0].abertoCentavos!==18500 ||
    atualizado.limiteJaUsadoCentavos!==0 || atualizado.usadoCentavos!==18500)
  throw Error("Divergência de vencimento ou limite na fatura existente");
// Janela completa, inclusive o nono item e uma despesa vencida parcialmente paga.
const { somarDias } = await import("../src/dominio/datas.ts");
const ontemLocal = somarDias({data,dias:-1});
const atrasoLocal = await chamar("/lancamentos",{titulo:"Atraso",tipo:"despesa",valorCentavos:1500,vencimento:ontemLocal});
await chamar("/lancamentos/"+atrasoLocal.id+"/pagamentos",{valorCentavos:500,data,contaId:conta.id});
const idsHoje = [];
for (let i=0;i<9;i++) {
  const item = await chamar("/lancamentos",{titulo:"Hoje "+i,tipo:"despesa",valorCentavos:100,vencimento:data});
  idsHoje.push(item.id);
}
const regularidade = (await chamar(analise)).regularidade;
if (!regularidade || regularidade.pendentes<1 || regularidade.vencidas<regularidade.pendentes)
  throw Error("Regularidade não reconheceu o vencimento parcial");
const { compraImportada, conciliarFatura } = await import("../../web/src/utilidades/conciliarFatura.ts");
const movimentoParcela = {titulo:"Exemplo - Parcela 2/4",data,valor:1234,chave:crypto.randomUUID()};
const saldoAntes = (await chamar(cicloMensal)).fatura.abertoCentavos;
await chamar(mensais,compraImportada(movimentoParcela,mes,saldoAntes,true));
for (const i of [0,1,2]) {
  const ciclo = somarMeses({mes,meses:i});
  const detalhe = await chamar("/cartoes/"+novo.id+"/faturas/"+ciclo);
  const registro = detalhe.itens.find(l=>l.titulo==="Exemplo");
  const linha = {...movimentoParcela,titulo:"Exemplo - Parcela "+(i+2)+"/4"};
  if (registro?.parcelaNumero!==i+2 || registro.parcelaTotal!==4 || registro.valorCentavos!==1234 ||
      !conciliarFatura([linha],false,detalhe,data)[0].motivo) throw Error("Falha na reconstrução de parcelas");
}
const janelaLocal = await chamar("/resumo");
if (!idsHoje.every(id=>janelaLocal.proximosVencimentos.some(l=>l.id===id)) ||
    !janelaLocal.despesasVencidas.some(l=>l.id===atrasoLocal.id && l.abertoCentavos===1000))
  throw Error("Janela incompleta ou atraso com saldo incorreto");
const planoLocal = await chamar("/plano");
if (janelaLocal.mes.saldoPrevistoNoFimDoMesCentavos !== planoLocal.meses[0].saldo)
  throw Error("Projeção divergente após pagamentos");
const pendenteMes = planoLocal.compromissos.filter(i=>i.data.slice(0,7)<=mes).reduce((s,i)=>s+i.valorCentavos,0);
if (pendenteMes!==planoLocal.meses[0].comprometidoCentavos ||
    janelaLocal.saldoDisponivelCentavos-pendenteMes!==planoLocal.livreCentavos ||
    planoLocal.meses.slice(1).some(m=>m.comprometidoCentavos!==planoLocal.compromissos
      .filter(i=>i.data.startsWith(m.mes)).reduce((s,i)=>s+i.valorCentavos,0)))
  throw Error("Compromissos diários e mensais divergentes");
console.log("7.1: vencimentos, baixa parcial e projeção conferidos");
{
  const criar=()=>chamar("/cartoes",{nome:"Remoção local",titular:"Demo",emissor:"outro",bandeira:"semBandeira",
    limiteCentavos:500000,limiteJaUsadoCentavos:0,diaDeFechamento:31,diaDeVencimento:7});
  const vazio="/cartoes/"+(await criar()).id+"/gestao";
  const simples=await chamar(vazio,{acao:"prever"});
  if(!simples.simples) throw Error("Cartão vazio");
  await chamar(vazio,{acao:"excluir",versao:simples.versao});
  const id=(await criar()).id, url="/cartoes/"+id, gerir=url+"/gestao";
  const saldo=async()=>(await chamar("/contas")).contas.find(c=>c.id===conta.id).saldoCentavos;
  const antes=await saldo();
  const original=await chamar("/lancamentos",{tipo:"despesa",titulo:"Vinculada",valorCentavos:4500,vencimento:data});
  await chamar(url+"/compras",{data,parcelas:1,lancamentoId:original.id,abertoEsperadoCentavos:4500,valorCentavos:4500});
  const compra={data,parcelas:2,valorCentavos:10000,titulo:"Parcelada",primeiroFechamento:mes};
  await chamar(url+"/compras",compra);
  await chamar("/operacoes",{acao:"assinatura",cartaoId:id,inicio:data,titulo:"Mensal",categoriaId:"assinaturas",valorCentavos:500});
  await chamar(gerir,{acao:"arquivar"});
  await chamar(url+"/compras",compra,"POST",409);
  const fat=url+"/faturas/"+mes;
  if((await chamar(fat)).fatura.abertoCentavos!==9500) throw Error("Fatura arquivada");
  const adiantamento=await chamar(fat+"/pagamentos",{modo:"antecipacao",valorCentavos:1000,data,contaId:conta.id,abertoEsperadoCentavos:9500});
  const pg=(await chamar(fat)).pagamentos.find(p=>!p.estornado);
  if(adiantamento.fatura.abertoCentavos!==8500 || !pg) throw Error("Pagamento durante arquivamento");
  await chamar(fat+"/pagamentos/"+pg.id+"/estorno",{data});
  await chamar(gerir,{acao:"reativar"});
  if(!(await chamar("/plano")).assinaturas.some(a=>a.cartaoId===id && a.pausada)) throw Error("Assinatura reativada sem autorização");
  const previa=await chamar(gerir,{acao:"prever"});
  await chamar(gerir,{acao:"excluir",versao:previa.versao},"POST",409);
  await chamar(fat+"/pagamentos",{modo:"total",valorCentavos:9500,data,contaId:conta.id,abertoEsperadoCentavos:9500});
  await chamar(gerir,{acao:"apagarTudo",versao:previa.versao,senha},"POST",409);
  const atual=await chamar(gerir,{acao:"prever"});
  if(atual.contas[0]?.devolver!==9500 || atual.reabrir[0]?.valor!==4500 || atual.aberto!==5000 || atual.assinaturas!==1) throw Error("Impacto incorreto");
  await chamar(gerir,{acao:"apagarTudo",versao:atual.versao,senha:segredo()},"POST",401);
  if(await saldo()!==antes-9500) throw Error("Senha inválida alterou saldo");
  await chamar(gerir,{acao:"apagarTudo",versao:atual.versao,senha});
  const reaberto=(await chamar("/lancamentos?mes="+mes)).lancamentos.find(i=>i.id===original.id);
  if(!reaberto || reaberto.quitado || reaberto.pagoCentavos!==0 || await saldo()!==antes ||
    (await chamar("/cartoes")).cartoes.some(c=>c.id===id)) throw Error("Falha na exclusão");
  console.log("Gestão de cartões conferida");
}
base = "/api";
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
