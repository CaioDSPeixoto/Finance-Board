import { Fala } from "../componentes/Radical";
import { useState } from "react";
import { Link } from "react-router";
import { chamarApi, ErroDaApi } from "../api/cliente";
import type { components } from "../api/tipos-gerados";
import { pode } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";

type Estado = components["schemas"]["EstadoIA"];
const destinos = {
  orcamento: ["/planejamento","Revisar planejamento"],
  plano: ["/planejamento","Conferir planejamento"],
  radar: ["/financas","Ver diagnóstico"],
} as const;

export function AssistenteIA() {
  const { familia } = useFamiliaAtual();
  if (import.meta.env.VITE_CAJU_IA !== "sim" || !pode(familia,"ia")) return null;
  return <Conversa key={familia.id} familiaId={familia.id}/>;
}

function Conversa({familiaId}:{familiaId:string}) {
  const [estado, definir] = useState<Estado>();
  const [pergunta, escrever] = useState("");
  const [aceite, aceitar] = useState(false);
  const [ocupado, aguardar] = useState(false);
  const [erro, avisar] = useState("");
  const [confirmando, confirmar] = useState(false);

  async function executar(metodo:"GET"|"POST"|"DELETE") {
    if (ocupado || (metodo==="POST" && (!aceite || !estado?.ativo))) return;
    aguardar(true);
    avisar("");
    confirmar(false);
    aceitar(false);
    try {
      const retorno = await chamarApi<Estado>({
        caminho:"/api/familias/"+familiaId+"/ia", metodo,
        ...(metodo==="POST" ? { chaveDeIdempotencia:crypto.randomUUID(), corpo:{
          pergunta, consentimento:true, versao:"resumo-v1", provedor:estado!.provedor,
        }} : {}),
      });
      definir(retorno);
      if (metodo!=="GET") escrever("");
    } catch (e) {
      definir(undefined);
      avisar(e instanceof ErroDaApi && e.status===429 ? "Limite mensal atingido." :
        "A conversa está indisponível. Continue usando o radar local.");
    } finally {
      aguardar(false);
    }
  }
  return <section className={classes.cartao+" grid gap-3 text-sm"} aria-busy={ocupado}>
    <h2 className={classes.tituloDaSecao}>Conversa com a Caju</h2>
    {!estado && <button className={classes.botaoSecundario} disabled={ocupado}
      onClick={()=>void executar("GET")}>Abrir conversa</button>}
    {erro && <p role="alert">{erro}</p>}
    {estado && !estado.ativo && <p>IA desligada. As análises locais continuam disponíveis.</p>}
    {estado?.ativo && <>
      <p>{estado.provedor} · {estado.usadas} de {estado.limite} consultas em {estado.mes} (UTC)</p>
      <p className={classes.ajudaDoCampo}>{estado.tokens} tokens · US$ {(estado.custoMicrosUSD/1e6).toFixed(6)} de US$ {(estado.tetoMicrosUSD/1e6).toFixed(6)} · Reserva pendente de US$ {(estado.reservadoMicrosUSD/1e6).toFixed(6)}</p>
      <div role="log" className="grid gap-3 max-h-72 overflow-auto break-words">
        {[...estado.historico].reverse().map((item,i)=><article key={item.data+i} className="border-t border-borda pt-2">
          <strong>{item.pergunta}</strong>
          <p><Fala/>{item.texto}</p>
          {item.destino && <Link className={classes.linkDeAcao} to={destinos[item.destino][0]}>{destinos[item.destino][1]}</Link>}
        </article>)}
      </div>
      {!!estado.historico.length && (confirmando ? <div>
        <p>Excluir esta conversa? O consumo mensal será mantido.</p>
        <button className={classes.botaoSecundario} onClick={()=>confirmar(false)}>Cancelar</button>
        <button className={classes.botaoSecundario} onClick={()=>void executar("DELETE")}>Confirmar exclusão</button>
      </div> : <button disabled={ocupado} className={classes.linkDeAcao} onClick={()=>confirmar(true)}>Apagar histórico</button>)}
      {estado.usadas>=estado.limite ? <p>Limite mensal atingido. O radar local continua disponível.</p> :
        <form className="grid gap-3" onSubmit={e=>{e.preventDefault();void executar("POST")}}>
          <label>Sua pergunta<textarea className={classes.campo} required minLength={3} maxLength={400}
            disabled={ocupado} value={pergunta} onChange={e=>{escrever(e.target.value);aceitar(false)}}/></label>
          <p>Evite nomes, documentos e senhas. Guardamos até 10 perguntas e respostas cifradas por usuário e família. A Caju só sugere ações. Você decide e confirma no formulário correspondente.</p>
          <label className="flex items-start gap-2"><input type="checkbox" required disabled={ocupado}
            checked={aceite} onChange={e=>aceitar(e.target.checked)}/>
            Autorizo {estado.provedor} a receber esta pergunta e os totais mensais de entradas, despesas e fluxo realizado do mês atual e dos dois anteriores.</label>
          <button className={classes.botaoPrimario} disabled={ocupado || !aceite || pergunta.trim().length<3}>Enviar pergunta</button>
        </form>}
    </>}
  </section>;
}
