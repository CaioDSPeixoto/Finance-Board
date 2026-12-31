export type Movimento = { data:string; titulo:string; valor:number; referencia?:string };

function dataISO(valor:string) {
  const data = valor.replace(/^(\d{2})[-/](\d{2})[-/](\d{4})$/, "$3-$2-$1");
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

function normalizar(s:string) {
  return s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[_\s]+/g," ").trim();
}

function csv(texto:string) {
  const linhas = texto.split(/\r?\n/).filter(l=>l.trim());
  const datas=["data","date","data lancamento","data de lancamento","release date","data da compra","data compra","data da transacao","data transacao","data do lancamento","transaction date","purchase date","posted date"];
  const titulos=["descricao","historico","description","title","lancamento","movimentacao","detalhes","estabelecimento","nome do estabelecimento","descricao da compra","descricao do lancamento","merchant","merchant name","memo"];
  const valores=["valor","amount","valor (r$)","valor em r$","valor r$","transaction amount","valor da transacao","valor da compra","valor em reais","valor brl","valor (brl)","valor em real","amount (brl)"];
  for (const [i,linha] of linhas.slice(0,15).entries()) {
    for (const sep of [";",",","\t"]) {
      if (!linha.includes(sep)) continue;
      const nomes=linhaCSV(linha,sep).map(normalizar);
      const coluna=(opcoes:string[])=>{
        const indices=nomes.flatMap((n,j)=>opcoes.includes(n)?[j]:[]);
        if(indices.length>1) throw Error("Colunas ambíguas. Mantenha apenas uma coluna de cada tipo.");
        return indices[0];
      };
      if(!nomes.some(n=>datas.includes(n)) || !nomes.some(n=>titulos.includes(n))) continue;
      const d=coluna(datas)!, t=coluna(titulos)!, v=coluna(valores);
      const deb=coluna(["debito","debito (r$)","saida"]), cred=coluna(["credito","credito (r$)","entrada"]);
      if(v===undefined ? deb===undefined || cred===undefined : deb!==undefined || cred!==undefined)
        throw Error("Use Valor ou o par Débito e Crédito.");
      const itens:Movimento[]=[];
      for (const [j,registro] of linhas.slice(i+1).entries()) {
        try {
          const campos=linhaCSV(registro,sep);
          if(campos.length!==nomes.length) throw Error("Número de colunas incorreto.");
          const titulo=campos[t]!;
          if(/^saldo (anterior|inicial|final|do dia|atual)$/.test(normalizar(titulo))) continue;
          let valor:number;
          if(v!==undefined) {
            const bruto=campos[v]!;
            const n=centavos(bruto.replace(/\s*[DC]$/i,""));
            if((/C$/i.test(bruto)&&n<0)||(/D$/i.test(bruto)&&bruto.startsWith("+"))) throw Error("Sinal incompatível.");
            valor=/D$/i.test(bruto)?-Math.abs(n):n;
          } else {
            const ler=(x:string)=>/^(?:R\$\s*)?0+(?:[.,]00?)?$/.test(x)||!x ? 0 : centavos(x);
            const entrada=ler(campos[cred!]!), saida=ler(campos[deb!]!);
            if(entrada<0 || !!entrada===!!saida) throw Error("Confira o débito e o crédito.");
            valor=entrada || -Math.abs(saida);
          }
          itens.push({data:dataISO(campos[d]!),titulo,valor});
        } catch(e) { throw Error("Linha "+(i+j+2)+" · "+(e as Error).message); }
      }
      return itens;
    }
  }
  throw Error("Confira os títulos das colunas Data, Descrição e Valor nas primeiras 15 linhas.");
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
