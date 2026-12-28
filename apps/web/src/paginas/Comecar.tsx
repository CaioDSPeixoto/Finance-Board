import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useIsMutating } from "@tanstack/react-query";
import { OpcoesCartao } from "../componentes/OpcoesCartao";
import { useValoresOcultos } from "../api/usuario";
import { useExcluirConta, useExcluirFixo, useEncerrarMeta } from "../api/financeiro";
import { ValorProtegido } from "../componentes/ValorProtegido";
import { formatarCentavos } from "../utilidades/dinheiro";
import { pode, useCartoes, useContas, useFixos, useMetas } from "../api/financeiro";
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
  { id:"renda", permissao:"fixos", pergunta:"Você recebe todo mês?", dica:"Cadastre apenas rendas que se repetem. Para o 13º ou PPR, use Entrada ou gasto.", acao:"Cadastrar renda mensal" },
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
  const semCartao=useCartoes({familiaId:familia.id,enabled:etapa?.id==="cartao"}).data?.length===0;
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
          {etapa.id==="cartao" && semCartao?<button className={classes.botaoSecundario} onClick={()=>ir(lista.filter(e=>e.id!=="meta").length)}>Não uso cartão</button>:
          <button className={salvo || cartao ? classes.botaoPrimario : classes.botaoSecundario} onClick={()=>ir(indice+1)}>
            {salvo || cartao ? "Continuar" : "Pular etapa"}
          </button>}
        </div>
      </>}
      <Registros key={etapa.id} etapa={etapa.id} familiaId={familia.id}/>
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

function Registros({etapa,familiaId}:{etapa:string;familiaId:string}) {
  const {familia}=useFamiliaAtual();
  const ocultos=useValoresOcultos();
  const excluirConta=useExcluirConta({familiaId});
  const excluirFixo=useExcluirFixo({familiaId});
  const encerrar=useEncerrarMeta({familiaId});
  const [alvo,confirmar]=useState("");
  const [destino,mudar]=useState("");
  const [erro,avisar]=useState("");
  const ocupado=excluirConta.isPending || excluirFixo.isPending || encerrar.isPending;
  const dono=familia.papel==="dono";
  const contas=useContas({familiaId,enabled:etapa==="saldo"});
  const fixos=useFixos({familiaId,enabled:etapa==="renda" || etapa==="despesa"});
  const metas=useMetas({familiaId,enabled:etapa==="meta"});
  const credito=["cartao","parcelas","fatura"].includes(etapa);
  const cartoes=useCartoes({familiaId,enabled:credito});
  const consulta=credito?cartoes:etapa==="saldo"?contas:etapa==="meta"?metas:fixos;
  const destinos=contas.data?.filter(c=>c.tipo!=="reserva" && c.id!==alvo)??[];
  async function remover(id:string){
    if(ocupado || alvo!==id) return;
    try{
      if(etapa==="saldo") await excluirConta.mutateAsync({contaId:id,contaDestinoId:destino});
      else if(etapa==="meta") await encerrar.mutateAsync({metaId:id});
      else await excluirFixo.mutateAsync({fixoId:id});
      confirmar("");
    }catch(e){avisar((e as Error).message)}
  }
  if(consulta.isError) return <button onClick={()=>void consulta.refetch()}>Tentar carregar os cadastros novamente</button>;
  const linhas=credito?cartoes.data?.map(c=>({
    id:c.id,nome:c.nome,rotulo:etapa==="cartao"?"Limite":etapa==="fatura"?"Fatura em aberto":"Limite utilizado",
    valor:etapa==="cartao"?c.limiteCentavos:etapa==="fatura"?(c.faturaAPagar??c.faturaAtual).abertoCentavos:c.usadoCentavos
  })):etapa==="saldo"?contas.data?.filter(c=>c.tipo!=="reserva" && (!c.padrao || c.saldoCentavos!==0))
    .map(c=>({id:c.id,nome:c.nome,rotulo:"Saldo",valor:c.saldoCentavos})):
    etapa==="meta"?metas.data?.filter(m=>m.situacao!=="encerrada").map(m=>({id:m.id,nome:m.nome,rotulo:"Alvo",valor:m.valorAlvoCentavos})):
    fixos.data?.filter(f=>f.situacao==="ativo" && f.tipo===(etapa==="renda"?"entrada":"despesa"))
      .map(f=>({id:f.id,nome:f.titulo,rotulo:"Dia "+f.diaDoVencimento,valor:f.valorCentavos}));
  return <section aria-live="polite" aria-busy={consulta.isFetching}>
    {!!linhas?.length && <div className={classes.cartao}>
      <h2 className="font-semibold">Já cadastrado · {linhas.length}</h2>
      <ul>{linhas.map(l=><li key={l.id} className="flex flex-wrap justify-between gap-2 border-t border-borda py-2 text-sm">
        <span className="break-all"><ValorProtegido>{l.nome}</ValorProtegido></span>
        <span>{l.rotulo} · <ValorProtegido>{formatarCentavos(l.valor)}</ValorProtegido></span>
        {!ocultos && credito && etapa==="cartao" && dono && cartoes.data?.find(c=>c.id===l.id) &&
          <OpcoesCartao cadastro cartao={cartoes.data.find(c=>c.id===l.id)!}/>}
        {credito && etapa!=="cartao" && <Link className={classes.linkDeAcao} to={"/cartoes/"+l.id}>Revisar ou excluir compras</Link>}
        {!ocultos && !credito && (etapa==="meta"?pode(familia,"editarMetas"):dono) &&
          !(etapa==="saldo" && contas.data?.find(c=>c.id===l.id)?.padrao) &&
          (alvo!==l.id?<button disabled={ocupado} className={classes.botaoPerigoSuave}
            onClick={()=>{confirmar(l.id);mudar("");avisar("")}}>{etapa==="meta"?"Encerrar meta":"Excluir"}</button>:
          <fieldset disabled={ocupado} className="grid w-full min-w-0 gap-2">
            {etapa==="saldo"?<label>Para onde transferir o saldo e os vínculos?
              <select value={destino} className={classes.selecao+" w-full"} onChange={e=>mudar(e.target.value)}>
                <option value="">Escolha uma conta</option>
                {destinos.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}
              </select></label>:<p>{etapa==="meta"?"A meta sairá desta lista. O dinheiro já guardado continua reservado.":
                "Excluir este cadastro e retirar os lançamentos em aberto? O histórico pago será preservado."}</p>}
            {erro && <p role="alert">{erro}</p>}
            <button className={classes.botaoPerigo} disabled={etapa==="saldo" && !destinos.some(c=>c.id===destino)}
              onClick={()=>void remover(l.id)}>{etapa==="meta"?"Confirmar encerramento":"Confirmar exclusão"}</button>
            <button className={classes.botaoSecundario} onClick={()=>confirmar("")}>Cancelar</button>
          </fieldset>)}
      </li>)}</ul>
    </div>}
  </section>;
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
    <p className={classes.textoPequenoSuave}>Depois de conferir, retome em Menu → Primeiros passos.</p>
  </div>;
}
