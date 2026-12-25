import type { Conta } from "../api/financeiro";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";

export function SeletorDeConta({
  contas,
  valor,
  aoMudar,
  rotulo,
}: {
  contas: Conta[];
  valor: string;
  aoMudar: (contaId: string) => void;
  rotulo?: string;
}) {
  const textos = useTextos();
  const contasEscolhiveis = contas.filter((conta) => !conta.padrao && conta.tipo !== "reserva");
  const nomeDaPadrao = contas.find((conta) => conta.padrao)?.nome ?? textos.contas.padrao;
  if (contasEscolhiveis.length === 0) return null;
  return (
    <label className={classes.rotuloDeCampo}>
      {rotulo ?? textos.folha.conta}
      <select value={valor} onChange={(evento) => aoMudar(evento.target.value)} className={`${classes.selecao} w-full`}>
        <option value="">{nomeDaPadrao}</option>
        {contasEscolhiveis.map((conta) => (
          <option key={conta.id} value={conta.id}>
            {conta.nome}
          </option>
        ))}
      </select>
    </label>
  );
}
