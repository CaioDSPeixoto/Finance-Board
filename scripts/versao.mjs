import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const ler = path => readFileSync(path,"utf8").replaceAll("\r\n","\n");
const historico = JSON.parse(ler("apps/web/src/releases.json"));
const secoes = {novidades:"Novidades", melhorias:"Melhorias", correcoes:"Correções"};
const versao = historico[0].versao;
const valida = texto => typeof texto === "string" && texto.trim().length > 0;
function maior(a,b) {
  const partes = b.split(".");
  for(const [i,n] of a.split(".").entries()) if(n !== partes[i]) return Number(n)>Number(partes[i]);
  return false;
}
const notas = historico.map((r,i)=>{
  const anterior = historico[i-1];
  if(!/^(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}$/.test(r.versao) ||
     new Date(r.data).toISOString().slice(0,10)!==r.data ||
     (anterior && (!maior(anterior.versao,r.versao) || anterior.data<r.data)) ||
     !valida(r.titulo) || !valida(r.acao.texto) || !/^\/[a-z0-9/-]+$/.test(r.acao.rota) || r.acao.rota.startsWith("//"))
    throw Error("Revise a release "+r.versao);
  const blocos = Object.entries(secoes).flatMap(([campo,nome])=>{
    const itens = r[campo];
    if(!Array.isArray(itens) || !itens.every(valida)) throw Error(campo);
    return itens.length ? ["### "+nome+"\n\n"+itens.map(t=>"- "+t).join("\n")] : [];
  });
  if(!blocos.length) throw Error("Release vazia");
  return ["## v"+r.versao+" · "+r.data+" — "+r.titulo,...blocos].join("\n\n");
});
function sincronizar(path, texto) {
  if(process.argv.includes("--check")) {
    if(ler(path)!==texto) throw Error("Desatualizado em "+path+". Execute node scripts/versao.mjs");
  } else writeFileSync(path,texto);
}
sincronizar("VERSION", versao+"\n");
sincronizar("CHANGELOG.md","# Histórico de versões\n\n"+notas.join("\n\n")+"\n");
sincronizar("apps/api/src/versao.ts",'export const VERSAO = "'+versao+'";\n');
for(const app of ["api","web"]) for(const arquivo of ["package","package-lock"]) {
  const caminho = "apps/"+app+"/"+arquivo+".json";
  const pacote = JSON.parse(ler(caminho));
  pacote.version = versao;
  if(pacote.packages) pacote.packages[""].version = versao;
  sincronizar(caminho,JSON.stringify(pacote,null,2)+"\n");
}
if(process.argv.includes("--check") && JSON.parse(ler("contrato/openapi.json")).info.version!==versao)
  throw Error("Regenere o contrato da API");
if(process.argv.includes("--notes")) console.log(notas[0]);
