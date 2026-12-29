import { Link } from "react-router";
import { useContas, useFixos, useMetas, useCartoes, usePainel } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { formatarCentavos } from "../utilidades/dinheiro";
import { ValorProtegido } from "./ValorProtegido";

export function ResumoInicial(){
  const {familia}=useFamiliaAtual();
  const args={familiaId:familia.id};
  const contas=useContas(args);
  const cartoes=useCartoes(args);
  const fixos=useFixos(args);
  const metas=useMetas(args);
  const plano=usePainel(familia.id,"plano",true);
  const consultas=[contas,cartoes,fixos,metas,plano];
  if(consultas.some(q=>q.error))return <button className={classes.botaoSecundario}
    onClick={()=>consultas.forEach(q=>{if(q.error)void q.refetch()})}>Não foi possível montar o resumo. Tentar de novo</button>;
  if(!contas.data || !cartoes.data || !fixos.data || !metas.data || !plano.data)
    return <p role="status">Conferindo seus cadastros…</p>;
  const ativos=fixos.data.filter(f=>f.situacao==="ativo");
  const mensal=(tipo:string)=>ativos.reduce((s,f)=>s+(f.tipo===tipo?f.valorCentavos:0),0);
  const assinaturas=plano.data.assinaturas.reduce((s,a)=>s+(a.pausada?0:a.valorCentavos),0);
  const semData=cartoes.data.reduce((s,c)=>s+c.limiteJaUsadoCentavos,0);
  const saldo=(reservas:boolean)=>contas.data!.reduce((s,c)=>s+((c.tipo==="reserva")===reservas?c.saldoCentavos:0),0);
  const linhas:[string,number,string][]=[
    ["Saldo em contas",saldo(false),"/contas"],
    ["Renda mensal",mensal("entrada"),"/fixos"],
    ["Despesas fixas mensais",mensal("despesa")+assinaturas,"/fixos"],
    ["Crédito utilizado",cartoes.data.reduce((s,c)=>s+c.usadoCentavos,0),"/cartoes"],
    ["Guardado em metas",saldo(true),"/metas"]
  ];
  return <>
    <div className={classes.cartao}>
      {linhas.map(([nome,valor,rota])=><Link key={nome} state={{resumoInicial:true}} to={rota}
        className="flex flex-wrap items-center justify-between gap-2 border-b border-borda py-2 text-sm">
        <span>{nome}<b className="block"><ValorProtegido>{formatarCentavos(valor)}</ValorProtegido></b></span>
        <span className={classes.linkDeAcao}>Revisar →</span>
      </Link>)}
      {semData>0 && <p className={classes.alertaDeAtencao}>Do crédito utilizado, <ValorProtegido>{formatarCentavos(semData)}</ValorProtegido> ainda estão sem vencimento. Abra o cartão para informar as faturas.</p>}
      {metas.data.filter(m=>m.situacao!=="encerrada").map(m=><p key={m.id} className="mt-2 break-words text-sm"><ValorProtegido>{m.nome} · {formatarCentavos(m.guardadoCentavos)} de {formatarCentavos(m.valorAlvoCentavos)}</ValorProtegido></p>)}
    </div>
    <Link to="/" className={classes.botaoPrimario}>Ir para o meu Início</Link>
  </>;
}
