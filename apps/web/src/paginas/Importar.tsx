import { datasDaFatura, mesDoFechamento } from "../utilidades/cicloFatura";
import { useCallback } from "react";
import { ehEstorno } from "../utilidades/conciliarFatura";
import { formatarCentavos as moedaLote } from "../utilidades/dinheiro";
import { estabelecimento } from "../utilidades/sugestoesImportacao";
import { DivergenciasImportacao } from "../componentes/DivergenciasImportacao";
import { HistoricoImportacoes } from "../componentes/HistoricoImportacoes";
import { RecorrenciasImportadas } from "../componentes/RecorrenciasImportadas";
import { useCategoriasImportadas } from "../componentes/CategoriasImportadas";
import { saldoOfxCartao,ehPagamento,lerParcela } from "../utilidades/conciliarFatura";
import { ImportarFatura } from "../componentes/ImportarFatura";
import { conciliar } from "../utilidades/conciliacao";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { pode, useLancamentos, useCartoes, useContas, usePainel } from "../api/financeiro";
import { chamarApi } from "../api/cliente";
import { useValoresOcultos } from "../api/usuario";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { obterHojeNoFuso,deslocarMes } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { lerExtrato, dadosMovimento, type Movimento } from "../utilidades/importarExtrato";

type Linha = Movimento & { chave:string };
export function Importar({cartao=false}:{cartao?:boolean}) {
  const {familia} = useFamiliaAtual();
  const privado = useValoresOcultos();
  const banco = pode(familia,"lancar") && pode(familia,"pagar");
  const credito = pode(familia,"comprar");
  const [params] = useSearchParams();
  const id = cartao ? params.get("cartao") : "";
  const lista = useCartoes({familiaId:familia.id, enabled:cartao && credito && !!id});
  if (cartao ? !credito : !banco) return <p>Sem permissão para importar.</p>;
  if (privado) return <p>Mostre os valores para conferir o extrato.</p>;
  if (cartao && id && lista.isPending) return <p>Carregando cartão…</p>;
  if (cartao && id && lista.error) return <button onClick={()=>void lista.refetch()}>Tentar carregar cartão novamente</button>;
  const alvo = lista.data?.find(c=>c.id===id && !c.arquivado);
  if (cartao && !alvo) return <Navigate replace to="/cartoes"/>;
  return <>
    {cartao && params.get("passos")==="1" && <Link className={classes.botaoSecundario} to="/comecar">Voltar aos primeiros passos</Link>}
    <Arquivo key={familia.id+cartao+id} ciclo={alvo} cartaoId={alvo?.id ?? ""} nome={alvo?.nome} cartao={cartao} familiaId={familia.id} hoje={obterHojeNoFuso({fuso:familia.fuso})}/></>;
}

