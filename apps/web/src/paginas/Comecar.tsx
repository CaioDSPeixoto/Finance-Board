import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useIsMutating } from "@tanstack/react-query";
import { pode, useCartoes } from "../api/financeiro";
import { useUsuarioAtual } from "../api/usuario";
import { useFamiliaAtual } from "../contexto/familia";
import { ExpressaoDaCaju } from "../componentes/ExpressaoDaCaju";
import { classes } from "../tema/classes";
import { FormularioDeConta } from "./Contas";
import { FormularioDeFixo } from "./Fixos";
import { FormularioDeMeta } from "./Metas";
import { FormularioDeCartao } from "./Cartoes";

const etapas = [
  { id:"saldo", permissao:"contas", pergunta:"Onde está seu dinheiro hoje?", dica:"Informe o saldo atual de uma conta ou pule para usar a conta padrão.", acao:"Adicionar conta" },
  { id:"renda", permissao:"fixos", pergunta:"Você recebe todo mês?", dica:"Comece pela próxima renda. Se o salário deste mês já entrou no saldo, escolha o mês seguinte.", acao:"Cadastrar renda mensal" },
  { id:"despesa", permissao:"fixos", pergunta:"Quais contas se repetem?", dica:"Comece pelo próximo aluguel, internet ou outra conta mensal. Use valor estimado se ele variar.", acao:"Cadastrar gasto mensal" },
  { id:"cartao", permissao:"cartoes", pergunta:"Usa cartão de crédito?", dica:"Confira no banco o limite total e o disponível. A diferença ficará como saldo anterior.", acao:"Adicionar cartão" },
  { id:"fatura", permissao:"comprar", pergunta:"Tem faturas em aberto?", dica:"Escolha o cartão e o fechamento. Registre apenas o saldo que ainda não detalhou em compras.", acao:"Ver fatura" },
  { id:"parcelas", permissao:"comprar", pergunta:"Ainda está pagando parcelas?", dica:"Informe as parcelas pagas e o total que falta. Evite repetir valores já incluídos na fatura.", acao:"Ver parcelas" },
  { id:"meta", permissao:"metas", pergunta:"Quer guardar dinheiro para algo?", dica:"Escolha um objetivo e um prazo. Se já reservou uma parte, confira de qual conta ela saiu.", acao:"Criar meta" },
] as const;

function ler(chave: string) {
  try { return localStorage.getItem(chave); } catch { return null; }
}
function guardar(chave: string, valor: string) {
  try { localStorage.setItem(chave,valor); } catch { /* A navegação continua em memória. */ }
}

export default function Comecar() {
  const { familia } = useFamiliaAtual();
  const uid = useUsuarioAtual().data?.uid;
  return uid ? <Roteiro key={familia.id+uid} usuario={uid} /> : null;
}

