import { Radar } from "../componentes/Radar";
import { Dividas } from "../componentes/Dividas";
import { Relatorios } from "../componentes/Relatorios";
import { LeituraDaCaju } from "../componentes/LeituraDaCaju";
import { Orcamentos } from "../componentes/Orcamentos";
import { Simulador } from "../componentes/Simulador";
import { Link, useSearchParams } from "react-router";
import { useAnalise, useCartoes, useCategorias, useContas, usePainel } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { obterHojeNoFuso } from "../utilidades/datas";
import { classes } from "../tema/classes";
import { Diagnostico } from "../componentes/PainelFinanceiro";
import { CarregamentoCaju } from "../componentes/CarregamentoCaju";

const abas = ["Diagnóstico","Simulador","Orçamentos","Relatórios","Radar da Caju","Dívidas"];
export function Financas() {
  const { familia } = useFamiliaAtual();
  return <Painel key={familia.id} />;
}

function Painel() {
  const { familia } = useFamiliaAtual();
  const [params] = useSearchParams();
  const aba = abas.find(a=>a===params.get("aba")) ?? abas[0];
  const hoje = obterHojeNoFuso({ fuso: familia.fuso });
  const familiaId = familia.id;
  return <main className={classes.pagina}>
    <h1 className={classes.tituloDaPagina}>Saúde financeira</h1>
    <nav aria-label="Finanças" className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
      {abas.map(a=><Link key={a} aria-current={aba===a?"page":undefined} className={aba===a?classes.botaoPrimario:classes.botaoSecundario} to={"?aba="+encodeURIComponent(a)}>{a}</Link>)}
    </nav>
    {aba==="Dívidas" ? <Dividas/> : aba==="Simulador" ? <Compra familiaId={familiaId} hoje={hoje}/> :
      <PorCategoria familiaId={familiaId} hoje={hoje} aba={aba!}/>}
  </main>;
}

type Contexto = { familiaId: string; hoje: string };
function Compra({familiaId,hoje}: Contexto) {
  const plano = usePainel(familiaId,"plano",true);
  const cartoes = useCartoes({familiaId});
  const erro = [cartoes,plano].find(q=>q.error);
  if (erro) return <Falha tentar={()=>void erro.refetch()} />;
  if (!plano.data || !cartoes.data) return <CarregamentoCaju modo="plano" />;
  return <Simulador plano={plano.data} cartoes={cartoes.data} hoje={hoje} />;
}

function Falha({tentar}:{tentar:()=>void}) {
  return <button className={classes.botaoSecundario} onClick={tentar}>Falha ao carregar. Tentar novamente</button>;
}

function PorCategoria({familiaId,hoje,aba}: Contexto & {aba:string}) {
  const categorias = useCategorias({familiaId});
  if (categorias.error) return <Falha tentar={()=>void categorias.refetch()} />;
  if (!categorias.data) return <CarregamentoCaju modo="plano" />;
  const nomes = new Map(categorias.data.map(c=>[c.id,c.nome]));
  if (aba==="Relatórios") return <Relatorios atual={hoje.slice(0,7)} nomes={nomes} />;
  if (aba==="Orçamentos") return <Orcamentos hoje={hoje} categorias={categorias.data} />;
  if (aba==="Radar da Caju") return <Inteligencia familiaId={familiaId} hoje={hoje} nomes={nomes}/>;
  return <VisaoGeral familiaId={familiaId} hoje={hoje} nomes={nomes} />;
}

function VisaoGeral({familiaId,hoje,nomes}: Contexto & {nomes:Map<string,string>}) {
  const contas = useContas({familiaId});
  const cartoes = useCartoes({familiaId});
  const plano = usePainel(familiaId,"plano",true);
  const dados = useAnalise(familiaId,hoje.slice(0,7));
  const erro = [contas,cartoes,plano,dados].find(q=>q.error);
  if (erro) return <Falha tentar={()=>void erro.refetch()} />;
  if (!dados.data || !plano.data || !contas.data || !cartoes.data) return <CarregamentoCaju modo="plano" />;
  return <>
    <LeituraDaCaju dados={dados.data} plano={plano.data} hoje={hoje} nomes={nomes} />
    <Diagnostico dados={dados.data} plano={plano.data} nomes={nomes} contas={contas.data}
      divida={cartoes.data.reduce((s,c)=>s+c.usadoCentavos,0)} />
  </>;
}

function Inteligencia({familiaId,hoje,nomes}: Contexto & {nomes:Map<string,string>}) {
  const plano = usePainel(familiaId,"plano",true);
  const dados = useAnalise(familiaId,hoje.slice(0,7));
  const erro = plano.error ? plano : dados.error ? dados : null;
  if (erro) return <Falha tentar={()=>void erro.refetch()} />;
  if (!dados.data || !plano.data) return <CarregamentoCaju modo="plano" />;
  return <Radar dados={dados.data} plano={plano.data} familiaId={familiaId} nomes={nomes}/>;
}
