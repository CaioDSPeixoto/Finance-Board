import { Link } from "react-router";
import { useState } from "react";
import { pode } from "../api/financeiro";
import { useUsuarioAtual } from "../api/usuario";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";
import { Icone } from "./Icone";

export function PrimeirosPassos({ inicio = false }: { inicio?: boolean }) {
  const { familia, abrirLancamento } = useFamiliaAtual();
  const uid = useUsuarioAtual().data?.uid;
  const chave = "caju-passos:" + uid + ":" + familia.id;
  const [dispensado, dispensar] = useState(false);
  if (inicio) {
    if (!uid || dispensado) return null;
    try { if (localStorage.getItem(chave)) return null; } catch { /* Armazenamento indisponível */ }
  }
  const lancar = pode(familia, "lancar");
  const passos = [
    { titulo: "Confira suas contas", para: "/contas", texto: pode(familia,"contas")
      ? "Use a conta padrão ou crie uma com o saldo de hoje."
      : "Veja o saldo disponível em cada conta." },
    { titulo: lancar ? "Registre uma entrada ou gasto" : "Confira os lançamentos",
      para: lancar ? null : "/lancamentos", texto: lancar
        ? "Lance só o que ainda não entrou no saldo inicial."
        : "Veja o que já foi pago e o que ainda está em aberto." },
    { titulo: "Planeje o mês", para: "/planejamento", texto: "Abra um mês para ver despesas e saldo previsto." },
  ];
  const lista = <ol className="divide-y divide-borda">
    {passos.map(({ titulo, para, texto }, i) => {
      const conteudo = <>
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-destaque text-sm font-bold text-texto-sobre-destaque">{i+1}</span>
        <span className="min-w-0 flex-1"><strong className="block text-sm">{titulo}</strong>
          <span className={"block "+classes.textoPequenoSuave}>{texto}</span></span>
        <Icone nome="seguir" tamanho={16} />
      </>;
      const estilo = "flex w-full items-center gap-3 rounded-lg py-3 text-left hover:bg-destaque-fundo";
      return <li key={titulo}>{para ? <Link className={estilo} to={para}>{conteudo}</Link>
        : <button className={estilo} type="button" onClick={abrirLancamento}>{conteudo}</button>}</li>;
    })}
  </ol>;
  if (!inicio) return <details className={classes.cartaoCompacto}>
    <summary className="cursor-pointer font-bold">Por onde começar?</summary>{lista}
  </details>;
  return <section className={classes.cartao}>
    <div className="flex items-center gap-2"><ExpressaoDaCaju pequena tipo="livro" /><h2 className="font-extrabold">Comece por aqui</h2></div>
    {lista}
    <button type="button" className={classes.linkDeAcao} onClick={()=>{
      dispensar(true);
      try { localStorage.setItem(chave,"1"); } catch { /* Apenas nesta sessão */ }
    }}>Ocultar e rever no Menu</button>
  </section>;
}