function Arquivo({familiaId,hoje,cartao,cartaoId,nome,ciclo}:{ciclo?:Parameters<typeof datasDaFatura>[1];cartaoId:string;nome?:string;familiaId:string;hoje:string;cartao:boolean}) {
  const contas = useContas({familiaId,enabled:!cartao});
  const [referencia,definirReferencia]=useState("");
  const [mesPdf,fixarMesPdf]=useState("");
  const senhaPdf=useRef<HTMLInputElement>(null);
  const [relatorioPdf,relatar]=useState<string[]>([]);
  const [saldoOfx,definirSaldo] = useState<number|null>(null);
  const [csv,editar] = useState("");
  const [arquivo,identificar] = useState("");
  const [conta,escolher] = useState("");
  const [linhas,carregar] = useState<Linha[]>([]);
  const [erro,avisar] = useState("");
  const [ocupado,bloquear] = useState(false);
  const [mes,mudar] = useState("");
  const [feitos,registrar] = useState<string[]>([]);
  const meses = [...new Set(linhas.map(l=>l.data.slice(0,7)))].sort();
  const banco = contas.data?.find(c=>c.id===conta);
  const [parciais,atualizar]=useState<Record<string,{valor:number;futuras:number;n:number}>>({});
  const informar=useCallback((id:string,valor:number,futuras:number,n:number)=>{
    atualizar(antes=>({...antes,[id]:{valor,futuras,n}}));
  },[]);
  const [abertos,abrirPainel]=useState<string[]>([]);
  const [lote,setLote]=useState<Awaited<ReturnType<typeof ler>>[]>([]);
  const previa=lote.reduce((s,a)=>{
    const v=parciais[a.linhas[0]!.chave];
    return v?{n:s.n+v.n,valor:s.valor+v.valor,futuras:s.futuras+v.futuras}:s;
  },{n:0,valor:0,futuras:0});
  async function ler(f:File) {
      if(cartao && /\.pdf$/i.test(f.name)){
        if(f.size>8*1024*1024)throw Error("Use um PDF de até 8 MB.");
        const {lerPdf}=await import("../utilidades/faturaPdf");
        const dataArquivo = f.name.match(/20\d{2}-(?:0[1-9]|1[0-2])-[0-3]\d/)?.[0];
        const mesArquivo = dataArquivo?.slice(0,7);
        const confere = ciclo && mesArquivo && datasDaFatura(mesDoFechamento(mesArquivo,ciclo),ciclo).vencimento===dataArquivo;
        const mesBase = referencia || (confere ? mesArquivo : "");
        const resultado=await lerPdf(await f.arrayBuffer(),mesBase,senhaPdf.current?.value??"");
        fixarMesPdf(referencia);
        relatar(v=>[...v,f.name+(mesBase?" · referência "+mesBase:"")+" · "+resultado.itens.length+" movimentos reconhecidos · linhas com data ignoradas: "+resultado.ignoradas]);
        return {arquivo:f.name,linhas:resultado.itens.map(m=>({...m,chave:crypto.randomUUID()})),saldoOfx:null};
      }
      if (!/\.(csv|ofx)$/i.test(f.name) || f.size>1024*1024) throw Error("Use CSV ou OFX de até 1 MB.");
      const bytes = await f.arrayBuffer();
      let texto:string;
      try { texto = new TextDecoder("utf-8",{fatal:true}).decode(bytes); }
      catch { texto = new TextDecoder("windows-1252").decode(bytes); }
      const itens = lerExtrato(texto,/\.ofx$/i.test(f.name)?"ofx":"csv",cartao);
      const saldoOfx= /\.ofx$/i.test(f.name) ? saldoOfxCartao(texto) : null;
      // Somente o resumo do identificador bancário sai do navegador.
      const linhas=await Promise.all(itens.map(async m=>{
        if(cartao && m.referencia) {
          const bytes=new TextEncoder().encode(familiaId+"|"+m.referencia);
          const hash=await crypto.subtle.digest("SHA-256",bytes);
          m.referencia=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
        }
        return {...m,chave:crypto.randomUUID()};
      }));
      return {arquivo:f.name,linhas,saldoOfx};
  }
  async function abrir(f:File,...resto:File[]) {
    bloquear(true);
    carregar([]);
    setLote([]);
    atualizar({});
    abrirPainel([]);
    relatar([]);
    fixarMesPdf("");
    avisar("");
    registrar([]);
    try {
      if(resto.length && [f,...resto].some(file=>/\.pdf$/i.test(file.name)) && referencia) throw Error("Com mês de referência, escolha apenas um PDF por vez.");
      if(resto.length>=12) throw Error("Escolha até 12 arquivos de cada vez.");
      const arquivos:Awaited<ReturnType<typeof ler>>[]=[];
      const vistos=new Set<string>();
      for(const file of [f,...resto]){
        const dados=await ler(file);
        const marca=JSON.stringify(dados.linhas.map(m=>JSON.stringify([m.data,m.titulo.trim().toLowerCase(),Math.abs(m.valor)])).sort());
        if(vistos.has(marca)) throw Error("Há arquivos com movimentos idênticos. Selecione apenas uma cópia de cada fatura.");
        vistos.add(marca);
        arquivos.push(dados);
      }
      editar("");
      if(resto.length) {
        const ordem=(a:typeof arquivos[number])=>a.arquivo.match(/20\d{2}-\d{2}-\d{2}/)?.[0] ?? a.linhas.map(m=>m.data).sort().at(-1)!;
        return setLote(arquivos.sort((a,b)=>ordem(a).localeCompare(ordem(b))));
      }
      const dados=arquivos[0]!;
      identificar(dados.arquivo);
      definirSaldo(dados.saldoOfx);
      carregar(dados.linhas);
      mudar(dados.linhas[0]!.data.slice(0,7));
    } catch(e) { avisar((e as Error).message); }
    finally { if(senhaPdf.current)senhaPdf.current.value=""; bloquear(false); }
  }
  return <main className={classes.pagina}>
    {cartao && <Link className={classes.linkDeAcao} to={"/cartoes/"+cartaoId}>← {nome}</Link>}
    <h1 className={classes.tituloDaPagina}>Importar {cartao?"fatura":"extrato"}</h1>
    <HistoricoImportacoes limpar={()=>{relatar([]);setLote([]);carregar([]);registrar([]);identificar("");definirSaldo(null)}} ocupado={ocupado} bloquear={bloquear}/>
    <fieldset disabled={ocupado} className={classes.cartao+" grid min-w-0 gap-3"}>
      {!cartao && <label className="grid gap-1 min-w-0">Conta de destino<select className={classes.selecao+" w-full min-w-0"} value={conta} disabled={!!feitos.length} onChange={e=>escolher(e.target.value)}>
        <option value="">Escolha sua conta</option>
        {contas.data?.filter(c=>c.tipo!=="reserva").map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}
      </select></label>}
      {!cartao && contas.error && <button onClick={()=>void contas.refetch()}>Tentar carregar contas novamente</button>}
      {cartao && <p className="text-sm">Até 12 faturas deste cartão. Confira e confirme cada arquivo separadamente.</p>}
      {cartao && <details className="text-sm">
        <summary className="cursor-pointer">Opções do PDF · senha e datas sem ano</summary>
        <label>Mês do vencimento para datas sem ano<input className={classes.campo+" w-full"} type="month" value={referencia} onChange={e=>definirReferencia(e.target.value)}/></label>
        <label>Senha do PDF, se houver<input ref={senhaPdf} className={classes.campo+" w-full"} type="password" autoComplete="off"/></label>
        <p>Preencha antes de escolher o arquivo. Até 8 MB e 40 páginas com texto. A senha e o PDF ficam no aparelho. Para datas sem ano, selecione uma fatura por vez.</p>
      </details>}
      {ocupado && <p role="status">Processando…</p>}
      <label className={classes.botaoSecundario+" cursor-pointer focus-within:ring-2"}>{cartao?"Escolher PDF, CSV ou OFX":"Escolher CSV ou OFX"}<input className="sr-only" type="file" multiple={cartao} accept={cartao?".csv,.ofx,.pdf":".csv,.ofx"} disabled={!cartao && !banco}
        onChange={e=>{const [arquivo,...outros]=Array.from(e.target.files??[]); e.target.value=""; if(arquivo)void abrir(arquivo,...outros)}}/></label>
      {(cartao || banco) && <details className="text-sm">
        <summary className="cursor-pointer py-1">Colar CSV</summary>
        <label>Dados com cabeçalho<textarea className={classes.campo+" min-h-28"} value={csv}
          placeholder="Data;Descrição;Valor" maxLength={1048576} onChange={e=>editar(e.target.value)}/></label>
        <button type="button" className={classes.botaoSecundario} disabled={!csv.trim()}
          onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");void abrir(new File([csv],"Dados colados.csv"))}}>Revisar CSV</button>
      </details>}
      {!!linhas.length && <p className="break-all text-sm">{arquivo} · {linhas.length} {linhas.length===1?"movimento":"movimentos"}</p>}
      <details className="text-sm"><summary>Como preparar o arquivo?</summary>
        <p>{cartao?"PDF com texto em linhas como 10/01/2026 Mercado 32,90 (até 8 MB), OFX em reais ou CSV com Data, Descrição e Valor. Confira o sinal das compras.":"OFX de uma conta ou CSV com Data, Descrição e Valor. Use sinal negativo nas saídas."} Também aceita Histórico ou Lançamento e colunas separadas de Débito e Crédito. Até 500 movimentos. Para CSV e OFX, até 1 MB.</p>
        <pre className="whitespace-pre-wrap">{"Data;Descrição;Valor\n10/01/2026;Mercado;-32,90"}</pre>
        <p>O arquivo fica no aparelho. Enviamos os movimentos confirmados e o nome do arquivo para o histórico familiar.</p>
      </details>
      {!cartao && meses.length>1 && <label>Mês para revisar<select className={classes.selecao} value={mes} onChange={e=>mudar(e.target.value)}>
        {meses.map(m=><option key={m}>{m}</option>)}
      </select></label>}
    </fieldset>
    {erro && <p role="alert">{erro}</p>}
    {relatorioPdf.length>0 && !erro && <aside className={classes.cartao+" text-sm break-words"} role="status">
      <strong>Confira o PDF original antes de importar</strong>
      {relatorioPdf.map((t,i)=><p key={i}>{t}</p>)}
      <p>A leitura pode ser parcial. Confira datas, sinais, parcelas e total. Marque as compras individualmente para confirmar.</p>
    </aside>}
    {!!lote.length && <AvisosDoLote arquivos={lote}/>}
    {!!lote.length && <section aria-live="polite" className={classes.cartaoCompacto}>
      <strong>Seleção pendente · {previa.n} {previa.n===1?"compra":"compras"} · {formatarCentavos(previa.valor)}</strong>
      <p>Parcelas futuras selecionadas · {formatarCentavos(previa.futuras)}</p>
      <p className={classes.ajudaDoCampo}>Confira uma fatura por vez, da mais antiga à mais recente. Se uma parcela seguinte já estiver no lote, importe cada uma pelo arquivo correspondente.</p>
    </section>}
    {lote.map((a,indice)=><details onToggle={e=>{
      const id=a.linhas[0]!.chave;
      if(e.currentTarget.open && !abertos.includes(id)) abrirPainel(lista=>[...lista,id]);
    }} key={a.linhas[0]!.chave} className="grid gap-2 min-w-0">
      <summary className={classes.cartao+" cursor-pointer break-all"}>{a.arquivo} · {a.linhas.length} {a.linhas.length===1?"movimento":"movimentos"}</summary>
      {abertos.includes(a.linhas[0]!.chave) && <ImportarFatura posteriores={lote.slice(indice+1).flatMap(outro=>outro.linhas)} informar={informar} {...a} cartaoId={cartaoId} familiaId={familiaId} hoje={hoje} ofx={/\.ofx$/i.test(a.arquivo)} ocupado={ocupado} bloquear={bloquear}/>}
    </details>)}
    {cartao && linhas.length>0 && <ImportarFatura referenciaPdf={mesPdf} cartaoId={cartaoId} arquivo={arquivo} saldoOfx={saldoOfx} key={linhas[0]!.chave} linhas={linhas} familiaId={familiaId} hoje={hoje} ofx={/\.ofx$/i.test(arquivo)} ocupado={ocupado} bloquear={bloquear}/>}
    {!!feitos.length && <p role="status">Importados neste arquivo · {feitos.length} · <Link className={classes.linkDeAcao} to="/contas">Ver contas</Link></p>}
    {linhas.length>0 && banco && <Revisao saldo={banco.saldoCentavos} saldoOfx={saldoOfx} key={conta+mes+linhas[0]!.chave} familiaId={familiaId} contaId={conta} nome={banco.nome}
      arquivo={arquivo} mes={mes} hoje={hoje} itens={linhas.filter(l=>l.data.startsWith(mes))} feitos={feitos}
      concluir={chave=>registrar(v=>[...v,chave])} ocupado={ocupado} bloquear={bloquear}/>}
  </main>;
}

