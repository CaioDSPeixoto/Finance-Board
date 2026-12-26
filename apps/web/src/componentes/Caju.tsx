import { createPortal } from "react-dom";
import { useFrequenciaDaCaju } from "./PreferenciasDaCaju";
import { useFamiliaAtual } from "../contexto/familia";
import { pode } from "../api/financeiro";
import type { components } from "../api/tipos-gerados";
import { formatarNomeDoMes } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import type { Cartao, Meta, Resumo } from "../api/financeiro";
import { useValoresOcultos } from "../api/usuario";
import { useTextos } from "../textos";
import { evolucaoDasMetas } from "./Conquistas";
import { Icone } from "./Icone";
import { GuiaDaCaju, useGuiaAtivo } from "./GuiaDaCaju";
import { ExpressaoDaCaju, type Expressao } from "./ExpressaoDaCaju";
import { PERCENTUAL_DE_ATENCAO_DO_LIMITE } from "./BarraDeLimite";
import { classes } from "../tema/classes";

export function RostoDaCaju({ grande = false }: { grande?: boolean }) {
  return <img src="/caju-192.png" width={grande ? 88 : 44} height={grande ? 88 : 44}
    alt="" className={grande ? "caju-boas-vindas shrink-0" : "shrink-0"} />;
}


type Contexto = { plano?: components["schemas"]["Plano"]; resumo?: Resumo; metas?: Meta[]; cartoes?: Cartao[] };
type Dica = { tipo: Expressao; titulo: string; texto: string; acao?: { nome: string; destino: string } };

