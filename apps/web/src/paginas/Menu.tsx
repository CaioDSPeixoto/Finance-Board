import { useLocation } from "react-router";
import { useLancamentos, useFaturasDoMes, useFatura, useCategorias } from "../api/financeiro";
import { obterHojeNoFuso } from "../utilidades/datas";
import { ValorProtegido } from "../componentes/ValorProtegido";
import { formatarCentavos } from "../utilidades/dinheiro";
import { versao, marcador } from "../versao";
import { PrimeirosPassos } from "../componentes/PrimeirosPassos";
import { ferramentas } from "../textos/ferramentas";
import { GuiaDaCaju } from "../componentes/GuiaDaCaju";
import { promptFinanceiro } from "../textos/promptFinanceiro";
import { useRef, useState } from "react";
import { chamarApi } from "../api/cliente";
import { pode } from "../api/financeiro";
import { Link } from "react-router";
import { useSair, useUsuarioAtual } from "../api/usuario";
import { Icone, type NomeDoIcone } from "../componentes/Icone";
import { IconeEmCirculo } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

type Item = { para: string; icone: NomeDoIcone; titulo: string; descricao: string; termos?: string };

function normalizar(valor: string) {
  return valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function Menu() {
  const textos = useTextos();
  const { familia, abrirLancamento } = useFamiliaAtual();
  const usuario = useUsuarioAtual();
  const sair = useSair();
  const [busca, pesquisar] = useState("");
  const focar = useLocation().search === "?buscar=1";
  const filtro = normalizar(busca);
  const palavras = filtro.split(/\s+/);
  const combina = (valor: string) => {
    const texto = normalizar(valor);
    return palavras.every(p => texto.includes(p));
  };
  const rotina: Item[] = [
    { para:"/contas", icone:"contas", titulo:textos.contas.titulo, descricao:"Confira saldos, extratos e transferências.", termos:"banco carteira dinheiro ajustar pix" },
    { para:"/cartoes", icone:"cartoes", titulo:textos.cartoes.titulo, descricao:"Veja compras, parcelas, assinaturas e faturas.", termos:"importar fatura CSV OFX ver cartão crédito pagar registrar lançar fatura aberta próxima limite compra" },
    { para:"/fixos", icone:"fixos", titulo:textos.fixos.titulo, descricao:"Organize o que se repete, como aluguel e salário.", termos:"mensal recorrente água luz" },
  ];
  const estrategia: Item[] = [
    { para:"/metas", icone:"meta", titulo:textos.metas.titulo, descricao:"Acompanhe quanto falta para alcançar um objetivo.", termos:"guardar poupar reserva aporte" },
    { para:"/financas", icone:"grafico", titulo:"Saúde financeira", descricao:"Explore orçamentos, relatórios e simulações." },
  ];
  function usos(i:Item){
    try {return Number(localStorage.getItem("usos:"+usuario.data?.uid+":"+familia.id+":"+i.para))} catch {return 0}
  }
  const frequentes=[...rotina,...estrategia].filter(i=>usos(i)>=2).sort((a,b)=>usos(b)-usos(a)).slice(0,2);
  const extras: Item[] = [
    { para:"/conquistas", icone:"trofeu", titulo:"Conquistas da Caju", descricao:"Veja as missões e os selos da família." },
  ];
  if (pode(familia,"lancar") && pode(familia,"pagar")) extras.unshift({
    para:"/importar", icone:"contas", titulo:"Importar extrato bancário", descricao:"Confira um arquivo CSV ou OFX antes de lançar.", termos:"banco conciliar CSV OFX" });
  if(pode(familia,"exportar")) extras.push({para:"/exportar",icone:"copiar",titulo:"Exportar dados",descricao:"Baixe o JSON da família e um roteiro para análise com IA.",termos:"baixar arquivo"});
  extras.push({para:"/novidades",icone:"ideia",titulo:"Novidades da Caju"+(usuario.data && !marcador(usuario.data.uid,"lida")?" · Novo":""),descricao:"Veja o que mudou na versão "+versao+" e consulte o histórico.",termos:"release atualização versão"});
  extras.push({para:"/chamados",icone:"ideia",titulo:"Sugestões e problemas",descricao:"Envie uma ideia ou erro com imagem e acompanhe a resposta.",termos:"ticket ajuda suporte bug chamado"});
  const ajustes: Item[] = [
    { para:"/familia/configurar", icone:"familia", titulo:"Membros e configurações da família", descricao:familia.papel==="dono"?"Início do acompanhamento, convites e permissões.":"Veja os membros e confira seu acesso.",termos:"configurar família" },
    { para:"/familia", icone:"familia", titulo:"Trocar ou criar família", descricao:"Escolha qual família usar.", termos:"permissões convidar trocar" },
    { para:"/configuracoes", icone:"configuracoes", titulo:textos.configuracoes.titulo, descricao:"Senha, notificações, aparência e privacidade.", termos:"tema cores letra push segurança" },
  ];
  if (usuario.data?.podeConvidar) ajustes.push({ para:"/convidar", icone:"convite", titulo:textos.convidarPessoas.titulo, descricao:textos.convidarPessoas.descricaoNoMenu });
  const atalhos: Item[] = [
    { para:"/comecar", icone:"ideia", titulo:"Primeiros passos", descricao:"Organize sua família com a Caju.", termos:"cadastro inicial começar" },
    { para:"/", icone:"inicio", titulo:"Início", descricao:"Confira o saldo e os próximos vencimentos.", termos:"vencidos resumo" },
    { para:"/lancamentos", icone:"lancamentos", titulo:"Lançamentos", descricao:"Veja entradas, gastos e pagamentos do mês.", termos:"ver pagar receber lixeira histórico despesas" },
    { para:"/planejamento", icone:"calendario", titulo:"Planejar", descricao:"Veja parcelas e saldos previstos para os próximos meses.", termos:"calendário ver parcelas futuro planejamento" },
    ...ferramentas.map(f=>({...f, icone:"grafico" as const, para:"/financas?aba="+encodeURIComponent(f.titulo)})),
  ];
  const resultados = filtro ? [...rotina,...estrategia,...extras,...ajustes,...atalhos]
    .filter(i=>combina([i.titulo,i.descricao,i.termos].join(" ")))
    .sort((a,b)=>Number(combina(b.titulo))-Number(combina(a.titulo))) : [];
  const renda=/13|decimo terceiro/.test(filtro)?"13º salário":/ppr|participacao|lucros/.test(filtro)?"PPR":undefined;
  const lancar = filtro && pode(familia,"lancar") && (renda || combina("novo lançamento lançar registrar adicionar entrada gasto despesa receita"));
  const exibirSaida = combina("sair da conta encerrar sessão logout");

  const admin = usuario.data?.ehAdministrador && combina(textos.admin+" "+textos.usuariosDoSistema.titulo+" bloqueado chamados sugestões suporte tickets");
  const guia = combina("Guia da Caju ajuda tutorial por onde começar primeiros passos");
  return <main className={classes.pagina}>
    <header className="grid gap-3">
      <h1 className={classes.tituloDaPagina}>{textos.menu.titulo}</h1>
      <div className="flex items-center gap-2">
        <input type="search" autoComplete="off" className={classes.campo+" min-w-0"} aria-label="Buscar no menu"
          autoFocus={focar} placeholder="Função ou movimentação" value={busca} onChange={e=>pesquisar(e.target.value)} />
        {busca && <button className={classes.linkDeAcao+" min-h-11 shrink-0 whitespace-nowrap"} onClick={()=>pesquisar("")}>Limpar</button>}
      </div>
    </header>
    {guia && <div className="grid items-start gap-2 sm:grid-cols-2"><PrimeirosPassos /><GuiaDaCaju /></div>}
    {filtro ? <>
      <p role="status" className={classes.textoSuave}>{resultados.length || admin || guia || lancar || exibirSaida
        ? "Resultados da busca" : "Nenhum atalho com esse nome."}</p>
      {lancar && <button className={classes.botaoPrimario} onClick={()=>abrirLancamento(renda)}>
        <Icone nome="mais" />{renda?"Registrar "+renda:textos.navegacao.novoLancamento}
      </button>}
      {resultados.length>0 && <Lista itens={resultados} />}
      {filtro.length>=2 && <BuscaDeMovimentos key={familia.id} termo={filtro}/>}
    </> : <>
      {frequentes.length>0 && <nav aria-label="Mais usados" className="flex flex-wrap items-center gap-2">Mais usados {frequentes.map(i=><Link key={i.para} className={classes.botaoSecundario} to={i.para}>{i.titulo}</Link>)}</nav>}
      <section><h2 className={classes.tituloDaSecao}>Dia a dia</h2><Lista itens={rotina} /></section>
      <section><h2 className={classes.tituloDaSecao}>Estratégia e objetivos</h2><Lista itens={estrategia} /></section>
      <Grupo titulo="Extras opcionais" itens={extras} />
      <section><h2 className={classes.tituloDaSecao}>Família e configurações</h2><Lista itens={ajustes} /></section>
    </>}

    {admin && <section className="rounded-2xl border border-destaque bg-destaque-fundo p-3">
      <h2 className="mb-2 text-xs font-bold uppercase text-destaque-claro">{textos.admin}</h2>
      <Lista itens={[{para:"/admin/chamados",icone:"ideia",titulo:"Gerenciar chamados",descricao:"Responder, finalizar ou encerrar solicitações."},{para:"/usuarios",icone:"familia",titulo:textos.usuariosDoSistema.titulo,descricao:textos.usuariosDoSistema.descricaoNoMenu}]} />
    </section>}
    {exibirSaida && <footer className="grid gap-2 text-center">
      <p className={classes.textoPequenoSuave+" break-all"}>{usuario.data?.email}</p>
      <button type="button" onClick={() => sair.mutate()} disabled={sair.isPending} className={classes.botaoPerigoSuave+" h-12 w-full"}>
        <Icone nome="sair" />{textos.menu.sairDoApp}
      </button>
    </footer>}
  </main>;
}

function Grupo({ titulo, itens, detalhe, children }: { titulo:string; itens:Item[]; detalhe?:string; children?:React.ReactNode }) {
  return <details className={classes.cartao}>
    <summary className="cursor-pointer font-bold">{titulo}
      <span className={"mt-1 block font-normal "+classes.textoPequenoSuave}>
        {[...itens.map(i=>i.titulo),detalhe].filter(Boolean).join(" · ")}
      </span>
    </summary>
    <div className="mt-3 grid gap-2"><Lista itens={itens} />{children}</div>
  </details>;
}

function Lista({ itens }: { itens:Item[] }) {
  const colunas = itens.length === 3 ? "sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3" : itens.length > 1 ? "sm:grid-cols-2" : "";
  return <ul className={"menu-caju grid gap-2 "+colunas+(itens.length === 3 ? " menu-triplo" : "")}>{itens.map(i=><ItemDoMenu key={i.para} {...i} />)}</ul>;
}

function ItemDoMenu({ para, icone, titulo, descricao }: Item) {
  return (
    <li>
      <Link data-guia={para.slice(1)} to={para} className={classes.linhaClicavel + " h-full max-sm:p-3 [overflow-wrap:anywhere]"}>
        <IconeEmCirculo icone={icone} tom="destaque" />
        <span className="min-w-0 flex-1">
          <span className="block font-extrabold">{titulo}</span>
          <span className={`block ${classes.textoPequenoSuave}`}>{descricao}</span>
        </span>
        <span className="text-texto-apagado">
          <Icone nome="seguir" tamanho={18} />
        </span>
      </Link>
    </li>
  );
}

export function Exportar() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const [ocupado, processar] = useState(false);
  const [identificar, incluirNome] = useState(false);
  const [mensagem, informar] = useState("");
  if(!pode(familia,"exportar")) return <Link to="/menu">Voltar ao menu</Link>;
  return <main className={classes.pagina}>
    <Link className={classes.linkDeAcao} to="/menu">← Menu</Link>
    <h1 className={classes.tituloDaPagina}>Exportar dados</h1>
    <p>Família · {familia.nome}</p>
    <form className="mt-3 grid gap-3" onSubmit={async e => {
      e.preventDefault();
      if (ocupado) return;
      const senha = new FormData(e.currentTarget).get("senha");
      e.currentTarget.reset();
      processar(true);
      informar("");
      try {
        const dados = await chamarApi({ caminho: "/api/familias/" + familia.id + "/exportacao", metodo: "POST", corpo: { senha } });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([JSON.stringify(dados,null,2)], {type:"application/json"}));
        link.download = "finance-board-" + (identificar?normalizar(familia.nome).replace(/[^a-z0-9]+/g,"-")+"-"+familia.id.slice(-4)+"-":"") + new Date().toISOString().slice(0,10) + ".json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        informar(textos.prontoExportar);
      } catch (erro) { informar((erro as Error).message); }
      finally { processar(false); }
    }}>
      <p className={classes.textoSuave}>{textos.avisoExportar}</p>
      {familia.inicioAcompanhamento && <p>O arquivo inclui o histórico anterior a {familia.inicioAcompanhamento.split("-").reverse().join("/")}.</p>}
      <label className="flex items-center gap-2"><input type="checkbox" checked={identificar} onChange={e=>incluirNome(e.target.checked)}/>Incluir a família no nome do arquivo</label>
      <label className={classes.rotuloDeCampo}>{textos.senhaExportar}
        <input className={classes.campo} name="senha" type="password" autoComplete="current-password" required disabled={ocupado} />
      </label>
      <button className={classes.botaoPrimario} disabled={ocupado}>{textos.baixar}</button>
      <p role="status" className="empty:hidden">{mensagem}</p>
    </form>
    <AjudaParaIA />
  </main>;
}