function Revisao({saldo,saldoOfx,arquivo,familiaId,contaId,nome,mes,hoje,itens,feitos,concluir,ocupado,bloquear}:{
  saldo:number;saldoOfx:number|null;arquivo:string;familiaId:string;contaId:string;nome:string;mes:string;hoje:string;itens:Linha[];feitos:string[];
  concluir:(chave:string)=>void;ocupado:boolean;bloquear:(b:boolean)=>void;
}) {
  const consulta = usePainel(familiaId,"extrato",true,contaId,mes);
  const lista = useLancamentos({familiaId,mes});
  const cache = useQueryClient();
  type Acao = { id:string; revisao?:string; aviso:string };
  const [selecao,marcar] = useState<Record<string,Acao>>({});
  const [erro,avisar] = useState("");
  const [aceite,aceitar] = useState(false);
  const categorias = useCategoriasImportadas(familiaId,itens,false,()=>aceitar(false));
  const montado = useRef(true);
  useEffect(()=>{montado.current=true;return ()=>{montado.current=false}},[]);
  if (consulta.error || lista.error) return <button className={classes.botaoSecundario}
    onClick={()=>void Promise.all([consulta.refetch(),lista.refetch()])}>Falha ao conferir. Tentar novamente</button>;
  if (!consulta.data || !lista.data) return <p role="status">Conferindo movimentos…</p>;
  const sugestoes = conciliar(itens,contaId,lista.data,consulta.data,hoje);
  const linhas = itens.map((m,i)=>({...sugestoes[i]!,m,feito:feitos.includes(m.chave),acao:selecao[m.chave]}));
  const escolhidos = linhas.filter(l=>l.acao && !l.feito);
  const ids = escolhidos.flatMap(l=>l.acao?.id ? [l.acao.id] : []);
  const conflito = new Set(ids).size!==ids.length || escolhidos.some(l=>
    l.aviso!==l.acao?.aviso || (l.acao?.id && !l.opcoes.some(o=>o.id===l.acao?.id && o.revisao===l.acao.revisao)));
  const total = escolhidos.reduce((s,l)=>s+l.m.valor,0);
  function selecionar(proxima:Record<string,Acao>) {
    marcar(proxima);
    aceitar(false);
    avisar("");
  }
  function automatico() {
    const escolhas:Record<string,Acao> = {};
    for (const {m,feito,aviso,opcoes,exato} of linhas) {
      if (feito || aviso || (opcoes.length && !exato)) continue;
      escolhas[m.chave] = {id:exato?.id??"",revisao:exato?.revisao,aviso};
    }
    selecionar(escolhas);
    if (!Object.keys(escolhas).length) avisar("Nenhuma linha sem alertas. Revise as opções individualmente.");
  }
  async function importar() {
    const lote={id:crypto.randomUUID(),nome:arquivo.trim().slice(0,120)};
    if (escolhidos.length>100 || ocupado || conflito || !aceite || !escolhidos.length) return;
    bloquear(true);
    aceitar(false);
    avisar("");
    try {
      for (const {m,acao} of escolhidos) {
        if (!montado.current || !acao) break;
        const raiz = "/api/familias/"+familiaId+"/lancamentos";
        await chamarApi({caminho:acao.id ? raiz+"/"+acao.id+"/pagamentos" : raiz,metodo:"POST",
          chaveDeIdempotencia:m.chave,corpo:acao.id ? {lote,data:m.data,valorCentavos:Math.abs(m.valor),contaId,
            revisao:acao.revisao} : {lote,...dadosMovimento(m,contaId),categoriaId:categorias.categoria(m)}});
        if (!acao.id) await categorias.salvar(m);
        concluir(m.chave);
      }
    } catch(e) { avisar("Importação interrompida. Confira os pendentes. "+(e as Error).message); }
    finally {
      marcar({});
      bloquear(false);
      void cache.invalidateQueries({queryKey:["familia",familiaId]});
    }
  }
  return <section className={classes.cartao+" grid min-w-0 gap-3 text-sm"}>
    <DivergenciasImportacao ofx={saldoOfx} previsto={saldo+total} avisos={linhas.flatMap(l=>
      l.feito?[]:l.aviso?[l.aviso]:l.opcoes.length && !l.exato && !l.acao?["Escolha entre lançamentos semelhantes"]:[])}/>
    <RecorrenciasImportadas familiaId={familiaId} mes={mes} hoje={hoje} id={contaId} cartao={false} linhas={itens.filter(m=>m.valor<0)}/>
    <h2 className={classes.tituloDaSecao}>Conferir e conciliar · {mes.split("-").reverse().join("/")}</h2>
    <p>Confira as sugestões antes de confirmar. Faturas e transferências têm telas próprias.</p>
    <fieldset disabled={ocupado} className="grid min-w-0 gap-3">
      <button className={classes.botaoSecundario} onClick={()=>escolhidos.length?selecionar({}):automatico()}>
        {escolhidos.length?"Limpar seleção":"Selecionar sem alertas"}</button>
      <div className="max-h-[50vh] overflow-auto">
        {linhas.map(({m,aviso,opcoes,exato,feito,acao})=><div key={m.chave} className="grid min-w-0 gap-1 py-3 border-b border-borda">
          <div className="flex flex-wrap justify-between gap-1">
            <strong className="min-w-0 break-words">{m.titulo}</strong>
            <strong className={m.valor<0?"text-perigo":"text-sucesso"}>{formatarCentavos(m.valor)}</strong>
          </div>
          <p>{m.data.split("-").reverse().join("/")} · {feito?"Processado":aviso || (exato?"Correspondência exata":opcoes.length?"Escolha o lançamento":"Novo movimento")}</p>
          {!feito && m.data<=hoje && <select aria-label={"Destino de "+m.titulo} className={classes.selecao+" w-full min-w-0 max-w-full"}
            value={acao ? acao.id ? "id:"+acao.id : "novo" : ""}
            onChange={e=>{
              const valor = e.target.value;
              const proxima = {...selecao};
              const alvo = opcoes.find(o=>"id:"+o.id===valor);
              if (!valor) delete proxima[m.chave];
              else proxima[m.chave]={id:alvo?.id??"",revisao:alvo?.revisao,aviso};
              selecionar(proxima);
            }}>
            <option value="">Ignorar</option>
            {opcoes.map((o,i)=><option key={o.id} value={"id:"+o.id} disabled={ids.includes(o.id) && acao?.id!==o.id}>
              Conciliar · {o.titulo || "Sem título"} · {o.vencimento.slice(8)}/{o.vencimento.slice(5,7)}{opcoes.length>1?" · #"+(i+1):""}
            </option>)}
            <option value="novo">Criar lançamento</option>
          </select>}
          {!feito && acao && !acao.id && categorias.campo(m)}
        </div>)}
      </div>
      {escolhidos.length>ids.length && categorias.preferencia}
      <p aria-live="polite">Conciliar {ids.length} · Criar {escolhidos.length-ids.length}<br/>Variação em {nome} · {formatarCentavos(total)}</p>
      {conflito && <p role="alert">Os dados mudaram. Limpe a seleção e confira novamente.</p>}
      <label className="flex items-start gap-2"><input className="size-5 shrink-0" type="checkbox" checked={aceite} disabled={!escolhidos.length || conflito} onChange={e=>aceitar(e.target.checked)}/> Confirmo os pagamentos e recebimentos que alteram o saldo.</label>
      {escolhidos.length>100 && <p role="alert">Selecione até 100 movimentos por lote.</p>}
      <button className={classes.botaoPrimario} disabled={escolhidos.length>100 || !aceite || conflito || !escolhidos.length} onClick={()=>void importar()}>{ocupado?"Importando…":"Confirmar importação"}</button>
    </fieldset>
    {erro && <p role="alert">{erro}</p>}
  </section>;
}

