import { Fala } from "../componentes/Radical";
import { ResumoInicial } from "../componentes/ResumoInicial";
import { FaturaInicial } from "../componentes/FaturaInicial";
import type { Cartao } from "../api/financeiro";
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
import { FormularioDeMeta, Reserva } from "./Metas";
import { FormularioDeCartao } from "./Cartoes";

const etapas = [
  { id:"saldo", permissao:"contas", pergunta:"Onde está seu dinheiro hoje?", dica:"Informe o saldo atual de uma conta ou pule para usar a conta padrão.", acao:"Adicionar conta" },
  { id:"renda", permissao:"fixos", pergunta:"Você recebe todo mês?", dica:"Cadastre apenas rendas que se repetem. Para o 13º ou PPR, use Entrada ou gasto.", acao:"Cadastrar renda mensal" },
  { id:"despesa", permissao:"fixos", pergunta:"Quais contas se repetem?", dica:"Comece pelo próximo aluguel, internet ou outra conta mensal. Use valor estimado se ele variar.", acao:"Cadastrar gasto mensal" },
  { id:"cartao", permissao:"cartoes", pergunta:"Usa cartão de crédito?", dica:"Confira no banco o limite total e quanto ainda pode usar.", acao:"Adicionar cartão" },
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
  const { familia } = useFamiliaAtual();
  const chave = "caju-config:" + usuario + ":" + familia.id;
  const lista = etapas.filter(e => pode(familia,e.permissao));
  const [id, selecionar] = useState(()=>{
    const anterior=ler(chave);
    if (anterior==="fatura" || anterior==="parcelas") return lista.find(e=>e.id==="meta")?.id ?? "fim";
    return anterior ?? lista[0]?.id;
  });
  const indice = id === "fim" ? lista.length : Math.max(0,lista.findIndex(e=>e.id===id));
  const etapa = lista[indice];
  const [editando, editar] = useState(false);
  const [credito,detalhar]=useState<Cartao>();
  const [ultimo,salvou]=useState<number>();
  const [apelido]=useState(()=>{
    try{return sessionStorage.getItem("boas-vindas:"+usuario+":"+familia.id)}catch{return null}
  });
  const ocupado = useIsMutating() > 0;
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(()=>{ titulo.current?.focus({preventScroll:true}); window.scrollTo(0,0); },[id,editando]);
  function ir(n: number) {
    const destino = lista[n]?.id ?? "fim";
    guardar(chave,destino);
    if (destino==="fim") guardar("caju-passos:"+usuario+":"+familia.id,"1");
    detalhar(undefined);
    salvou(undefined);
    selecionar(destino);
    editar(false);
  }
  const props = {
    aoTerminar: ()=>editar(false),
    aoSalvarComSucesso: ()=>{
      ir(indice+1);
      salvou(indice);
    },
  };
  return <main className={classes.pagina}>
    <header className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2 font-bold"><ExpressaoDaCaju pequena tipo={credito?"recibo":etapa?"livro":"festa"}/><span><Fala tom="guia"/>Primeiros passos</span></span>
      {!ocupado && etapa && <Link to="/" className={classes.linkDeAcao}>Ir ao Início</Link>}
    </header>
    {ultimo!==undefined && !editando && <div className={classes.cartaoCompacto+" flex flex-wrap justify-between gap-2"}>
      <span role="status">✓ {["Conta salva","Renda salva","Despesa salva","Cartão salvo","Meta salva"][etapas.indexOf(lista[ultimo]!)]}</span>
      <button className={classes.linkDeAcao} onClick={()=>{ir(ultimo);editar(true)}}>{({saldo:"Adicionar outra conta",renda:"Adicionar outra renda",despesa:"Adicionar outra despesa",cartao:"Adicionar outro cartão",meta:"Adicionar outra meta"})[lista[ultimo]!.id]}</button>
    </div>}
    {credito ? <FaturaInicial inicial={credito} continuar={props.aoSalvarComSucesso}/> : etapa ? <>
      <div>
        <p className={classes.textoSuave}>Passo {indice+1} de {lista.length} · {["Contas","Renda","Despesas","Cartões","Objetivos"][etapas.indexOf(etapa)]}</p>
        <progress aria-label="Etapas percorridas" className="h-2 w-full accent-destaque" value={indice+1} max={lista.length}/>
      </div>
      <div className="grid gap-2">
        <h1 ref={titulo} tabIndex={-1} className={classes.tituloDaPagina}>{indice===0 && apelido ? apelido+", onde está seu dinheiro hoje?" : etapa.pergunta}</h1>
        {!editando && <p className={classes.textoSuave}>{etapa.dica}</p>}
      </div>
      {editando ? <div key={"formulario-"+etapa.id}>
        {etapa.id==="saldo" && <FormularioDeConta {...props}/>}
        {(etapa.id==="renda" || etapa.id==="despesa") && <FormularioDeFixo tipoInicial={etapa.id==="renda"?"entrada":"despesa"} {...props}/>}
        {etapa.id==="cartao" && <FormularioDeCartao {...props} aoCartao={c=>{
          if(c.limiteJaUsadoCentavos>0 && pode(familia,"comprar") && pode(familia,"editarCartoes")){
            guardar(chave,lista[indice+1]?.id ?? "fim"); editar(false); salvou(undefined); detalhar(c);
          } else props.aoSalvarComSucesso();
        }}/>}
        {etapa.id==="meta" && <FormularioDeMeta {...props}/>}
      </div> : <>
        <button className={classes.botaoPrimario} onClick={()=>editar(true)}>{etapa.acao}</button>
        <div className="flex flex-wrap justify-between gap-2">
          {indice>0 && <button className={classes.linkDeAcao} onClick={()=>ir(indice-1)}>Voltar</button>}
          <button className={classes.botaoSecundario} onClick={()=>ir(indice+1)}>{indice===lista.length-1?"Ver resumo":"Avançar sem adicionar"}</button>
        </div>
      </>}
      {!editando && <Registros key={etapa.id} etapa={etapa.id} familiaId={familia.id}/>}
      {!editando && <p className={classes.textoPequenoSuave}>Para continuar depois, abra Menu → Primeiros passos neste navegador.</p>}
    </> : <>
      <h1 ref={titulo} tabIndex={-1} className={classes.tituloDaPagina}>Confira seu resumo</h1>
      <ResumoInicial/>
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
  const credito=etapa==="cartao";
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
    id:c.id,nome:c.nome,rotulo:"Limite",valor:c.limiteCentavos
  })):etapa==="saldo"?contas.data?.filter(c=>c.tipo!=="reserva" && (!c.padrao || c.saldoCentavos!==0))
    .map(c=>({id:c.id,nome:c.nome,rotulo:"Saldo",valor:c.saldoCentavos})):
    etapa==="meta"?metas.data?.filter(m=>m.situacao!=="encerrada").map(m=>({id:m.id,nome:m.nome,rotulo:"Alvo",valor:m.valorAlvoCentavos})):
    fixos.data?.filter(f=>f.situacao==="ativo" && f.tipo===(etapa==="renda"?"entrada":"despesa"))
      .map(f=>({id:f.id,nome:f.titulo,rotulo:"Dia "+f.diaDoVencimento,valor:f.valorCentavos}));
  return <section aria-live="polite" aria-busy={consulta.isFetching}>
    {etapa==="meta" && metas.data && <Reserva metas={metas.data}/>}
    {!!linhas?.length && <div className={classes.cartao}>
      <h2 className="font-semibold">Já cadastrado · {linhas.length}</h2>
      {(etapa==="renda" || etapa==="despesa") && <p>Total mensal · <ValorProtegido>{formatarCentavos(linhas.reduce((s,l)=>s+l.valor,0))}</ValorProtegido></p>}
      <ul>{linhas.map(l=><li key={l.id} className="flex flex-wrap justify-between gap-2 border-t border-borda py-2 text-sm">
        <span className="break-all"><ValorProtegido>{l.nome}</ValorProtegido></span>
        <span>{l.rotulo} · <ValorProtegido>{formatarCentavos(l.valor)}</ValorProtegido></span>
        {!ocultos && credito && etapa==="cartao" && dono && cartoes.data?.find(c=>c.id===l.id) &&
          <OpcoesCartao cadastro cartao={cartoes.data.find(c=>c.id===l.id)!}/>}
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
