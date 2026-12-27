export type Movimento = { data:string; titulo:string; valor:number; referencia?:string };

function dataISO(valor:string) {
  const data = valor.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1");
  if (!/^\d{4}-\d\d-\d\d$/.test(data) || !Number.isFinite(Date.parse(data)) ||
      new Date(data).toISOString().slice(0,10)!==data) throw Error("Data inválida.");
  return data;
}

function centavos(texto:string) {
  const valor = texto.replace(/^R\$\s*/,"").replace(/^([+-])[ \u00a0]+(?=\d)/,"$1");
  if (!/^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(valor) &&
      !/^[+-]?\d+\.\d{1,2}$/.test(valor)) throw Error("Valor inválido.");
  if (/^[+-]?\d{1,3}\.\d{3}$/.test(valor)) throw Error("Separador ambíguo. Use duas casas decimais.");
  const normal = valor.includes(",") || valor.split(".").length>2 ? valor.replaceAll(".","").replace(",",".") : valor;
  const n = Math.round(Number(normal)*100);
  if (!n || Math.abs(n)>10_000_000_000) throw Error("Valor fora do intervalo permitido.");
  return n;
}

function linhaCSV(linha:string, separador:string) {
  const campos:string[] = [];
  let campo = "", aspas = false;
  for (let i=0;i<linha.length;i++) {
    const c = linha[i];
    if (c==='"') {
      if (aspas && linha[i+1]==='"') { campo+='"'; i++; }
      else aspas=!aspas;
    } else if (c===separador && !aspas) {
      campos.push(campo.trim());
      campo="";
    } else campo+=c;
  }
  if (aspas) throw Error("Aspas sem fechamento.");
  return [...campos,campo.trim()];
}

function csv(texto:string) {
  const [cabecalho,...linhas] = texto.split(/\r?\n/).filter(l=>l.trim());
  if (!cabecalho) throw Error("Arquivo vazio.");
  const sep = cabecalho.includes(";") ? ";" : ",";
  const nomes = linhaCSV(cabecalho,sep).map(n=>n.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase());
  const coluna = (...opcoes:string[])=>{
    const indices = nomes.flatMap((n,i)=>opcoes.includes(n)?[i]:[]);
    if (indices.length!==1) throw Error("Confira os títulos das colunas Data, Descrição e Valor.");
    return indices[0]!;
  };
  const d=coluna("data","date"), t=coluna("descricao","historico","description","title"), v=coluna("valor","amount");
  return linhas.map((linha,i)=>{
    try {
      const campos = linhaCSV(linha,sep);
      if (campos.length!==nomes.length) throw Error("Número de colunas incorreto.");
      return {data:dataISO(campos[d]!),titulo:campos[t]!,valor:centavos(campos[v]!)};
    } catch(e) { throw Error("Registro "+(i+1)+" · "+(e as Error).message); }
  });
}

function ofx(texto:string, cartao:boolean) {
  const bancos = texto.match(/<STMTRS>/gi)?.length ?? 0;
  const cartoes = texto.match(/<CCSTMTRS>/gi)?.length ?? 0;
  if (cartoes!==Number(cartao) || bancos!==Number(!cartao))
    throw Error(cartao?"Use o OFX de um único cartão.":"Use o OFX de uma única conta.");
  if (/<INVSTMTRS>|<!DOCTYPE/i.test(texto) ||
      !/<CURDEF>\s*BRL\s*(?:<|$)/i.test(texto))
    throw Error("Use um OFX em reais sem investimentos ou declarações externas.");
  const partes = texto.split(/<STMTTRN>/i).slice(1);
  return partes.map(parte=>{
    const bloco = parte.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0]!;
    const campo = (tag:string)=>new RegExp("<"+tag+">([^<\\r\\n]+)","i").exec(bloco)?.[1]?.trim() ?? "";
    const data = campo("DTPOSTED").slice(0,8).replace(/^(\d{4})(\d\d)(\d\d)$/,"$1-$2-$3");
    const valor = campo("TRNAMT");
    if (!/^[+-]?\d+(?:\.\d{1,2})?$/.test(valor) || /<CORRECTFITID>/i.test(bloco))
      throw Error("Valor ou correção OFX incompatível.");
    return {data:dataISO(data),titulo:(campo("MEMO") || campo("NAME")).replaceAll("&amp;","&"),
      valor:centavos(valor),referencia:campo("FITID")};
  });
}

export function lerExtrato(texto:string, formato:string, cartao=false):Movimento[] {
  const itens = formato==="ofx" ? ofx(texto,cartao) : csv(texto);
  if (!itens.length || itens.length>500) throw Error("Selecione um arquivo com 1 a 500 movimentos.");
  if (itens.some(m=>!m.titulo || m.titulo.length>120 || /[\x00-\x1f]/.test(m.titulo)))
    throw Error("Use descrições de 1 a 120 caracteres, sem quebras de linha.");
  return itens;
}

export function dadosMovimento(m:Movimento, contaId:string) {
  return {contaId,titulo:m.titulo,tipo:m.valor>0?"entrada" as const:"despesa" as const,
    valorCentavos:Math.abs(m.valor),vencimento:m.data,pagamentoEm:m.data};
}
