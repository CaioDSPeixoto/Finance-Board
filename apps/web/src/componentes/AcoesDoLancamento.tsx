import { DataDaBaixa } from "./DataDaBaixa";
import { PreviaDeParcelas } from "./PreviaDeParcelas";
import { useState } from "react";
import { pode, useEditarLancamento, usePagarLancamento, useRegistrarCompra, useCartoes, useContas, type Categoria, type Lancamento } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { obterHojeNoFuso } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { CampoDeValor } from "./CampoDeValor";
import { SeletorDeConta } from "./SeletorDeConta";
import { ValorProtegido } from "./ValorProtegido";

type Props = { item: Lancamento; categorias: Categoria[]; fechar: () => void };
type Modo = "editar" | "parcial" | "credito";

export function AcoesDoLancamento(props: Props) {
  const { familia } = useFamiliaAtual();
  const t = useTextos().operacoes;
  const [modo, setModo] = useState<Modo>();
  const { item } = props;
  const pagar = pode(familia, "pagar") && !item.quitado && !item.valorEstimado;
  function botao(tipo: Modo, texto: string) {
    return <button type="button" className={classes.botaoSecundario} aria-expanded={modo === tipo}
      onClick={() => setModo(modo === tipo ? undefined : tipo)}>{texto}</button>;
  }
  return <>
    {pode(familia, "editar") && botao("editar", t.editar)}
    {pagar && item.abertoCentavos > 1 && botao("parcial", item.tipo === "entrada" ? t.receberParte : t.parcial)}
    {pagar && item.tipo === "despesa" && pode(familia, "comprar") && botao("credito", t.credito)}
    {modo && <Formulario key={modo} {...props} modo={modo} />}
  </>;
}

function Formulario({ item, categorias, fechar, modo }: Props & { modo: Modo }) {
  const { familia } = useFamiliaAtual();
  const textos = useTextos();
  const t = textos.operacoes;
  const familiaId = familia.id;
  const editar = useEditarLancamento(familiaId, item.id);
  const pagar = usePagarLancamento({ familiaId });
  const comprar = useRegistrarCompra({ familiaId });
  const [chaveDeIdempotencia] = useState(() => crypto.randomUUID());
  const [valorCentavos, setValor] = useState(modo === "editar" ? item.valorCentavos : modo === "credito" ? item.abertoCentavos : 0);
  const [titulo, setTitulo] = useState(item.titulo ?? "");
  const [observacao, setObs] = useState(item.observacao ?? "");
  const [categoriaId, setCategoria] = useState(item.categoriaId);
  const [contaId, setConta] = useState(item.contaId ?? "");
  const [cartaoId, setCartao] = useState("");
  const [parcelas, setParcelas] = useState(1);
  const operacao = modo === "editar" ? editar : modo === "credito" ? comprar : pagar;
  const valido = modo === "editar" ? valorCentavos >= item.pagoCentavos :
    modo === "credito" ? cartaoId && valorCentavos >= item.abertoCentavos && valorCentavos >= parcelas : valorCentavos < item.abertoCentavos;

  const hoje=obterHojeNoFuso({fuso:familia.fuso});
  const [data,mudarData]=useState(hoje);
  function salvar() {
    const opcoes = { onSuccess: fechar };
    if (modo === "editar") editar.mutate({ revisao: item.revisao ?? "", titulo: titulo.trim() || null, observacao: observacao.trim() || null,
      categoriaId, contaId: contaId || null, valorCentavos }, opcoes);
    else if (modo === "credito") comprar.mutate({ cartaoId, chaveDeIdempotencia,
      dados: { lancamentoId: item.id, abertoEsperadoCentavos: item.abertoCentavos, valorCentavos, parcelas, data } }, opcoes);
    else pagar.mutate({ lancamentoId: item.id, contaId:contaId||null, data, valorCentavos, chaveDeIdempotencia }, opcoes);
  }

  return <div className="grid w-full gap-3 py-2">
    {modo === "editar" && <>
      <label>{t.descricao}<input className={classes.campo} value={titulo} onChange={e => setTitulo(e.target.value)} /></label>
      <label>{t.categoria}<select className={classes.selecao} value={categoriaId} onChange={e => setCategoria(e.target.value)}>
        {categorias.filter(c => c.tipo === item.tipo).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
      </select></label>
      <Conta valor={contaId} mudar={setConta} />
      <label>{t.observacao}<textarea className={classes.campo} value={observacao} onChange={e => setObs(e.target.value)} /></label>
    </>}
    <label>{modo === "credito" ? t.cobrado : t.valor}
      <CampoDeValor tamanho="normal" centavos={valorCentavos} aoMudar={setValor} />
    </label>
    {modo==="parcial" && <><Conta valor={contaId} mudar={setConta}/><DataDaBaixa entrada={item.tipo==="entrada"} data={data} mudar={mudarData}/></>}
    {modo === "credito" && <>
      <Cartoes valor={cartaoId} mudar={setCartao} total={valorCentavos} parcelas={parcelas} />
      <Parcelas valor={parcelas} mudar={setParcelas} />
      <p>{t.custo} <ValorProtegido>{formatarCentavos(Math.max(0, valorCentavos - item.abertoCentavos))}</ValorProtegido></p>
      <p>{textos.gestao.taxa} <ValorProtegido>{Math.max(0,valorCentavos / item.abertoCentavos - 1).toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:2})}</ValorProtegido></p>
      <p className={classes.ajudaDoCampo}>{t.instrucoes}</p>
    </>}
    {operacao.error && <p role="alert">{operacao.error.message}</p>}
    <button type="button" className={classes.botaoPrimario} disabled={operacao.isPending || !valido || !data || data>hoje || valorCentavos <= 0} onClick={salvar}>{textos.geral.salvar}</button>
  </div>;
}

type Escolha<T> = { valor: T; mudar: (valor: T) => void };

function Conta({ valor, mudar }: Escolha<string>) {
  const { familia } = useFamiliaAtual();
  const contas = useContas({ familiaId: familia.id });
  return <SeletorDeConta contas={contas.data ?? []} valor={valor} aoMudar={mudar} />;
}

function Cartoes({ valor, mudar, total, parcelas }: Escolha<string> & {total:number;parcelas:number}) {
  const { familia } = useFamiliaAtual();
  const cartoes = useCartoes({ familiaId: familia.id });
  const textos = useTextos();
  if (cartoes.error) return <p role="alert">{cartoes.error.message}</p>;
  const cartao = cartoes.data?.find(c => c.id === valor);
  return <><select aria-label={textos.folha.pagarCom} className={classes.selecao} value={valor} onChange={e => mudar(e.target.value)}>
    <option value="">{textos.operacoes.credito}</option>
    {cartoes.data?.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
  </select>
    {cartao && <PreviaDeParcelas cartao={cartao} valor={total} parcelas={parcelas} data={obterHojeNoFuso({fuso:familia.fuso})} />}
  </>;
}

export function Parcelas({ valor, mudar }: Escolha<number>) {
  return <label>{useTextos().folha.parcelas}
    <select className={classes.selecao} value={valor} onChange={e => mudar(Number(e.target.value))}>
      {Array.from({ length: 24 }, (_, i) => <option key={i} value={i + 1}>{i + 1}×</option>)}
    </select>
  </label>;
}
