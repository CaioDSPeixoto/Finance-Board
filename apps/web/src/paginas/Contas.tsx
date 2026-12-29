import { useUsuarioAtual } from "../api/usuario";
import { Movimentos } from "../componentes/Movimentos";
import { pode, useTransferir } from "../api/financeiro";
import { useState, type FormEvent } from "react";
import { useContas, useCriarConta, useExcluirConta, useRenomearConta, type Conta } from "../api/financeiro";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { CampoDeValor } from "../componentes/CampoDeValor";
import { Icone } from "../componentes/Icone";
import { ValorProtegido } from "../componentes/ValorProtegido";
import { EsqueletoDeLista, EstadoDeErro, IconeEmCirculo, Secao } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarCentavos } from "../utilidades/dinheiro";

type TipoDeConta = Conta["tipo"];

export function Contas() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const contas = useContas({ familiaId: familia.id });
  const [formularioAberto, setFormularioAberto] = useState(false);
  const podeEscrever = pode(familia, "contas");
  const saldoTotal = (contas.data ?? []).reduce((total, conta) => total + conta.saldoCentavos, 0);
  return (
    <main className={classes.pagina}>
      <CabecalhoDeSubpagina
        titulo={textos.contas.titulo}
        acao={
          podeEscrever &&
          !formularioAberto && (
            <button type="button" onClick={() => setFormularioAberto(true)} className={`${classes.botaoPrimario} text-sm`}>
              <Icone nome="mais" tamanho={18} />
              Nova conta
            </button>
          )
        }
      />
      <p className={classes.textoSuave}>{textos.contas.explicacao}</p>
      {contas.isPending && <EsqueletoDeLista />}
      {contas.isError && <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(contas.error.message)} aoTentarDeNovo={() => void contas.refetch()} />}
      {contas.data && (
        <section className={`${classes.cartaoDestaque} flex flex-col gap-2`}>
          <p className="flex items-center gap-2 text-sm font-medium text-texto-suave">
            <Icone nome="carteira" tamanho={18} />
            {textos.contas.saldoTotal}
          </p>
          <p className={`${classes.valorGrande} ${saldoTotal < 0 ? classes.valorDeFalta : ""}`}><ValorProtegido>{formatarCentavos(saldoTotal)}</ValorProtegido></p>
        </section>
      )}
      {contas.data && <Movimentos contas={contas.data} />}
      {contas.data && contas.data.filter(c => c.tipo !== "reserva").length >= 2 && pode(familia,"transferir") && <Transferir contas={contas.data.filter(c => c.tipo !== "reserva")} />}
      {formularioAberto && <FormularioDeConta aoTerminar={() => setFormularioAberto(false)} />}
      {contas.data && (
        <Secao titulo={textos.contas.suasContas}>
          <ul className={classes.listaAgrupada}>
            {contas.data.map((conta) => (
              <LinhaDaConta key={conta.id} conta={conta} contas={contas.data} podeEscrever={pode(familia, "renomear") || familia.papel === "dono"} />
            ))}
          </ul>
        </Secao>
      )}
    </main>
  );
}

