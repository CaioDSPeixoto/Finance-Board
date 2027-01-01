import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import worker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import type { Movimento } from "./importarExtrato";

GlobalWorkerOptions.workerSrc=worker;
const meses=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const inicio=/^(\d{1,2})(?:[\/.-](\d{2})(?:[\/.-](\d{4}|\d{2}))?|\s+([a-z]{3})\.?(?:\s+(20\d{2}))?)\s+(.+)$/i;
const fim=/^(.+?)\s+([-+−]?)\s*(?:R\$\s*)?([-+−]?)\s*((?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})\s*([CD-]?)$/i;

const extensos = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
function normalizarData(linha:string) {
  return linha.replace(/^(20\d{2})-(\d{2})-(\d{2})\s+/,"$3/$2/$1 ")
    .replace(/^(\d{1,2})[ /.-](?:de )?([a-zç]{3,9})\.?(?:[ /.-](?:de )?(20\d{2}))?\s+/i,
      (original,dia,nome,ano)=>{
        const indice=extensos.indexOf(nome.toLowerCase());
        const mes=indice<0?meses.indexOf(nome.toLowerCase()):indice;
        return mes<0?original:dia+"/"+String(mes+1).padStart(2,"0")+(ano?"/"+ano:"")+" ";
      });
}
function movimento(linha:string,referencia:string):Movimento|undefined {
  const data=inicio.exec(linha);
  if(!data)return;
  if(data[4] && !meses.includes(data[4].toLowerCase()))return;
  const valor=fim.exec(data[6]!);
  if(!valor)return;
  const titulo=valor[1]!.trim();
  if(!/\p{L}/u.test(titulo) || titulo.length>120 || /(\d+[,.]\d\d\b|R\$|US\$|\d\d\/\d\d\/\d\d|^\s*(total|saldo|subtotal|vencimento|limite|pagamento mínimo)\b)/i.test(titulo))return;
  const mes=data[2]??String(meses.indexOf(data[4]!.toLowerCase())+1).padStart(2,"0");
  const ano=data[3]??data[5];
  if(!ano && !referencia)throw Error("Informe o mês de vencimento em Opções do PDF e escolha o arquivo novamente. Há compras sem ano.");
  const anoCompleto=ano?(ano.length===2?"20"+ano:ano):Number(referencia.slice(0,4))-(mes>referencia.slice(5)?1:0);
  const iso=anoCompleto+"-"+mes+"-"+data[1]!.padStart(2,"0");
  if(!Number.isFinite(Date.parse(iso)) || new Date(iso).toISOString().slice(0,10)!==iso)return;
  const centavos=Number(valor[4]!.replace(/[.,]/g,""));
  const sinal=(valor[2]!+valor[3]!+valor[5]!).toUpperCase();
  if(sinal.length>1 || !centavos || centavos>10_000_000_000)return;
  return {data:iso,titulo,valor:/[-−C]/.test(sinal)?-centavos:centavos};
}

export async function lerPdf(bytes:ArrayBuffer,referencia:string,password:string){
  const tarefa=getDocument({data:new Uint8Array(bytes),password,useWorkerFetch:false,
    disableFontFace:true,useSystemFonts:false,isOffscreenCanvasSupported:false});
  const itens:Movimento[]=[];
  let ignoradas=0;
  try{
    const pdf=await tarefa.promise;
    if(pdf.numPages>40)throw Error("O PDF ultrapassa 40 páginas.");
    for(let n=1;n<=pdf.numPages;n++){
      const pagina=await pdf.getPage(n);
      const texto=await pagina.getTextContent();
      const partes=texto.items.flatMap(t=>"str" in t && t.str.trim()?[{x:t.transform[4] as number,y:t.transform[5] as number,s:t.str.trim()}]:[]);
      if(partes.length>10000)throw Error("Página muito complexa. Use CSV ou OFX.");
      const linhas:typeof partes[]=[];
      for(const t of partes.sort((a,b)=>b.y-a.y)){
        const ultima=linhas.at(-1);
        if(ultima && Math.abs(ultima[0]!.y-t.y)<2.5)ultima.push(t);
        else linhas.push([t]);
      }
      for(const grupo of linhas){
        const linha=normalizarData(grupo.sort((a,b)=>a.x-b.x).map(t=>t.s).join(" ").replace(/\s+/g," ").trim());
        if(linha.length>400){ignoradas++;continue}
        const item=movimento(linha,referencia);
        if(item)itens.push(item);
        else if(inicio.test(linha))ignoradas++;
        if(itens.length>500)throw Error("Mais de 500 movimentos. Divida a fatura.");
      }
      pagina.cleanup();
    }
    if(!itens.length)throw Error("Não encontrei compras legíveis. PDFs digitalizados ou com outro layout precisam de CSV, OFX ou lançamento manual.");
    return {itens,ignoradas};
  }catch(e){
    if(e instanceof Error && e.name==="PasswordException")throw Error("Confira a senha em Opções do PDF e escolha o arquivo novamente.");
    if(e instanceof Error && e.name==="Error")throw e;
    throw Error("Não foi possível ler o PDF. Confira o arquivo ou use CSV ou OFX.");
  }finally{await tarefa.destroy()}
}
