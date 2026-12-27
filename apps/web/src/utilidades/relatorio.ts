import { formatarCentavos } from "./dinheiro";

export type Tabela = { titulo: string; linhas: (string | number)[][] };

// Os únicos números da tabela são valores monetários em centavos.
// Campos livres são sempre texto literal, inclusive quando começam com "=".
function escapar(texto: string) {
  return texto.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"")
    .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
}
export function planilha(tabelas: Tabela[]) {
  const folhas = tabelas.map(({titulo,linhas})=>{
    const conteudo = linhas.map(l=>"<Row>"+l.map(c=>typeof c==="number"
      ? '<Cell ss:StyleID="moeda"><Data ss:Type="Number">'+(c/100).toFixed(2)+'</Data></Cell>'
      : '<Cell><Data ss:Type="String">'+escapar(c)+'</Data></Cell>').join("")+"</Row>").join("");
    return '<Worksheet ss:Name="'+escapar(titulo)+'"><Table><Column ss:Width="185"/><Column ss:Width="110" ss:Span="4"/>'+conteudo+'</Table></Worksheet>';
  });
  return '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>'+
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'+
    '<Styles><Style ss:ID="moeda"><NumberFormat ss:Format="#,##0.00"/></Style></Styles>'+folhas.join("")+'</Workbook>';
}

export function baixarExcel(tabelas: Tabela[], periodo: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([planilha(tabelas)],{type:"application/vnd.ms-excel"}));
  link.download = "finance-board-"+periodo+".xml";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}

export function imprimir(tabelas: Tabela[], periodo: string) {
  const papel = document.createElement("article");
  papel.id = "relatorio-impressao";
  const cabecalho = document.createElement("h1");
  cabecalho.textContent = "Finance Board · "+periodo+" · R$";
  papel.append(cabecalho);
  for (const {titulo, linhas} of tabelas) {
    const tabela = document.createElement("table");
    tabela.createCaption().textContent = titulo;
    const topo = tabela.createTHead();
    const corpo = tabela.createTBody();
    for (const [i, linha] of linhas.entries()) {
      const tr = (i === 0 ? topo : corpo).insertRow();
      for (const campo of linha) tr.insertCell().textContent = typeof campo==="number" ? formatarCentavos(campo) : campo;
    }
    papel.append(tabela);
  }
  document.body.append(papel);
  try { window.print(); } finally { papel.remove(); }
}