function LinhaDaConta({ conta, contas, podeEscrever }: { conta: Conta; contas: Conta[]; podeEscrever: boolean }) {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const renomear = useRenomearConta({ familiaId: familia.id });
  const excluir = useExcluirConta({ familiaId: familia.id });
  const [aberta, setAberta] = useState(false);
  const [nome, setNome] = useState(conta.nome);
  const [excluindo, setExcluindo] = useState(false);
  const ehDaMeta = conta.tipo === "reserva";
  const destinosPossiveis = contas.filter((outra) => outra.id !== conta.id && outra.tipo !== "reserva");
  const [contaDestinoId, setContaDestinoId] = useState(destinosPossiveis[0]?.id ?? "");
  const podeExcluir = familia.papel === "dono" && !conta.padrao && !ehDaMeta && destinosPossiveis.length > 0;
  const nomeDoDestino = destinosPossiveis.find((destino) => destino.id === contaDestinoId)?.nome ?? "";

  function aoRenomear(evento: FormEvent) {
    evento.preventDefault();
    renomear.mutate({ contaId: conta.id, nome: nome.trim() }, { onSuccess: () => setAberta(false) });
  }

  function aoExcluir() {
    excluir.mutate(
      { contaId: conta.id, contaDestinoId },
      { onSuccess: () => mostrarAviso({ texto: textos.contas.contaExcluida({ conta: conta.nome, destino: nomeDoDestino }) }) },
    );
  }

  return (
    <li>
      <button
        type="button"
        disabled={!podeEscrever || ehDaMeta}
        aria-expanded={aberta}
        onClick={() => setAberta((valor) => !valor)}
        className={`${classes.linhaClicavel} disabled:cursor-default disabled:hover:bg-transparent`}
      >
        <IconeEmCirculo icone={ehDaMeta ? "meta" : "carteira"} tom={conta.padrao ? "neutro" : "destaque"} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{conta.nome}</span>
          <span className={`block ${classes.textoPequenoSuave}`}>{conta.padrao ? textos.contas.descricaoDaPadrao : textos.contas.tipos[conta.tipo]}</span>
        </span>
        <span className={`shrink-0 font-semibold ${classes.numero} ${conta.saldoCentavos < 0 ? classes.valorDeFalta : ""}`}>
          <ValorProtegido>{formatarCentavos(conta.saldoCentavos)}</ValorProtegido>
        </span>
      </button>
      {aberta && (
        <div className={`flex flex-col gap-3 ${classes.painelInterno}`}>
          <form onSubmit={aoRenomear} className="flex items-end gap-2">
            <label className={`${classes.rotuloDeCampo} flex-1`}>
              {textos.contas.nomeDaConta}
              <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} required className={classes.campo} />
            </label>
            <button type="submit" disabled={renomear.isPending || !nome.trim() || nome.trim() === conta.nome} className={classes.botaoPrimario}>
              {renomear.isPending ? textos.geral.salvando : textos.geral.salvar}
            </button>
          </form>
          {renomear.error && <EstadoDeErro mensagem={renomear.error.message} />}
          {podeExcluir && !excluindo && (
            <button type="button" onClick={() => setExcluindo(true)} className={`${classes.botaoPerigoSuave} self-start text-sm`}>
              <Icone nome="lixeira" tamanho={18} />
              {textos.contas.excluirConta}
            </button>
          )}
          {podeExcluir && excluindo && (
            <div className={classes.caixaDeConfirmacao}>
              <p className="text-sm">{textos.contas.explicacaoDaExclusao}</p>
              <label className={classes.rotuloDeCampo}>
                {textos.contas.levarPara}
                <select value={contaDestinoId} onChange={(evento) => setContaDestinoId(evento.target.value)} className={`${classes.selecao} w-full`}>
                  {destinosPossiveis.map((destino) => (
                    <option key={destino.id} value={destino.id}>
                      {destino.nome}
                    </option>
                  ))}
                </select>
              </label>
              {excluir.error && <EstadoDeErro mensagem={excluir.error.message} />}
              <div className="flex gap-2">
                <button type="button" disabled={excluir.isPending || !contaDestinoId} onClick={aoExcluir} className={`${classes.botaoPerigo} flex-1`}>
                  {excluir.isPending ? textos.geral.salvando : textos.contas.confirmarExclusao(nomeDoDestino)}
                </button>
                <button type="button" onClick={() => setExcluindo(false)} className={classes.botaoSecundario}>
                  {textos.geral.cancelar}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export function FormularioDeConta({ aoTerminar, aoSalvarComSucesso = aoTerminar }: { aoTerminar: () => void; aoSalvarComSucesso?: () => void }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const uid = useUsuarioAtual().data?.uid;
  const contas = useContas({familiaId:familia.id});
  const criarConta = useCriarConta({ familiaId: familia.id });
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState<TipoDeConta>("corrente");
  const [saldoInicialCentavos, setSaldoInicialCentavos] = useState(0);
  const [saldo, mostrarSaldo] = useState(false);
  const [negativo, definirNegativo] = useState(false);

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    if (!nome.trim() || criarConta.isPending) return;
    if (!saldo) return mostrarSaldo(true);
    criarConta.mutate({ nome: nome.trim(), tipo, saldoInicialCentavos: negativo ? -saldoInicialCentavos : saldoInicialCentavos }, { onSuccess: conta=>{
      if(uid && contas.data && !contas.data.some(c=>c.id!==conta.id && !c.padrao && c.tipo!=="reserva")){
        try {localStorage.setItem("conta-escolhida:"+uid+":"+familia.id,conta.id)} catch { /* preferência opcional */ }
      }
      aoSalvarComSucesso();
    }});
  }

  return (
    <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-4`}>
      <h2 className="font-semibold">{textos.contas.novaConta}</h2>
      <p aria-live="polite">{saldo ? "Conta · 2/2 · "+nome : "Conta · 1/2 · Dados da conta"}</p>
      {!saldo ? <>
      <label className={classes.rotuloDeCampo}>
        {textos.contas.nomeDaConta}
        <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} required className={classes.campo} />
      </label>
      <label className={classes.rotuloDeCampo}>
        {textos.contas.tipoDaConta}
        <select value={tipo} onChange={(evento) => setTipo(evento.target.value as TipoDeConta)} className={`${classes.selecao} w-full`}>
          {(Object.keys(textos.contas.tipos) as TipoDeConta[])
            .filter((opcao) => opcao !== "reserva")
            .map((opcao) => (
            <option key={opcao} value={opcao}>
              {textos.contas.tipos[opcao]}
            </option>
          ))}
        </select>
      </label>
      </> : <>
      <label className={classes.rotuloDeCampo}>
        {textos.contas.saldoAtual}
        <CampoDeValor rotulo={textos.contas.saldoAtual} centavos={saldoInicialCentavos} aoMudar={setSaldoInicialCentavos} tamanho="normal" />
      </label>
      <p className={`-mt-2 ${classes.ajudaDoCampo}`}>{textos.contas.saldoAtualExplicacao}</p>
      <label><input type="checkbox" checked={negativo} onChange={e=>definirNegativo(e.target.checked)} /> Meu saldo está negativo</label>
      </>}
      {criarConta.error && <EstadoDeErro mensagem={criarConta.error.message} />}
      <div className="flex flex-wrap gap-2">
        {saldo && <button type="button" disabled={criarConta.isPending} className={classes.linkDeAcao} onClick={()=>mostrarSaldo(false)}>Voltar</button>}
        <button type="submit" disabled={criarConta.isPending || !nome.trim()} className={`${classes.botaoPrimario} flex-1`}>
          {!saldo ? "Avançar" : criarConta.isPending ? textos.geral.salvando : textos.contas.adicionarConta}
        </button>
        <button type="button" onClick={aoTerminar} className={classes.botaoSecundario}>
          {textos.geral.cancelar}
        </button>
      </div>
    </form>
  );
}

function Transferir({ contas }: { contas: Conta[] }) {
  const { familia, mostrarAviso } = useFamiliaAtual();
  const textos = useTextos();
  const t = textos.operacoes;
  const transferir = useTransferir(familia.id);
  const [origemId, origem] = useState(contas[0]?.id ?? "");
  const [destinoId, destino] = useState(contas[1]?.id ?? "");
  const [valorCentavos, valor] = useState(0);
  if (contas.length < 2) return null;
  const opcoes = contas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>);
  return <details className={classes.cartao}>
    <summary className="cursor-pointer font-semibold">{t.transferir}</summary>
    <form className="mt-3 grid gap-3" onSubmit={e => {
      e.preventDefault();
      transferir.mutate({ origemId, destinoId, valorCentavos }, { onSuccess: () => { valor(0); mostrarAviso({ reacao: "selo", texto: t.transferido }); } });
    }}>
      <label className={classes.rotuloDeCampo}>{t.origem}<select className={classes.selecao} value={origemId} onChange={e => origem(e.target.value)}>{opcoes}</select></label>
      <label className={classes.rotuloDeCampo}>{t.destino}<select className={classes.selecao} value={destinoId} onChange={e => destino(e.target.value)}>{opcoes}</select></label>
      <label className={classes.rotuloDeCampo}>{t.valor}<CampoDeValor centavos={valorCentavos} aoMudar={valor} tamanho="normal" /></label>
      {transferir.error && <EstadoDeErro mensagem={transferir.error.message} />}
      <button disabled={transferir.isPending || origemId === destinoId || !valorCentavos || ![origemId,destinoId].every(id => contas.some(c => c.id === id))} className={classes.botaoPrimario}>{t.transferir}</button>
    </form>
  </details>;
}
