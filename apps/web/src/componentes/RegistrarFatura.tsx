import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { pode, useRegistrarCompra, useTentativaDeCriacao, type Cartao, type DetalheDaFatura } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { formatarNomeDoMes, obterHojeNoFuso } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";
import { ValorProtegido } from "./ValorProtegido";

type Props = { noRoteiro?: boolean; aoSalvar?:()=>void; aoAbrir: (aberto: boolean) => void; cartao: Cartao; fatura: DetalheDaFatura["fatura"] };

export function RegistrarFatura({ cartao, fatura, aoAbrir, noRoteiro, aoSalvar }: Props) {
  const { familia, mostrarAviso } = useFamiliaAtual();
  const navegar = useNavigate();
  const compra = useRegistrarCompra({ familiaId: familia.id });
  const tentativa = useTentativaDeCriacao();
  const [base, iniciar] = useState<number | null>(null);
  const [valor, alterar] = useState(0);
  const [origem, escolher] = useState(noRoteiro?"anterior":"");
  const mes = fatura.vencimento.slice(0,7);
  const destino = "/lancamentos?mes=" + mes + "&tipo=fatura";
  const aberto = fatura.abertoCentavos;
  const diferenca = valor - (base ?? aberto);
  const anterior = cartao.limiteJaUsadoCentavos;
  const incluido = origem === "anterior";
  const mudou = base !== null && aberto !== base;
  const bloqueado = mudou || diferenca <= 0 || (anterior > 0 && !origem) ||
    (incluido && (diferenca > anterior || !pode(familia,"editarCartoes")));
  const podeRegistrar = pode(familia,"comprar") && (aberto > 0 ||
    (aberto === 0 && !fatura.pagoCentavos && !fatura.roladoCentavos));

  if (base === null) return <>
    {podeRegistrar && <button type="button" className={classes.botaoSecundario}
      onClick={()=>{iniciar(aberto); aoAbrir(true);}}>{aberto > 0 ? "Completar fatura" : "Registrar fatura"}</button>}
    {fatura.totalCentavos > 0 && <Link className={classes.linkDeAcao} to={destino}>Ver em Lançamentos</Link>}
  </>;

  return <form className="rounded-2xl bg-superficie p-3" onSubmit={e=>{
    e.preventDefault();
    if (bloqueado || compra.isPending || !podeRegistrar) return;
    const dados = {
      titulo: "Saldo da fatura", data: obterHojeNoFuso({ fuso: familia.fuso }),
      valorCentavos: diferenca, parcelas: 1, saldoFaturaEsperadoCentavos: base,
      ...(incluido ? { saldoAnteriorMes: fatura.mes } : { primeiroFechamento: fatura.mes }),
    };
    compra.mutate({ cartaoId: cartao.id, dados, chaveDeIdempotencia: tentativa.chave({cartaoId:cartao.id, dados}) },
      { onSuccess() {
        tentativa.concluir();
        if(noRoteiro){aoSalvar?.();aoAbrir(false); iniciar(null); alterar(0); return}
        mostrarAviso({ texto: "Fatura registrada em Lançamentos.", reacao: "recibo" });
        void navegar(destino);
      } });
  }}>
    <fieldset className="grid min-w-0 gap-3 text-sm" disabled={compra.isPending}>
      <label className={classes.rotuloDeCampo}>Total em aberto no banco
        <CampoDeValor rotulo="Total em aberto no banco" tamanho="normal" centavos={valor} aoMudar={alterar}/>
      </label>
      <p>Informe só o que falta pagar nesta fatura. Não repita as compras já incluídas nesse valor.</p>
      {base > 0 && <p>Já registrado em aberto <ValorProtegido>{formatarCentavos(base)}</ValorProtegido></p>}
      {anterior > 0 && <fieldset className="grid gap-2">
        <legend className="mb-1 font-bold">A diferença já faz parte do limite usado no cadastro?</legend>
        <label><input type="radio" name="origem" checked={incluido} onChange={()=>escolher("anterior")} /> Sim, usar o saldo anterior de <ValorProtegido>{formatarCentavos(anterior)}</ValorProtegido></label>
        <label><input type="radio" name="origem" checked={origem==="novo"} onChange={()=>escolher("novo")} /> Não, descontar do limite disponível</label>
        {incluido && !pode(familia,"editarCartoes") && <p role="alert">É preciso ter permissão para editar cartões.</p>}
        {incluido && diferenca > anterior && <p role="alert">A diferença supera o saldo anterior. Vincule primeiro a parte já incluída e depois complete a fatura.</p>}
      </fieldset>}
      {mudou ? <p role="alert">A fatura mudou. Cancele e confira o saldo atualizado.</p> :
        valor > 0 && diferenca <= 0 ? <p role="status">{diferenca === 0 ? "Esse saldo já está registrado." : "O valor é menor que o registrado. Confira as compras e os pagamentos."}</p> :
        diferenca > 0 && <p role="status">Adicionar <ValorProtegido>{formatarCentavos(diferenca)}</ValorProtegido> em {formatarNomeDoMes({mes})}.
          {incluido ? " O limite disponível fica igual." : (!anterior || origem === "novo") ? " O limite disponível diminui nesse valor." : ""}</p>}
      {compra.error && <p role="alert">{compra.error.message}</p>}
      <button type="submit" className={classes.botaoPrimario} disabled={bloqueado || !podeRegistrar}>
        {compra.isPending ? "Registrando…" : noRoteiro ? "Salvar fatura" : "Salvar e ver em Lançamentos"}
      </button>
      <button type="button" className={classes.botaoSecundario} onClick={()=>{aoAbrir(false); iniciar(null); alterar(0); escolher(noRoteiro?"anterior":""); compra.reset();}}>Cancelar</button>
    </fieldset>
  </form>;
}
