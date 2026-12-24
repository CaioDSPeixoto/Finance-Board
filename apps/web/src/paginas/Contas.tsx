import { useState, type FormEvent } from "react";
import { useContas, useCriarConta, type Conta } from "../api/financeiro";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { CampoDeValor } from "../componentes/CampoDeValor";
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
              {textos.geral.adicionar}
            </button>
          )
        }
      />
      {contas.isPending && <p className={classes.textoSuave}>{textos.geral.carregando}</p>}
      {contas.isError && <p className={classes.alertaDeErro}>{textos.geral.naoFoiPossivelCarregar(contas.error.message)}</p>}
      {contas.data && (
        <section className={classes.cartao}>
          <p className={classes.textoSuave}>{textos.contas.saldoTotal}</p>
          <p className="text-3xl font-bold">{formatarCentavos(saldoTotal)}</p>
        </section>
      )}
      {formularioAberto && <FormularioDeConta aoTerminar={() => setFormularioAberto(false)} />}
      <ul className="flex flex-col gap-2">
        {contas.data?.map((conta) => (
          <li key={conta.id} className={`${classes.itemDeLista} flex items-center justify-between gap-3 p-4`}>
            <span className="min-w-0">
              <span className="block truncate font-medium">{conta.padrao ? textos.contas.padrao : conta.nome}</span>
              <span className={`block ${classes.textoPequenoSuave}`}>{conta.padrao ? textos.contas.descricaoDaPadrao : textos.contas.tipos[conta.tipo]}</span>
            </span>
            <span className="shrink-0 font-semibold">{formatarCentavos(conta.saldoCentavos)}</span>
          </li>
        ))}
      </ul>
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
    <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-3`}>
      <h2 className="font-semibold">{textos.contas.novaConta}</h2>
      <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} required placeholder={textos.contas.nomeDaConta} className={classes.campo} />
      <select aria-label={textos.contas.tipoDaConta} value={tipo} onChange={(evento) => setTipo(evento.target.value as TipoDeConta)} className={`${classes.selecao} w-full`}>
        {(Object.keys(textos.contas.tipos) as TipoDeConta[]).map((opcao) => (
          <option key={opcao} value={opcao}>
            {textos.contas.tipos[opcao]}
          </option>
        ))}
      </select>
      <CampoDeValor centavos={saldoInicialCentavos} aoMudar={setSaldoInicialCentavos} tamanho="normal" />
      <p className={classes.textoPequenoSuave}>{textos.contas.saldoAtualExplicacao}</p>
      {criarConta.error && (
        <p role="alert" className={classes.alertaDeErro}>
          {criarConta.error.message}
        </p>
      )}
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
