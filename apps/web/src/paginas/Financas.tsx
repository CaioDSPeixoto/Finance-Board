import { ferramentas } from "../textos/ferramentas";
import { Simulador } from "../componentes/Simulador";
import { useSearchParams } from "react-router";
import { useAnalise, useCartoes, useCategorias, useContas, usePainel } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { obterHojeNoFuso } from "../utilidades/datas";
import { classes } from "../tema/classes";
import { Diagnostico } from "../componentes/PainelFinanceiro";
import { CarregamentoCaju } from "../componentes/CarregamentoCaju";

export function Financas() {
  const { familia } = useFamiliaAtual();
  return <Painel key={familia.id} />;
}

function Painel() {
  const { familia } = useFamiliaAtual();

  const [params, mudar] = useSearchParams();
  const ferramenta = ferramentas.find(f=>f.titulo===params.get("aba")) ?? ferramentas[0]!;
  const aba = ferramenta.titulo;
  const hoje = obterHojeNoFuso({ fuso: familia.fuso });
  const familiaId = familia.id;
  return <main className={classes.pagina}>
    <h1 className={classes.tituloDaPagina}>Saúde financeira</h1>
    <label className={classes.rotuloDeCampo}>O que você quer consultar?
      <select className={classes.campo} value={aba} onChange={e=>mudar({aba:e.target.value})}>
        {ferramentas.map(f=><option key={f.titulo}>{f.titulo}</option>)}
      </select>
      <span className={classes.textoSuave}>{ferramenta.descricao}</span>
    </label>
    {aba==="Simulador" ? <Compra familiaId={familiaId} hoje={hoje}/> :
      <PorCategoria familiaId={familiaId} hoje={hoje}/>}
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

function PorCategoria({familiaId,hoje}: Contexto) {
  const categorias = useCategorias({familiaId});
  if (categorias.error) return <Falha tentar={()=>void categorias.refetch()} />;
  if (!categorias.data) return <CarregamentoCaju modo="plano" />;
  const nomes = new Map(categorias.data.map(c=>[c.id,c.nome]));
  return <VisaoGeral familiaId={familiaId} hoje={hoje} nomes={nomes} />;
}

function VisaoGeral({familiaId,hoje,nomes}: Contexto & {nomes:Map<string,string>}) {
  const contas = useContas({familiaId});
  const cartoes = useCartoes({familiaId,incluirArquivados:true});
  const plano = usePainel(familiaId,"plano",true);
  const dados = useAnalise(familiaId,hoje.slice(0,7));
  const erro = [contas,cartoes,plano,dados].find(q=>q.error);
  if (erro) return <Falha tentar={()=>void erro.refetch()} />;
  if (!dados.data || !plano.data || !contas.data || !cartoes.data) return <CarregamentoCaju modo="plano" />;
  return <>
    <Diagnostico dados={dados.data} plano={plano.data} nomes={nomes} contas={contas.data}
      divida={cartoes.data.reduce((s,c)=>s+c.usadoCentavos,0)} />
  </>;
}
