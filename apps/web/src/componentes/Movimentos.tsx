import { useState } from "react";
import { pode, useOperar, usePainel, type Conta, type Operacao } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { obterHojeNoFuso } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";
import { ValorProtegido } from "./ValorProtegido";

export function Movimentos({ contas }: { contas: Conta[] }) {
  const { familia } = useFamiliaAtual();
  const t = useTextos().gestao;
  const [id, selecionar] = useState("");
  const [aberto, abrir] = useState(false);
  const conta = contas.find(c => c.id === id) ?? contas[0];
  if (!conta) return null;
  return <details className={classes.cartao} onToggle={e => abrir(e.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold">{t.extrato}</summary>
    <label className={classes.rotuloDeCampo}>{t.conta}
      <select className={classes.selecao} value={conta.id} onChange={e => selecionar(e.target.value)}>
        {contas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
      </select>
    </label>
    {aberto && <Extrato key={familia.id + conta.id} conta={conta} contas={contas} />}
  </details>;
}

function Extrato({ conta, contas }: { conta: Conta; contas: Conta[] }) {
  const { familia, mostrarAviso } = useFamiliaAtual();
  const textos = useTextos();
  const t = textos.gestao;
  const [mes, mudarMes] = useState(obterHojeNoFuso({ fuso: familia.fuso }).slice(0,7));
  const extrato = usePainel(familia.id,"extrato",!!mes,conta.id,mes);
  const operar = useOperar(familia.id);
  const [valor, mudar] = useState(0);
  const [negativo, sinal] = useState(false);
  const [motivo, justificar] = useState("");
  const [destino, escolher] = useState("");
  const reserva = conta.tipo === "reserva";
  const [pendente, confirmar] = useState<Operacao>();
  const saldo = negativo ? -valor : valor;
  return <div className="grid gap-3 pt-3">
    <label className={classes.rotuloDeCampo}>{t.mes}<input className={classes.campo} type="month" value={mes} onChange={e => { mudarMes(e.target.value); confirmar(undefined); }} /></label>
    {extrato.isLoading && textos.geral.carregando}
    {extrato.error && <p role="alert">{extrato.error.message}</p>}
    {extrato.data?.length === 0 && <p>{t.vazio}</p>}
    {extrato.data?.map(m => <div key={m.id} className="grid gap-1 border-b border-borda py-2">
      <p className="flex justify-between gap-2"><span>{m.data.split("-").reverse().join("/")} · {t.tipos[m.tipo] ?? m.tipo}</span>
        <ValorProtegido>{formatarCentavos(m.valorCentavos)}</ValorProtegido></p>
      {m.descricao}
      {m.reversivel && pode(familia,"estornarTransferencia") && <button className={classes.botaoSecundario} onClick={() => confirmar({acao:"estornarTransferencia",id:m.id})}>{t.estornar}</button>}
    </div>)}
    {pode(familia,reserva ? "resgatar" : "ajustar") && <details onToggle={() => confirmar(undefined)}>
      <summary>{reserva ? t.resgate : t.ajuste} · <ValorProtegido>{formatarCentavos(conta.saldoCentavos)}</ValorProtegido></summary>
      <div className="grid gap-2 pt-2" onChange={() => confirmar(undefined)}>
        <label>{reserva ? textos.operacoes.valor : t.novo}<CampoDeValor centavos={valor} aoMudar={mudar} tamanho="normal" /></label>
        {reserva ? <select className={classes.selecao} aria-label={textos.operacoes.destino} value={destino} onChange={e => escolher(e.target.value)}>
          <option value="">{textos.operacoes.destino}</option>
          {contas.filter(c => c.tipo !== "reserva").map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select> : <>
          <label><input type="checkbox" checked={negativo} onChange={e => sinal(e.target.checked)} /> {t.negativo}</label>
          <label>{t.motivo}<input className={classes.campo} maxLength={200} value={motivo} onChange={e => justificar(e.target.value)} /></label>
        </>}
        <button className={classes.botaoSecundario} disabled={reserva ? !destino || valor <= 0 || valor > conta.saldoCentavos : motivo.trim().length < 4 || saldo === conta.saldoCentavos}
          onClick={() => confirmar(reserva ? {acao:"resgatar",origemId:conta.id,destinoId:destino,valorCentavos:valor} :
            {acao:"ajustar",contaId:conta.id,esperado:conta.saldoCentavos,saldoCentavos:saldo,motivo})}>{textos.geral.salvar}</button>
      </div>
    </details>}
    {pendente && <div className="grid gap-2">
      <p>{textos.permissoes[pendente.acao]} · <ValorProtegido>{formatarCentavos(pendente.acao === "estornarTransferencia" ? -(extrato.data?.find(m => m.id === pendente.id)?.valorCentavos ?? 0) : reserva ? valor : saldo)}</ValorProtegido></p>
      <button className={classes.botaoPrimario} disabled={operar.isPending} onClick={() => operar.mutate(pendente,{onSuccess:() => {
        confirmar(undefined); mudar(0); justificar(""); mostrarAviso({texto:t.salvo});
      }})}>{t.confirmar}</button>
      <button className={classes.botaoSecundario} onClick={() => confirmar(undefined)}>{t.cancelar}</button>
    </div>}
    {operar.error && <p role="alert">{operar.error.message}</p>}
  </div>;
}