function useDicas({ resumo, metas, cartoes, plano }: Contexto): Dica[] {
  const t = useTextos().caju;
  const { pathname } = useLocation();
  const { familia } = useFamiliaAtual();
  const ocultos = useValoresOcultos();
  const rota = pathname.split("/")[1] ?? "";
  const padrao: Dica = { tipo: "oi", titulo: t.nome, texto: t.dicas[rota] ?? t.geral };
  if (ocultos && plano) return [{ ...padrao, texto: t.privado }];
  if (ocultos) return [resumo ? { ...padrao, texto: t.privado } : padrao];

  const dicas: Dica[] = [];
  if (plano) {
    const atual = plano.meses[0];
    if (!atual) return [];
    function revisar(mes: string, texto: string, tipo: Expressao = "pensando") {
      dicas.push({ tipo, titulo: t.revisarPlano, texto, acao: { nome: t.revisarMes, destino: "plano-" + mes } });
    }
    const risco = plano.meses.find(m => m.saldo < 0);
    if (risco) revisar(risco.mes, t.deficit(formatarNomeDoMes(risco), formatarCentavos(-risco.saldo)), "preocupada");
    if (plano.livreCentavos < 0 && atual.saldo >= 0)
      revisar(atual.mes, t.caixa(formatarCentavos(-plano.livreCentavos)));
    if (plano.tetos.some(l => l.valorCentavos > 0 && l.usado * 100 >= l.valorCentavos * l.alerta))
      dicas.push({ tipo: "preocupada", titulo: t.alerta, texto: t.tetoAtingido, acao: { nome: t.revisarTetos, destino: "plano-tetos" } });
    if (atual.entradas > 0 && atual.despesas >= atual.entradas) revisar(atual.mes, t.ritmo);
    const aumento = plano.aumentos.reduce((total, item) => total + item.aumento, 0);
    if (aumento > 0) dicas.push({ tipo: "pensando", titulo: t.revisarPlano, texto: t.fixas(formatarCentavos(aumento)) });
    if (atual.variacao > 0 && atual.despesas > atual.variacao)
      revisar(atual.mes, t.variacao(formatarCentavos(atual.variacao)));
    const pendente = plano.assinaturas?.find(a => !a.pausada && a.proxima.slice(0,7) < atual.mes);
    if (pendente) dicas.push({ tipo: "pensando", titulo: "Cobrança anterior pendente", texto: "Confira se a assinatura foi cobrada ou pule o mês sem cobrança.", acao: { nome: t.verCartao, destino: "/cartoes/" + pendente.cartaoId } });
    if (!dicas.length && plano.meses[1]) revisar(plano.meses[1].mes, t.revisar, "oi");
    return dicas;
  }

  if (resumo) {
    const planejamento = { nome: t.planejamento, destino: "/planejamento" };
    const progresso = { nome: t.verMetas, destino: "/metas" };
    if (resumo.vencidos.quantidade > 0) dicas.push({ tipo: "preocupada", titulo: t.alerta, texto: t.vencidas });
    if (resumo.mes.saldoPrevistoNoFimDoMesCentavos < 0)
      dicas.push({ tipo: "pensando", titulo: t.analise, texto: t.falta, acao: planejamento });
    if (resumo.aPagarNosProximosDiasCentavos > 0)
      dicas.push({ tipo: "pensando", titulo: t.analise, texto: t.proximas, acao: { nome: t.verContas, destino: "vencimentos" } });
    if (resumo.mes.paraGuardarCentavos > 0 && resumo.mes.guardadoCentavos >= resumo.mes.paraGuardarCentavos)
      dicas.push({ tipo: "festa", titulo: t.progresso, texto: t.guardar, acao: progresso });
    else if (resumo.mes.guardadoCentavos > 0)
      dicas.push({ tipo: "feliz", titulo: t.progresso, texto: t.economia, acao: progresso });
    if (!dicas.length) {
      const hora = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: familia.fuso, hour: "2-digit", hourCycle: "h23" }).format());
      const titulo = hora < 5 || hora >= 18 ? t.boaNoite : hora < 12 ? t.bomDia : t.boaTarde;
      const inicio = resumo.contas.length === 1 && resumo.contas[0]?.padrao && !resumo.saldoTotalCentavos &&
        !resumo.mes.entradasCentavos && !resumo.mes.saidasCentavos && pode(familia, "contas");
      const dia = Math.floor(Date.parse(resumo.hoje) / 86400000);
      dicas.push({ tipo: "oi", titulo, texto: inicio ? t.primeirosPassos : t.rotacao[dia % t.rotacao.length] ?? t.inicio,
        acao: inicio ? { nome: t.verSaldos, destino: "/contas" } : planejamento });
    }
    return dicas;
  }

  if (metas?.length) {
    const meses = evolucaoDasMetas(metas);
    const pagos = meses.filter(m => m.total > 0).length;
    const acao = { nome: t.verConquistas, destino: "conquistas" };
    if (pagos >= 2)
      dicas.push({ tipo: pagos === meses.length ? "festa" : "feliz", titulo: t.consistencia, texto: t.mesesComAporte(pagos), acao });
    else if (pagos === 1)
      dicas.push({ tipo: "muda", titulo: t.consistencia, texto: t.passoDado, acao });
    for (const meta of metas) {
      if (meta.situacao === "encerrada" || meta.valorAlvoCentavos <= 0) continue;
      if (meta.guardadoCentavos >= meta.valorAlvoCentavos) {
        dicas.unshift({ tipo: "festa", titulo: t.vitoria, texto: t.objetivo(meta.nome) });
      } else if (meta.situacao === "ativa" && meta.guardadoCentavos > 0) {
        const percentual = Math.floor(100 * meta.guardadoCentavos / meta.valorAlvoCentavos);
        const proximo = [25, 50, 80, 100].find(p => p > percentual) ?? 100;
        const falta = Math.ceil(meta.valorAlvoCentavos * proximo / 100) - meta.guardadoCentavos;
        const texto = (percentual >= 25 ? t.marco(meta.nome, percentual) + " " : "") + t.proximoMarco(proximo, formatarCentavos(falta));
        dicas.push({ tipo: "feliz", titulo: percentual >= 25 ? t.progresso : meta.nome, texto });
      }
    }
    if (!dicas.length && metas.some(m => m.plano && m.faltaCentavos > 0))
      dicas.push({ tipo: "oi", titulo: t.consistencia, texto: t.retomar });
  }

  const alerta = cartoes?.find(c => c.disponivelCentavos < 0) ??
    cartoes?.find(c => c.limiteCentavos > 0 && c.usadoCentavos > 0 && c.usadoCentavos >= c.limiteCentavos * PERCENTUAL_DE_ATENCAO_DO_LIMITE);
  if (alerta) dicas.push({
    tipo: "preocupada", titulo: t.alerta, texto: alerta.disponivelCentavos < 0 ? t.excedido : t.limite,
    acao: pathname === "/cartoes" ? { nome: t.verCartao, destino: "/cartoes/" + alerta.id } : undefined,
  });
  return dicas.length ? dicas : [padrao];
}

function irPara(id: string) {
  const alvo = document.getElementById(id);
  if (!alvo) return;
  if (alvo instanceof HTMLButtonElement && id.startsWith("plano-")) {
    if (alvo.getAttribute("aria-expanded") !== "true") alvo.click();
    alvo.focus({ preventScroll: true });
    alvo.scrollIntoView({ block: "start" });
    return;
  }
  if (alvo instanceof HTMLDetailsElement) alvo.open = true;
  alvo.tabIndex = -1;
  alvo.focus({ preventScroll: true });
  alvo.scrollIntoView({ block: "start" });
}

// Apenas a última dica por tela em memória, sem persistir valores financeiros.
const vistas = new Map<string, string>();

export function DicaDaCaju(contexto: Contexto) {
  const dicas = useDicas(contexto);
  const modo = useFrequenciaDaCaju();
  const { pathname } = useLocation();
  const { familia } = useFamiliaAtual();
  const guiando = useGuiaAtivo();
  if (guiando || !dicas.length) return null;
  const tela = familia.id + "/" + pathname;
  const identificador = modo + "/" + dicas[0]!.tipo + "/" + dicas[0]!.titulo;
  const manual = vistas.get(tela) === identificador || modo === "manual" || (modo === "contexto" && dicas.every(d => d.tipo === "oi"));
  return <CartaoDeDicas key={JSON.stringify([modo, familia.id, pathname, dicas])} tela={tela} identificador={identificador} manual={manual} dicas={dicas} convite={!!contexto.resumo} plano={!!contexto.plano} />;
}