function AvisosDoLote({arquivos}:{arquivos:{linhas:Linha[]}[]}) {
  const dias=new Map<string,number>();
  const historico=new Map<string,Map<string,number[]>>();
  const avisos=new Set<string>();
  const parcelas=new Set<string>();
  const sequencias=new Map<string,Set<number>>();
  arquivos.forEach(({linhas},i)=>linhas.forEach(m=>{
    if(ehEstorno(m)){avisos.add("Possível crédito · "+m.titulo+" · "+moedaLote(Math.abs(m.valor)));return}
    if(ehPagamento(m) || /^(estorno|cr[eé]dito|saldo anterior|total da fatura)/i.test(m.titulo)) return;
    const nome=estabelecimento(m.titulo);
    if(!nome) return;
    const parcela=lerParcela(m.titulo);
    const dia=m.titulo.trim().toLowerCase()+"|"+m.valor+"|"+m.data;
    if(dias.has(dia) && dias.get(dia)!==i) avisos.add("Possível duplicata entre arquivos · "+m.titulo);
    dias.set(dia,i);
    if(parcela) {
      const serie=nome+" · "+parcela.total+" parcelas de "+moedaLote(Math.abs(m.valor));
      const numeros=sequencias.get(serie)??new Set<number>();
      numeros.add(parcela.numero);
      sequencias.set(serie,numeros);
      parcelas.add(parcela.base+" · "+parcela.numero+" de "+parcela.total);
      return;
    }
    const chave=nome+"|"+Math.sign(m.valor);
    const meses=historico.get(chave)??new Map<string,number[]>();
    const mes=m.data.slice(0,7);
    const lista=meses.get(mes)??[];
    lista.push(Math.abs(m.valor));
    meses.set(mes,lista);
    historico.set(chave,meses);
  }));
  for(const [serie,numeros] of sequencias) if(numeros.size>1)
    avisos.add(serie+" · identificadas "+[...numeros].sort((a,b)=>a-b).join(", "));
  for(const [chave,meses] of historico){
    const nome=chave.split("|")[0]!;
    for(const [mes,valores] of meses){
      const antes=meses.get(deslocarMes({mes,deslocamento:-1}));
      if(!antes || antes.length!==1 || valores.length!==1) continue;
      const valor=valores[0]!, anterior=antes[0]!;
      const mudanca=valor===anterior?"Possível assinatura":valor>=anterior*2?"Valor fora do padrão":valor>anterior?"Possível reajuste":"Valor menor";
      avisos.add(mudanca+" · "+nome+" · "+moedaLote(anterior)+" → "+moedaLote(valor)+" em "+mes.split("-").reverse().join("/"));
    }
  }
  return <section className={classes.cartao+" text-sm break-words"} aria-label="Resumo dos arquivos">
    <strong>{arquivos.length} faturas · {arquivos.reduce((n,a)=>n+a.linhas.length,0)} movimentos</strong>
    {!!avisos.size && <details open><summary>Conferir cobranças ({avisos.size})</summary>
      {[...avisos].map(a=><p key={a} className="py-1">{a}</p>)}</details>}
    {!!parcelas.size && <details><summary>Parcelas identificadas ({parcelas.size})</summary>
      {[...parcelas].map(a=><p key={a}>{a}</p>)}</details>}
    <p>Revise por arquivo. Nenhuma assinatura será criada automaticamente.</p>
  </section>;
}
