import type { Conta } from "../api/financeiro";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

export function SeletorDeConta({ contas, valor, aoMudar }: { contas: Conta[]; valor: string; aoMudar: (contaId: string) => void }) {
  const textos = useTextos();
  const contasEscolhiveis = contas.filter((conta) => !conta.padrao);
  if (contasEscolhiveis.length === 0) return null;
  return (
    <select aria-label={textos.folha.conta} value={valor} onChange={(evento) => aoMudar(evento.target.value)} className={`${classes.selecao} w-full`}>
      <option value="">{textos.contas.padrao}</option>
      {contasEscolhiveis.map((conta) => (
        <option key={conta.id} value={conta.id}>
          {conta.nome}
        </option>
      ))}
    </select>
  );
}
