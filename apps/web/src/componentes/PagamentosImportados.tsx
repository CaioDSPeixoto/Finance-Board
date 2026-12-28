import { useState } from "react";
import { pode, useContas, useFatura, usePagarFatura, useTentativaDeCriacao, type DetalheDaFatura } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { deslocarMes } from "../utilidades/datas";
import { formatarCentavos as moeda } from "../utilidades/dinheiro";
import { ehPagamento } from "../utilidades/conciliarFatura";
import type { Movimento } from "../utilidades/importarExtrato";

type Linha = Movimento & {chave:string};
type Props = {
  linhas:Linha[]; negativo:boolean; id:string; mes:string; hoje:string; detalhe:DetalheDaFatura;
  ocupado:boolean; bloquear:(v:boolean)=>void; iniciar:()=>void; saldoOfx:number|null; selecionadas:number;
};

export function PagamentosImportados(props:Props) {
  const {familia} = useFamiliaAtual();
  const [aberto,abrir] = useState(false);
  const pagamentos = props.linhas.filter(m=>ehPagamento(m) && (m.valor<0)!==props.negativo);
  if (!pagamentos.length || !pode(familia,"faturas")) return null;
  return <details onToggle={e=>abrir(e.currentTarget.open)} className="border-t border-borda pt-3">
    <summary className="cursor-pointer font-semibold">Conciliar pagamentos ({pagamentos.length})</summary>
    <p className={classes.ajudaDoCampo}>Importe todas as compras antes de registrar pagamentos. Só confirme se a saída ainda não foi registrada na conta.</p>
    {aberto && <Conferencia {...props} linhas={pagamentos} familiaId={familia.id}/>}
  </details>;
}

function Conferencia(props:Props & {familiaId:string}) {
  const {familiaId,mes,id,linhas,detalhe,ocupado,hoje,saldoOfx,selecionadas} = props;
  const anterior = deslocarMes({mes,deslocamento:-1});
  const passada = useFatura({familiaId,cartaoId:id,mes:anterior});
  const contas = useContas({familiaId});
  const pagar = usePagarFatura({familiaId});
  const tentativa = useTentativaDeCriacao();
  const [escolha,alterar] = useState({linha:"",mes:"",conta:""});
  const [aviso,informar] = useState("");
  if (passada.error || contas.error) return <button onClick={()=>{void passada.refetch();void contas.refetch()}}>Tentar consultar novamente</button>;
  if (!passada.data || !contas.data) return <p>Conferindo pagamentos…</p>;
  const periodos = [detalhe,passada.data];
  return <fieldset disabled={ocupado || passada.isFetching} className="grid min-w-0 gap-4 mt-3">
    {linhas.map(m=>{
      const valor = Math.abs(m.valor);
      const existente = periodos.find(d=>d.pagamentos.some(p=>!p.estornado && p.data===m.data && p.valorCentavos===valor));
      const destino = escolha.linha===m.chave ? periodos.find(d=>d.fatura.mes===escolha.mes)?.fatura : undefined;
      const corresponde = saldoOfx!==null && saldoOfx<=0 && detalhe.fatura.abertoCentavos-valor===-saldoOfx;
      const conta = contas.data?.find(c=>c.id===escolha.conta && c.tipo!=="reserva");
      return <div key={m.chave} className="grid gap-2 text-sm border-t border-borda pt-3">
        <b>{m.data.split("-").reverse().join("/")} · {moeda(valor)}</b>
        {existente ? <p>Pagamento já encontrado em {existente.fatura.mes}.</p> :
          m.data>hoje ? <p>Data futura.</p> : selecionadas ? <p>Conclua a seleção de compras primeiro.</p> : <>
          {corresponde && <p>Este valor explica a diferença para o saldo do OFX. Confirme a fatura no banco.</p>}
          <label>Aplicar em<select className={classes.selecao+" w-full"} value={destino?.mes??""}
            onChange={e=>alterar({linha:m.chave,mes:e.target.value,conta:""})}>
            <option value="">Não registrar</option>
            {periodos.map(({fatura:f})=><option key={f.mes} value={f.mes} disabled={valor>f.abertoCentavos}>
              {f.mes===mes?"Atual":"Anterior"} · {f.mes} · {moeda(f.abertoCentavos)}
            </option>)}
          </select></label>
          {destino && destino.abertoCentavos>=valor && <>
            <label>Conta debitada<select className={classes.selecao+" w-full"} value={escolha.conta}
              onChange={e=>alterar({...escolha,conta:e.target.value})}>
              <option value="">Escolha a conta</option>
              {contas.data?.filter(c=>c.tipo!=="reserva").map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}
            </select></label>
            <p>Restará nesta fatura · {moeda(destino.abertoCentavos-valor)}</p>
            <button className={classes.botaoPrimario} disabled={!conta || pagar.isPending} onClick={async()=>{
              if (!conta || ocupado) return;
              const dados = {valorCentavos:valor,data:m.data,contaId:conta.id,abertoEsperadoCentavos:destino.abertoCentavos,
                modo:valor===destino.abertoCentavos?"total" as const:"antecipacao" as const};
              props.iniciar();
              props.bloquear(true);
              informar("");
              try {
                await pagar.mutateAsync({cartaoId:id,mes:destino.mes,dados,chaveDeIdempotencia:tentativa.chave({id,mes:destino.mes,dados})});
                tentativa.concluir();
                alterar({linha:"",mes:"",conta:""});
                informar("Pagamento registrado em "+destino.mes+".");
              } catch(e) { informar((e as Error).message); }
              finally { props.bloquear(false); }
            }}>{valor===destino.abertoCentavos?"Quitar":"Antecipar"} {moeda(valor)}</button>
          </>}
        </>}
      </div>;
    })}
    {aviso && <p role="status">{aviso}</p>}
  </fieldset>;
}
