import { useState, type FormEvent } from "react";
import { useContas, useCriarConta, type Conta } from "../api/financeiro";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { CampoDeValor } from "../componentes/CampoDeValor";
import { Icone } from "../componentes/Icone";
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
  const podeEscrever = familia.papel !== "leitor";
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
              {textos.geral.adicionar}
            </button>
          )
        }
      />
      {contas.isPending && <EsqueletoDeLista />}
      {contas.isError && <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(contas.error.message)} aoTentarDeNovo={() => void contas.refetch()} />}
      {contas.data && (
        <section className={`${classes.cartaoDestaque} flex flex-col gap-2`}>
          <p className="flex items-center gap-2 text-sm font-medium text-texto-suave">
            <Icone nome="carteira" tamanho={18} />
            {textos.contas.saldoTotal}
          </p>
          <p className={`${classes.valorGrande} ${saldoTotal < 0 ? classes.valorDeFalta : ""}`}>{formatarCentavos(saldoTotal)}</p>
        </section>
      )}
      {formularioAberto && <FormularioDeConta aoTerminar={() => setFormularioAberto(false)} />}
      {contas.data && (
        <Secao titulo={textos.contas.suasContas}>
          <ul className={classes.listaAgrupada}>
            {contas.data.map((conta) => (
              <li key={conta.id} className="flex items-center gap-3 p-4">
                <IconeEmCirculo icone="carteira" tom={conta.padrao ? "neutro" : "destaque"} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{conta.padrao ? textos.contas.padrao : conta.nome}</span>
                  <span className={`block ${classes.textoPequenoSuave}`}>{conta.padrao ? textos.contas.descricaoDaPadrao : textos.contas.tipos[conta.tipo]}</span>
                </span>
                <span className={`shrink-0 font-semibold ${classes.numero} ${conta.saldoCentavos < 0 ? classes.valorDeFalta : ""}`}>
                  {formatarCentavos(conta.saldoCentavos)}
                </span>
              </li>
            ))}
          </ul>
        </Secao>
      )}
    </main>
  );
}

function FormularioDeConta({ aoTerminar }: { aoTerminar: () => void }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const criarConta = useCriarConta({ familiaId: familia.id });
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState<TipoDeConta>("corrente");
  const [saldoInicialCentavos, setSaldoInicialCentavos] = useState(0);

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    criarConta.mutate({ nome: nome.trim(), tipo, saldoInicialCentavos }, { onSuccess: aoTerminar });
  }

  return (
    <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-4`}>
      <h2 className="font-semibold">{textos.contas.novaConta}</h2>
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
      <label className={classes.rotuloDeCampo}>
        {textos.contas.saldoAtual}
        <CampoDeValor centavos={saldoInicialCentavos} aoMudar={setSaldoInicialCentavos} tamanho="normal" />
      </label>
      <p className={`-mt-2 ${classes.ajudaDoCampo}`}>{textos.contas.saldoAtualExplicacao}</p>
      {criarConta.error && <EstadoDeErro mensagem={criarConta.error.message} />}
      <div className="flex gap-2">
        <button type="submit" disabled={criarConta.isPending || !nome.trim()} className={`${classes.botaoPrimario} flex-1`}>
          {criarConta.isPending ? textos.geral.salvando : textos.contas.adicionarConta}
        </button>
        <button type="button" onClick={aoTerminar} className={classes.botaoSecundario}>
          {textos.geral.cancelar}
        </button>
      </div>
    </form>
  );
}