function AjudaParaIA() {
  const campo = useRef<HTMLTextAreaElement>(null);
  const [aberto, mostrar] = useState(false);
  const [aviso, avisar] = useState("");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(promptFinanceiro);
      avisar("Prompt copiado.");
    } catch {
      mostrar(true);
      avisar("Selecione e copie o texto abaixo manualmente.");
      requestAnimationFrame(() => {
        campo.current?.focus();
        campo.current?.select();
      });
    }
  }

  return (
    <section className="mt-5 grid min-w-0 gap-3 border-t border-borda pt-4">
      <h3 className="font-semibold">Vai usar IA?</h3>
      <p className="text-sm">Anexe o JSON à conversa e cole o prompt para avaliar gastos, cartões e os próximos 12 meses.</p>
      <p className={classes.ajudaDoCampo}>Revise os dados da família antes de compartilhar. Este botão copia apenas o texto.</p>
      <button type="button" className={classes.botaoSecundario} onClick={copiar}>
        <Icone nome="copiar" tamanho={18} />
        Copiar prompt
      </button>
      <p className="text-sm empty:hidden" role="status">{aviso}</p>
      <details open={aberto} onToggle={e => mostrar(e.currentTarget.open)}>
        <summary className="cursor-pointer py-3 text-sm font-semibold">Ver prompt sugerido</summary>
        <textarea ref={campo} className={classes.campo + " resize-y text-sm"} rows={9}
          aria-label="Prompt para análise financeira" readOnly value={promptFinanceiro} />
      </details>
    </section>
  );
}