function Roteiro({ usuario }: { usuario: string }) {
  const { familia, mostrarAviso } = useFamiliaAtual();
  const chave = "caju-config:" + usuario + ":" + familia.id;
  const lista = etapas.filter(e => pode(familia,e.permissao));
  const [id, selecionar] = useState(()=>ler(chave) ?? lista[0]?.id);
  const indice = id === "fim" ? lista.length : Math.max(0,lista.findIndex(e=>e.id===id));
  const etapa = lista[indice];
  const [editando, editar] = useState(false);
  const [salvo, salvar] = useState(false);
  const ocupado = useIsMutating() > 0;
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(()=>{ titulo.current?.focus({preventScroll:true}); window.scrollTo(0,0); },[id,editando]);
  function ir(n: number) {
    const destino = lista[n]?.id ?? "fim";
    guardar(chave,destino);
    if (destino==="fim") guardar("caju-passos:"+usuario+":"+familia.id,"1");
    selecionar(destino);
    salvar(false);
    editar(false);
  }
  const props = {
    aoTerminar: ()=>editar(false),
    aoSalvarComSucesso: ()=>{
      editar(false);
      guardar(chave,lista[indice+1]?.id ?? "fim");
      salvar(true);
      mostrarAviso({texto:"Cadastro salvo.",reacao:"recibo"});
    },
  };
  const cartao = etapa?.id==="parcelas" || etapa?.id==="fatura";
  return <main className={classes.pagina}>
    <header className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2 font-bold"><ExpressaoDaCaju pequena tipo="livro"/>Primeiros passos</span>
      {!ocupado && <Link to="/" className={classes.linkDeAcao}>Ir ao Início</Link>}
    </header>
    {etapa ? <>
      <div>
        <p className={classes.textoSuave}>Etapa {indice+1} de {lista.length}</p>
        <progress aria-label="Etapas percorridas" className="h-2 w-full accent-destaque" value={indice+1} max={lista.length}/>
      </div>
      <div className="grid gap-2">
        <h1 ref={titulo} tabIndex={-1} className={classes.tituloDaPagina}>{etapa.pergunta}</h1>
        <p className={classes.textoSuave}>{etapa.dica}</p>
      </div>
      {editando ? <div key={etapa.id}>
        {etapa.id==="saldo" && <FormularioDeConta {...props}/>}
        {(etapa.id==="renda" || etapa.id==="despesa") && <FormularioDeFixo tipoInicial={etapa.id==="renda"?"entrada":"despesa"} {...props}/>}
        {etapa.id==="cartao" && <FormularioDeCartao {...props}/>}
        {etapa.id==="meta" && <FormularioDeMeta {...props}/>}
      </div> : <>
        {cartao ? <EscolherCartao parcelas={id==="parcelas"}/> :
          <button className={salvo ? classes.botaoSecundario : classes.botaoPrimario} onClick={()=>editar(true)}>
            {salvo ? "Adicionar mais um" : etapa.acao}
          </button>}
        <div className="flex flex-wrap justify-between gap-2">
          {indice>0 && <button className={classes.linkDeAcao} onClick={()=>ir(indice-1)}>Voltar</button>}
          <button className={salvo || cartao ? classes.botaoPrimario : classes.botaoSecundario} onClick={()=>ir(indice+1)}>
            {salvo || cartao ? "Continuar" : "Pular etapa"}
          </button>
        </div>
      </>}
      <p className={classes.textoPequenoSuave}>Cada cadastro é salvo ao confirmar. Retome pelo Menu neste navegador.</p>
    </> : <>
      <h1 ref={titulo} tabIndex={-1} className={classes.tituloDaPagina}>{lista.length ? "Próximo passo" : "Acompanhe sua família"}</h1>
      <p className={classes.textoSuave}>Confira o que vence hoje e abra Planejar para ver os próximos meses.</p>
      <Link to="/" className={classes.botaoPrimario}>Conferir o dia</Link>
      <Link to="/lancamentos" className={classes.botaoSecundario}>Ver lançamentos</Link>
      <Link to="/planejamento" className={classes.botaoSecundario}>Planejar o mês</Link>
      {!!lista.length && <button className={classes.linkDeAcao} onClick={()=>ir(0)}>Rever etapas</button>}
    </>}
  </main>;
}

function EscolherCartao({ parcelas }: { parcelas:boolean }) {
  const { familia } = useFamiliaAtual();
  const cartoes = useCartoes({familiaId:familia.id});
  if (cartoes.isPending) return <p role="status">Carregando cartões…</p>;
  if (cartoes.isError) return <button onClick={()=>void cartoes.refetch()} className={classes.botaoSecundario}>Tentar carregar cartões novamente</button>;
  if (!cartoes.data.length) return <p className={classes.textoSuave}>Ainda não há cartões. Você pode continuar sem eles.</p>;
  return <div className="grid gap-2">
    {cartoes.data.map(c=><Link key={c.id} className={classes.botaoSecundario}
      to={"/cartoes/"+c.id+(parcelas?"?modo=parcelas":"")}>{c.nome} · {parcelas?"Parcelas":"Fatura"}</Link>)}
    <p className={classes.textoPequenoSuave}>Depois de conferir, retome em Menu → Configurar com a Caju.</p>
  </div>;
}
