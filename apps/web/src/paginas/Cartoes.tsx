import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useCartoes, useContas, useCriarCartao, type Cartao } from "../api/financeiro";
import { BarraDeLimite } from "../componentes/BarraDeLimite";
import { CampoDeValor } from "../componentes/CampoDeValor";
import { Icone } from "../componentes/Icone";
import { SeletorDeConta } from "../componentes/SeletorDeConta";
import { EsqueletoDeLista, EstadoDeErro, EstadoVazio, IconeEmCirculo } from "../componentes/Visual";
import { VISUAL_DA_SITUACAO_DA_FATURA } from "../componentes/LinhaDeFatura";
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
            <Icone nome="mais" tamanho={18} />
            {textos.geral.adicionar}
          </button>
        )}
      </header>
      {formularioAberto && <FormularioDeCartao aoTerminar={() => setFormularioAberto(false)} />}
      {cartoes.isPending && <EsqueletoDeLista linhas={2} />}
      {cartoes.isError && <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(cartoes.error.message)} aoTentarDeNovo={() => void cartoes.refetch()} />}
      {cartoes.data?.length === 0 && !formularioAberto && (
        <EstadoVazio
          icone="cartoes"
          titulo={textos.cartoes.nenhumAinda}
          texto={textos.cartoes.nenhumAindaDetalhe}
          acao={
            podeEscrever && (
              <button type="button" onClick={() => setFormularioAberto(true)} className={classes.botaoPrimario}>
                <Icone nome="mais" tamanho={18} />
                {textos.cartoes.adicionarCartao}
              </button>
            )
          }
        />
      )}
      <ul className="grid gap-3 md:grid-cols-2">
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
    <li>
      <Link to={`/cartoes/${cartao.id}?mes=${fatura.mes}`} className={`${classes.cartaoDestaque} flex h-full flex-col gap-4`}>
        <span className="flex items-center justify-between gap-3">
          <IconeEmCirculo icone="cartoes" tom="destaque" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{cartao.nome}</span>
            <span className={`block ${classes.textoPequenoSuave}`}>{cartao.titular}</span>
          </span>
          <Icone nome="seguir" tamanho={18} />
        </span>
        <span className="flex items-end justify-between gap-3">
          <span>
            <span className={`block ${classes.textoPequenoSuave}`}>{rotulo}</span>
            <span className={`block ${classes.valorMedio}`}>{formatarCentavos(fatura.abertoCentavos > 0 ? fatura.abertoCentavos : fatura.totalCentavos)}</span>
          </span>
          <span className={`flex flex-col items-end gap-1 ${classes.textoPequenoSuave}`}>
            <span>{textos.cartoes.venceEm(formatarDataCurta({ data: fatura.vencimento }))}</span>
            <span className={VISUAL_DA_SITUACAO_DA_FATURA[fatura.situacao].etiqueta}>{textos.cartoes.situacao[fatura.situacao]}</span>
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
    <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-4`}>
      <h2 className="font-semibold">{textos.cartoes.novoCartao}</h2>
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.rotuloDoNome}
        <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={60} required className={classes.campo} />
      </label>
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.rotuloDoTitular}
        <input
          value={titular}
          onChange={(evento) => setTitular(evento.target.value)}
          maxLength={60}
          required
          placeholder={textos.cartoes.exemploDoTitular}
          className={classes.campo}
        />
      </label>
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.limite}
        <CampoDeValor centavos={limiteCentavos} aoMudar={setLimiteCentavos} tamanho="normal" />
      </label>
      <div className="flex flex-wrap gap-3 text-sm">
        <CampoDeDia rotulo={textos.cartoes.diaDeFechamento} valor={diaDeFechamento} aoMudar={setDiaDeFechamento} />
        <CampoDeDia rotulo={textos.cartoes.diaDeVencimento} valor={diaDeVencimento} aoMudar={setDiaDeVencimento} />
      </div>
      <p className={classes.ajudaDoCampo}>{textos.cartoes.explicacaoDosDias}</p>
      <SeletorDeConta contas={contas.data ?? []} valor={contaId} aoMudar={setContaId} />
      {criar.error && <EstadoDeErro mensagem={criar.error.message} />}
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