function BuscaDeMovimentos({termo}:{termo:string}){
  const {familia} = useFamiliaAtual();
  const [mes,selecionar] = useState(obterHojeNoFuso({fuso:familia.fuso}).slice(0,7));
  const [compras, incluir] = useState(false);
  return <section className={classes.cartao}>
    <label className={classes.rotuloDeCampo}>Movimentações do mês
      <input className={classes.campo} type="month" value={mes} onChange={e=>{selecionar(e.target.value);incluir(false)}}/>
    </label>
    {/^\d{4}-(0[1-9]|1[0-2])$/.test(mes) && <Resultados mes={mes} termo={termo} compras={compras} incluir={()=>incluir(true)}/>}
  </section>;
}

function Resultados({mes,termo,compras,incluir}:{mes:string;termo:string;compras:boolean;incluir:()=>void}){
  const {familia} = useFamiliaAtual();
  const args = {familiaId:familia.id,mes};
  const lista = useLancamentos(args);
  const faturas = useFaturasDoMes(args);
  const categorias = useCategorias(args);
  const nomes = new Map(categorias.data?.map(c=>[c.id,c.nome]));
  if(lista.isError || faturas.isError || categorias.isError) return <p role="alert">Falha ao consultar o mês. Tente novamente.</p>;
  if(!lista.data || !faturas.data || !categorias.data) return <p role="status">Buscando…</p>;
  const itens = lista.data.filter(i=>normalizar([i.titulo,i.observacao,nomes.get(i.categoriaId??"")].join(" ")).includes(termo));
  const contas = faturas.data.filter(f=>normalizar("fatura "+f.cartaoNome).includes(termo));
  return <div className="mt-3 grid gap-2">
    <p role="status">{itens.length} {itens.length===1?"lançamento":"lançamentos"}{contas.length>0 && " · "+contas.length+(contas.length===1?" fatura":" faturas")}</p>
    {itens.slice(0,5).map(i=><Link className={classes.linhaClicavel} key={i.id} state={{busca:termo,familiaId:familia.id}} to={"/lancamentos?mes="+mes}>
      {i.titulo || nomes.get(i.categoriaId??"") || "Lançamento"} · {i.vencimento.slice(8)}/{mes.slice(5)} · <ValorProtegido>{formatarCentavos(i.valorCentavos)}</ValorProtegido>
    </Link>)}
    {itens.length>5 && <Link className={classes.linkDeAcao} state={{busca:termo,familiaId:familia.id}} to={"/lancamentos?mes="+mes}>Ver todos os lançamentos encontrados</Link>}
    {contas.map(f=><Link key={f.id} className={classes.linhaClicavel} to={"/cartoes/"+f.cartaoId+"?mes="+f.mes}>Fatura · {f.cartaoNome}</Link>)}
    {!compras && faturas.data.length>0 && <button className={classes.botaoSecundario} onClick={incluir}>Buscar compras das faturas do mês</button>}
    {compras && faturas.data.map(f=><Compras key={f.id} cartaoId={f.cartaoId} nome={f.cartaoNome} termo={termo} mes={f.mes}/>)}
  </div>;
}

function Compras({cartaoId,nome,termo,mes}:{cartaoId:string;nome:string;termo:string;mes:string}){
  const {familia}=useFamiliaAtual();
  const fatura=useFatura({familiaId:familia.id,cartaoId,mes});
  if(fatura.isError) return <p role="alert">Falha ao consultar {nome}.</p>;
  if(!fatura.data) return <p role="status">Buscando em {nome}…</p>;
  const itens=fatura.data.itens.filter(i=>normalizar(i.titulo??"").includes(termo));
  return <Link className={classes.linhaClicavel} to={"/cartoes/"+cartaoId+"?mes="+mes}>
    {nome} · {itens.length} {itens.length===1?"resultado":"resultados"} {itens.length>0 && " · "}{itens.slice(0,3).map(i=>i.titulo).join(", ")}
  </Link>;
}
