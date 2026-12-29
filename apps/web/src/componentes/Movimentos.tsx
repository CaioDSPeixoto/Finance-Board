import { useValoresOcultos } from "../api/usuario";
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
    <summary className="cursor-pointer font-semibold">Extrato da conta</summary>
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
  const privado = useValoresOcultos();
  const [valor, mudar] = useState(0);
  const [informado, registrar] = useState(false);
  const [negativo, sinal] = useState(false);
  const [motivo, justificar] = useState("");
  const [destino, escolher] = useState("");
  const reserva = conta.tipo === "reserva";
  const [pendente, confirmar] = useState<Operacao>();
  const saldo = negativo ? -valor : valor;
  const [corrigir, setCorrigir] = useState(false);
  const divergente = informado && !privado && saldo !== conta.saldoCentavos;
  const fonte = conta.tipo === "carteira" ? "Quanto você tem hoje?" : "Quanto aparece no banco hoje?";
  return <div className="grid gap-3 pt-3">
    <p>Saldo atual · <ValorProtegido>{formatarCentavos(conta.saldoCentavos)}</ValorProtegido></p>
    {pode(familia,reserva ? "resgatar" : "ajustar") && <details onToggle={() => {confirmar(undefined);setCorrigir(false)}}>
      <summary className="cursor-pointer font-semibold">{reserva ? t.resgate : "O saldo está diferente?"}</summary>
      {privado ? <p>Mostre os valores para continuar.</p> : <div className="grid gap-2 pt-2" onChange={() => confirmar(undefined)}>
        {!reserva && <p className={classes.ajudaDoCampo}>Compare com o saldo de {conta.nome} sem incluir o limite de crédito. Digitar o valor não altera nada.</p>}
        <label>{reserva ? textos.operacoes.valor : fonte}<CampoDeValor rotulo={reserva ? textos.operacoes.valor : fonte} centavos={valor} aoEditar={registrar} aoMudar={v=>{mudar(v);setCorrigir(false);confirmar(undefined)}} tamanho="normal" /></label>
        {reserva ? <select className={classes.selecao} aria-label={textos.operacoes.destino} value={destino} onChange={e => escolher(e.target.value)}>
          <option value="">{textos.operacoes.destino}</option>
          {contas.filter(c => c.tipo !== "reserva").map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select> : <>
          <label><input type="checkbox" checked={negativo} onChange={e => {sinal(e.target.checked);setCorrigir(false)}} /> {t.negativo}</label>
          {informado && !privado && <p role="status" className="font-semibold">
            {saldo === conta.saldoCentavos ? "Os saldos coincidem. Nada a corrigir." :
              "O aplicativo mostra " + formatarCentavos(Math.abs(conta.saldoCentavos - saldo)) +
              (conta.saldoCentavos > saldo ? " a mais." : " a menos.")}
          </p>}
          {divergente && <>
            <p>Faltou registrar um gasto ou uma entrada? Confira o extrato e registre o lançamento para que apareça nos relatórios.</p>
            <button className={classes.botaoSecundario} onClick={() => {
              confirmar(undefined);
              setCorrigir(false);
              document.getElementById("mes-extrato")?.focus();
            }}>Ver extrato</button>
            <button className={classes.linkDeAcao} aria-expanded={corrigir}
              onClick={()=>{confirmar(undefined);setCorrigir(!corrigir)}}>
              {corrigir ? "Cancelar correção" : "Já conferi e quero corrigir só o saldo"}
            </button>
            {corrigir && <>
              <p className={classes.ajudaDoCampo}>A correção fica no histórico de hoje e altera o saldo disponível no aplicativo. Não conta como renda ou gasto e não movimenta dinheiro no banco.</p>
              <label>Motivo da correção
                <input className={classes.campo} placeholder="Ex. Saldo inicial incorreto" maxLength={200} value={motivo} onChange={e=>justificar(e.target.value)} />
              </label>
              {motivo.length>0 && motivo.trim().length<4 && <small>Escreva pelo menos 4 caracteres.</small>}
            </>}
          </>}
        </>}
        {(reserva || (divergente && corrigir)) && <button className={classes.botaoSecundario} disabled={!informado || privado || operar.isPending || (reserva ? !destino || valor <= 0 || valor > conta.saldoCentavos : motivo.trim().length < 4 || saldo === conta.saldoCentavos)}
          onClick={() => {confirmar(reserva ? {acao:"resgatar",origemId:conta.id,destinoId:destino,valorCentavos:valor} :
            {acao:"ajustar",contaId:conta.id,esperado:conta.saldoCentavos,saldoCentavos:saldo,motivo}); requestAnimationFrame(()=>document.getElementById("confirmar-movimento")?.scrollIntoView({block:"center"}))}}>{reserva ? textos.geral.salvar : "Revisar correção"}</button>}
      </div>}
    </details>}
    {pendente && <div className="grid gap-2">
      <p role="status">{pendente.acao==="ajustar" ? conta.nome+" · Novo saldo" : textos.permissoes[pendente.acao]} · <ValorProtegido>{formatarCentavos(pendente.acao === "estornarTransferencia" ? -(extrato.data?.find(m => m.id === pendente.id)?.valorCentavos ?? 0) : reserva ? valor : saldo)}</ValorProtegido></p>
      <button id="confirmar-movimento" className={classes.botaoPrimario} disabled={privado || operar.isPending || (pendente.acao==="ajustar" && pendente.esperado!==conta.saldoCentavos)} onClick={() => operar.mutate(pendente,{onSuccess:() => {
        confirmar(undefined); setCorrigir(false); mudar(0); registrar(false); sinal(false); justificar(""); mostrarAviso({texto:t.salvo});
      }})}>{pendente.acao==="ajustar" ? "Confirmar correção do saldo" : t.confirmar}</button>
      <button className={classes.botaoSecundario} onClick={() => confirmar(undefined)}>{t.cancelar}</button>
    </div>}
    {pendente?.acao==="ajustar" && pendente.esperado!==conta.saldoCentavos && <p role="alert">O saldo mudou. Revise o ajuste novamente.</p>}
    {operar.error && <p role="alert">{operar.error.message}</p>}
    <label className={classes.rotuloDeCampo}>{t.mes}<input className={classes.campo} id="mes-extrato" type="month" value={mes} onChange={e => { mudarMes(e.target.value); confirmar(undefined); }} /></label>
    {extrato.isLoading && textos.geral.carregando}
    {extrato.error && <p role="alert">{extrato.error.message}</p>}
    {extrato.data?.length === 0 && <p>{t.vazio}</p>}
    {extrato.data?.map(m => <div key={m.id} className="grid gap-1 border-b border-borda py-2">
      <p className="flex justify-between gap-2"><span>{m.data.split("-").reverse().join("/")} · {t.tipos[m.tipo] ?? m.tipo}</span>
        <ValorProtegido>{formatarCentavos(m.valorCentavos)}</ValorProtegido></p>
      {m.descricao}
      {m.reversivel && pode(familia,"estornarTransferencia") && <button className={classes.botaoSecundario} onClick={() => {confirmar({acao:"estornarTransferencia",id:m.id});requestAnimationFrame(()=>document.getElementById("confirmar-movimento")?.focus())}}>{t.estornar}</button>}
    </div>)}
  </div>;
}
