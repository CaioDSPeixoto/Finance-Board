import { Fala } from "../componentes/Radical";
import { useUsuarioAtual } from "../api/usuario";
import { ExpressaoDaCaju } from "../componentes/ExpressaoDaCaju";
import { useState, type FormEvent } from "react";
import { useCriarFamilia, type Familia } from "../api/financeiro";
import { EstadoDeErro } from "../componentes/Visual";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

export function CriarFamilia({ aoCriar }: { aoCriar: (familia: Familia) => void }) {
  const textos = useTextos();
  const uid=useUsuarioAtual().data?.uid;
  const [apelido, chamar]=useState("");
  const [proximoMes, agendar]=useState(false);
  const criar = useCriarFamilia();
  const [nome, setNome] = useState(textos.criarFamilia.nomeSugerido);

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    criar.mutate({ proximoMes, nome: nome.trim(), fuso: Intl.DateTimeFormat().resolvedOptions().timeZone }, { onSuccess: familia=>{
      if(uid && apelido.trim()) try {sessionStorage.setItem("boas-vindas:"+uid+":"+familia.id,apelido.trim())} catch { /* opcional */ }
      aoCriar(familia);
    }});
  }

  return (
    <main className={classes.paginaCentralizada}>
      <div className="flex flex-col gap-4">
        <ExpressaoDaCaju pequena tipo="livro"/>
        <h1 className={classes.tituloDaPagina}><Fala tom="guia" normal="Olá! "/>Eu sou a Caju.</h1>
        <p className={`mt-2 ${classes.textoSuave}`}>Vamos organizar seu dinheiro? Crie um espaço só seu ou compartilhado. Você pode pular as próximas etapas.</p>
      </div>
      <form onSubmit={aoEnviar} className={`${classes.cartao} flex flex-col gap-4 p-5`}>
        <label className={classes.rotuloDeCampo}>
          Como posso chamar você? (opcional)
          <input value={apelido} onChange={e=>chamar(e.target.value)} maxLength={32} autoComplete="nickname" className={classes.campo}/>
        </label>
        <label className={classes.rotuloDeCampo}>
          Nome do espaço financeiro
          <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} required className={classes.campo} />
        </label>
        <label className={classes.rotuloDeCampo}>Quando começar o acompanhamento?
          <select className={classes.selecao} value={proximoMes?"depois":"agora"} onChange={e=>agendar(e.target.value==="depois")}>
            <option value="agora">Neste mês</option><option value="depois">No próximo mês</option>
          </select>
        </label>
        {proximoMes && <p>As contas mensais começam no próximo mês. Informe seu saldo atual normalmente.</p>}
        {criar.error && <EstadoDeErro mensagem={criar.error.message} />}
        <button type="submit" disabled={criar.isPending || !nome.trim()} className={classes.botaoPrimario}>
          {criar.isPending ? textos.criarFamilia.criando : textos.criarFamilia.criar}
        </button>
      </form>
    </main>
  );
}
