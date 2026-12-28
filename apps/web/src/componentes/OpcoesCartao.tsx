import { useState } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { chamarApi } from "../api/cliente";
import { pode, type Cartao } from "../api/financeiro";
import type { components } from "../api/tipos-gerados";
import { useValoresOcultos } from "../api/usuario";
import { useFamiliaAtual } from "../contexto/familia";
import { formatarCentavos as moeda } from "../utilidades/dinheiro";
import { classes } from "../tema/classes";

const contar=(n:number,um:string,varios=um+"s")=>n+" "+(n===1?um:varios);
type Impacto=components["schemas"]["ImpactoCartao"];
export function OpcoesCartao({cartao,cadastro=false}:{cartao:Cartao;cadastro?:boolean}) {
  const {familia,mostrarAviso}=useFamiliaAtual();
  const oculto=useValoresOcultos();
  const cache=useQueryClient();
  const navegar=useNavigate();
  const [impacto,prever]=useState<Impacto|null>(null);
  const [arquivo,confirmar]=useState(false);
  const [ocupado,bloquear]=useState(false);
  const [erro,avisar]=useState("");
  const dono=familia.papel==="dono";
  if(!pode(familia,"editarCartoes") && !dono) return null;
  const rotulo=cartao.arquivado?"Reativar cartão":"Arquivar cartão";
  function cancelar(){prever(null);confirmar(false);avisar("")}
  async function executar(acao:"arquivar"|"reativar"|"prever"|"excluir"|"apagarTudo",senha?:string){
    if(ocupado) return;
    bloquear(true);
    avisar("");
    try {
      const previa=await chamarApi<Impacto|null>({metodo:"POST",
        caminho:"/api/familias/"+familia.id+"/cartoes/"+cartao.id+"/gestao",
        corpo:{acao,senha,versao:impacto?.versao}});
      if(acao==="prever"){prever(previa);return}
      cancelar();
      if(!cadastro) navegar("/cartoes",{replace:true});
      if(acao==="excluir" || acao==="apagarTudo") mostrarAviso({texto:"Cartão excluído."});
      await cache.invalidateQueries({queryKey:["familia",familia.id]});
    }catch(e){prever(null);avisar((e as Error).message)}
    finally{bloquear(false)}
  }
  return <details className={cadastro?"w-full text-sm":classes.cartao+" text-sm"} onToggle={e=>{if(!e.currentTarget.open && !ocupado) cancelar();else if(cadastro && e.currentTarget.open && !ocupado) void executar("prever")}}>
    <summary className="cursor-pointer font-semibold">{cadastro?"Excluir cartão":"Gerenciar cartão"}</summary>
    <fieldset disabled={ocupado} className="mt-3 grid min-w-0 gap-3">
      {!arquivo && !impacto && !cadastro && <>
        <button className={classes.botaoSecundario} onClick={()=>confirmar(true)}>{rotulo}</button>
        {dono && <button className={classes.botaoPerigoSuave} disabled={oculto} onClick={()=>void executar("prever")}>Revisar exclusão</button>}
        {dono && oculto && <p>Mostre os valores para conferir os impactos da exclusão.</p>}
      </>}
      {arquivo && <>
        <p>{cartao.arquivado?"O limite volta ao total e novas compras serão permitidas. Retome assinaturas separadamente.":
          "O limite sai do total e novas compras ficam bloqueadas. As assinaturas pausam só no app. Faturas, parcelas, histórico e pagamentos continuam disponíveis."}</p>
        <button className={classes.botaoPrimario} onClick={()=>void executar(cartao.arquivado?"reativar":"arquivar")}>Confirmar · {rotulo}</button>
      </>}
      {impacto && !oculto && (impacto.simples?<>
        <p>Excluir {cartao.nome}? Não há movimentações vinculadas. Esta ação é definitiva.</p>
        <button className={classes.botaoPerigo} onClick={()=>void executar("excluir")}>Excluir cartão</button>
      </>:<form className="grid gap-3 break-words" onSubmit={e=>{
        e.preventDefault();
        const senha=String(new FormData(e.currentTarget).get("senha")??"");
        e.currentTarget.reset();
        void executar("apagarTudo",senha);
      }}>
        <h3 className="font-bold">Excluir {cartao.nome} e movimentações?</h3>
        <p className={classes.situacaoAtencao}>Para parar de usar sem perder o histórico, prefira arquivar. A exclusão é definitiva.</p>
        <p>{contar(impacto.faturas,"fatura")} · {contar(impacto.itens,"item","itens")} · {contar(impacto.pagamentos,"pagamento ou estorno","pagamentos e estornos")} · {contar(impacto.assinaturas,"assinatura")} · {contar(impacto.conferencias,"conferência")}</p>
        <p>Em aberto · {moeda(impacto.aberto)}<br/>Saldo anterior utilizado · {moeda(impacto.anterior)}</p>
        <p>Esses valores sairão do planejamento. Tetos do cartão serão removidos. O registro de auditoria permanece. A exclusão não quita dívidas nem cancela assinaturas no banco.</p>
        {impacto.contas.map((c,i)=><div key={i}><b>{c.nome} · +{moeda(c.devolver)}</b>
          <p>{moeda(c.saldo)} → {moeda(c.saldo+c.devolver)}</p></div>)}
        {impacto.reabrir.map((r,i)=><p key={i}>Reabrir {r.nome} · {moeda(r.valor)}</p>)}
        <label><input type="checkbox" required/> Entendo que os saldos e relatórios históricos podem mudar apenas no aplicativo.</label>
        <label>Senha da conta<input required type="password" autoComplete="current-password" name="senha" className={classes.campo}/></label>
        <button className={classes.botaoPerigo}>Excluir cartão e movimentações</button>
      </form>)}
      {(arquivo || impacto) && <button className={classes.botaoSecundario} onClick={cancelar}>Cancelar</button>}
      {ocupado && <p role="status">Processando…</p>}
      {erro && <p role="alert">{erro}</p>}
    </fieldset>
  </details>;
}
