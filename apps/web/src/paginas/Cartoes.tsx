import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useCartoes, useContas, useCriarCartao, type Cartao } from "../api/financeiro";
import { BarraDeLimite } from "../componentes/BarraDeLimite";
import { CampoDeValor } from "../componentes/CampoDeValor";
import { Icone } from "../componentes/Icone";
import { SeletorDeConta } from "../componentes/SeletorDeConta";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarDataCurta } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";

const DIA_DE_FECHAMENTO_SUGERIDO = 25;
const DIA_DE_VENCIMENTO_SUGERIDO = 5;

export function Cartoes() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const cartoes = useCartoes({ familiaId: familia.id });
  const [formularioAberto, setFormularioAberto] = useState(false);
  const podeEscrever = familia.papel !== "leitor";
  return (
    <main className={classes.pagina}>
      <header className="flex items-center justify-between gap-3">
        <h1 className={classes.tituloDaPagina}>{textos.cartoes.titulo}</h1>
        {podeEscrever && !formularioAberto && (
          <button type="button" onClick={() => setFormularioAberto(true)} className={`${classes.botaoPrimario} text-sm`}>
            {textos.geral.adicionar}
          </button>
        )}
      </header>
      {formularioAberto && <FormularioDeCartao aoTerminar={() => setFormularioAberto(false)} />}
      {cartoes.isPending && <p className={classes.textoSuave}>{textos.geral.carregando}</p>}
      {cartoes.isError && <p className={classes.alertaDeErro}>{textos.geral.naoFoiPossivelCarregar(cartoes.error.message)}</p>}
      {cartoes.data?.length === 0 && !formularioAberto && <p className={classes.textoSuave}>{textos.cartoes.nenhumAinda}</p>}
      <ul className="flex flex-col gap-3">
        {cartoes.data?.map((cartao) => (
          <ItemDeCartao key={cartao.id} cartao={cartao} />
        ))}
      </ul>
    </main>
  );
}

function ItemDeCartao({ cartao }: { cartao: Cartao }) {
  const textos = useTextos();
  const fatura = cartao.faturaAPagar ?? cartao.faturaAtual;
  const rotulo = cartao.faturaAPagar ? textos.cartoes.faturaAPagar : textos.cartoes.faturaAtual;
  return (
    <li className={classes.itemDeLista}>
      <Link to={`/cartoes/${cartao.id}?mes=${fatura.mes}`} className="flex flex-col gap-3 p-4">
        <span className="flex items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="block truncate font-semibold">{cartao.nome}</span>
            <span className={`block ${classes.textoPequenoSuave}`}>{cartao.titular}</span>
          </span>
          <Icone nome="seguir" tamanho={18} />
        </span>
        <span className="flex items-end justify-between gap-3">
          <span>
            <span className={`block ${classes.textoPequenoSuave}`}>{rotulo}</span>
            <span className="block text-xl font-bold">{formatarCentavos(fatura.abertoCentavos > 0 ? fatura.abertoCentavos : fatura.totalCentavos)}</span>
          </span>
          <span className={`text-right ${classes.textoPequenoSuave}`}>
            <span className="block">{textos.cartoes.venceEm(formatarDataCurta({ data: fatura.vencimento }))}</span>
            <span className="block">{textos.cartoes.situacao[fatura.situacao]}</span>
          </span>
        </span>
        <BarraDeLimite cartao={cartao} />
      </Link>
    </li>
  );
}

function FormularioDeCartao({ aoTerminar }: { aoTerminar: () => void }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const contas = useContas({ familiaId: familia.id });
  const criar = useCriarCartao({ familiaId: familia.id });
  const [nome, setNome] = useState("");
  const [titular, setTitular] = useState("");
  const [limiteCentavos, setLimiteCentavos] = useState(0);
  const [diaDeFechamento, setDiaDeFechamento] = useState(DIA_DE_FECHAMENTO_SUGERIDO);
  const [diaDeVencimento, setDiaDeVencimento] = useState(DIA_DE_VENCIMENTO_SUGERIDO);
  const [contaId, setContaId] = useState("");
  const diasValidos = [diaDeFechamento, diaDeVencimento].every((dia) => dia >= 1 && dia <= 31);

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    criar.mutate(
      { nome: nome.trim(), titular: titular.trim(), limiteCentavos, diaDeFechamento, diaDeVencimento, contaId: contaId || undefined },
      { onSuccess: aoTerminar },
    );
  }

  return (
    <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-3`}>
      <h2 className="font-semibold">{textos.cartoes.novoCartao}</h2>
      <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} required placeholder={textos.cartoes.nome} className={classes.campo} />
      <input
        value={titular}
        onChange={(evento) => setTitular(evento.target.value)}
        maxLength={60}
        required
        placeholder={textos.cartoes.titular}
        className={classes.campo}
      />
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.limite}
        <CampoDeValor centavos={limiteCentavos} aoMudar={setLimiteCentavos} tamanho="normal" />
      </label>
      <div className="flex flex-wrap gap-3 text-sm">
        <CampoDeDia rotulo={textos.cartoes.diaDeFechamento} valor={diaDeFechamento} aoMudar={setDiaDeFechamento} />
        <CampoDeDia rotulo={textos.cartoes.diaDeVencimento} valor={diaDeVencimento} aoMudar={setDiaDeVencimento} />
      </div>
      <p className={classes.textoPequenoSuave}>{textos.cartoes.explicacaoDosDias}</p>
      <SeletorDeConta contas={contas.data ?? []} valor={contaId} aoMudar={setContaId} />
      {criar.error && (
        <p role="alert" className={classes.alertaDeErro}>
          {criar.error.message}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={criar.isPending || !nome.trim() || !titular.trim() || limiteCentavos <= 0 || !diasValidos} className={`${classes.botaoPrimario} flex-1`}>
          {criar.isPending ? textos.geral.salvando : textos.cartoes.adicionarCartao}
        </button>
        <button type="button" onClick={aoTerminar} className={classes.botaoSecundario}>
          {textos.geral.cancelar}
        </button>
      </div>
    </form>
  );
}

function CampoDeDia({ rotulo, valor, aoMudar }: { rotulo: string; valor: number; aoMudar: (dia: number) => void }) {
  return (
    <label className="flex items-center gap-2">
      {rotulo}
      <input type="number" min={1} max={31} value={valor} onChange={(evento) => aoMudar(Number(evento.target.value))} className={`${classes.campoCompacto} w-16`} />
    </label>
  );
}