function CartaoDeDicas({ dicas, convite, plano, manual, tela, identificador }: { tela: string; identificador: string; manual: boolean; dicas: Dica[]; convite: boolean; plano: boolean }) {
  const t = useTextos().caju;
  const [indice, selecionar] = useState(0);
  const [ajuda, explicar] = useState(false);
  const rota = useLocation().pathname.split("/")[1] ?? "";
  const dica: Dica = ajuda ? { tipo: "livro", titulo: t.ajuda, texto: t.explicacoes[plano ? "plano" : rota] ?? t.geral } : dicas[indice]!;
  const [fixa, fixar] = useState(false);
  const [aberta, mudar] = useState(!manual);
  const [ponteiro, sobre] = useState(false);
  const [foco, focar] = useState(false);
  const pausa = ponteiro || foco;
  useEffect(() => {
    if (!aberta) { sobre(false); focar(false); return; }
    if (vistas.size > 80) vistas.clear();
    vistas.set(tela, identificador);
  }, [aberta, tela, identificador]);
  const [cantinho, posicionar] = useState<HTMLElement | null>(null);
  const painel = useRef<HTMLElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => posicionar(document.getElementById("cantinho-caju")), []);
  useEffect(() => {
    if (!aberta || fixa || pausa) return;
    const timer = window.setTimeout(() => mudar(false), 8000);
    return () => window.clearTimeout(timer);
  }, [aberta, fixa, pausa, indice, ajuda]);
  useEffect(() => {
    if (!aberta) return;
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) fechar();
    }
    function fora(e: PointerEvent) {
      if (!fixa && !painel.current?.contains(e.target as Node) && !botao.current?.contains(e.target as Node)) { mudar(false); focar(false); }
    }
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", fora);
    return () => { document.removeEventListener("keydown", tecla); document.removeEventListener("pointerdown", fora); };
  }, [aberta, fixa]);
  function fechar() {
    mudar(false);
    fixar(false);
    focar(false);
    explicar(false);
    botao.current?.focus({ preventScroll: true });
  }
  const acao = dica.acao;
  if (!cantinho) return null;
  return createPortal(<>
    <button ref={botao} id="abrir-dica-caju" type="button" className="atalho-caju" aria-label={aberta ? t.fechar : t.abrir}
      title={aberta ? t.fechar : t.abrir} aria-expanded={aberta} onClick={() => aberta ? fechar() : mudar(true)}>
      <img src="/caju-64.png" alt="" className="h-9 w-9" />
      <Icone nome="ideia" tamanho={18} />
    </button>
    {aberta && <aside ref={painel} onPointerEnter={e => { if (e.pointerType === "mouse") sobre(true); }} onPointerLeave={() => sobre(false)}
      onFocus={() => focar(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) focar(false); }}
      className="balao-caju caju-dica absolute grid grid-cols-[auto_1fr] items-center gap-x-3 rounded-2xl border border-borda bg-superficie p-3" aria-label={t.nome}>
    <button type="button" aria-pressed={ajuda} onClick={() => explicar(!ajuda)}
      className="flex w-20 flex-col items-center rounded-xl text-xs font-semibold text-destaque-claro">
      <ExpressaoDaCaju tipo={dica.tipo} />
      <span>{ajuda ? t.voltarDica : t.ajuda}</span>
    </button>
    <div aria-live="polite" aria-atomic="true" className="min-w-0 flex-1 [overflow-wrap:anywhere] text-sm leading-snug">
      <strong className="mb-1 block pr-9 text-destaque-claro">{dica.titulo}</strong>
      <p className="pr-6">{dica.texto}</p>
    </div>
    <div className="col-span-2 flex flex-wrap items-center gap-x-2 empty:hidden">
        {acao && (acao.destino.startsWith("/") ?
          <Link className={classes.linkDeAcao} to={acao.destino}>{acao.nome}</Link> :
          <button type="button" className={classes.linkDeAcao} onClick={() => { fechar(); irPara(acao.destino); }}>{acao.nome}</button>)}
        {!ajuda && dicas.length > 1 && <button type="button" className={classes.linkDeAcao}
          onClick={() => selecionar((indice + 1) % dicas.length)}>
          {t.outra} <span className="text-xs tabular-nums" aria-hidden>{indice + 1}/{dicas.length}</span>
          <span className="sr-only">{t.posicao(indice + 1, dicas.length)}</span>
        </button>}
        <button type="button" aria-pressed={fixa} className={classes.linkDeAcao} onClick={() => fixar(!fixa)}>{fixa ? t.soltar : t.fixar}</button>
        {convite && <GuiaDaCaju convite />}
    </div>
    <button type="button" aria-label={t.fechar} aria-expanded={true} onClick={fechar}
      className="absolute top-0 right-0 grid h-11 w-11 place-items-center rounded-full text-texto-suave hover:bg-superficie-alta">
      <Icone nome="fechar" tamanho={16} />
    </button>
  </aside>}
  </>, cantinho);
}
