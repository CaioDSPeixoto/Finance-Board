import { Fala, IconeCaju, useRadical } from "../componentes/Radical";
import { alertasCaju, avisoInicio } from "../utilidades/alertasCaju";
import { createPortal } from "react-dom";
import { useFrequenciaDaCaju } from "./PreferenciasDaCaju";
import { useFamiliaAtual } from "../contexto/familia";
import { pode } from "../api/financeiro";
import type { components } from "../api/tipos-gerados";
import { obterHojeNoFuso, formatarNomeDoMes } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import type { Cartao, Meta, Resumo } from "../api/financeiro";
import { useUsuarioAtual, useValoresOcultos } from "../api/usuario";
import { useTextos } from "../textos";
import { evolucaoDasMetas } from "./Conquistas";
import { Icone } from "./Icone";
import { useGuiaAtivo } from "./GuiaDaCaju";
import { ExpressaoDaCaju, type Expressao } from "./ExpressaoDaCaju";
import { PERCENTUAL_DE_ATENCAO_DO_LIMITE } from "./BarraDeLimite";
import { classes } from "../tema/classes";

export function RostoDaCaju({ grande = false }: { grande?: boolean }) {
  return <img src={useRadical()?"/caju-deboche.png":"/caju-192.png"} width={grande ? 88 : 44} height={grande ? 88 : 44}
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
    const avisos=alertasCaju(plano);
    for(const a of avisos) if(a.risco) revisar(a.mes,a.texto,"preocupada");
    const risco = plano.meses.find(m => m.saldo < 0);
    if (risco) revisar(risco.mes, t.deficit(formatarNomeDoMes(risco), formatarCentavos(-risco.saldo)), "preocupada");
    if (plano.livreCentavos < 0 && atual.saldo >= 0)
      revisar(atual.mes, t.caixa(formatarCentavos(-plano.livreCentavos)));
    if (plano.tetos.some(l => l.valorCentavos > 0 && l.usado * 100 >= l.valorCentavos * l.alerta))
      dicas.push({ tipo: "preocupada", titulo: t.alerta, texto: t.tetoAtingido, acao: { nome: t.revisarTetos, destino: "/cartoes" } });
    if (atual.entradas > 0 && atual.despesas >= atual.entradas) revisar(atual.mes, t.ritmo);
    for(const a of avisos) if(!a.risco) revisar(a.mes,a.texto,"pensando");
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
    const sinais=resumo.sinais;
    const falta=(sinais?.antesDaEntrada??0)-resumo.saldoDisponivelCentavos;
    const aviso=resumo.proximaEntradaMes && falta>0
      ? "Podem faltar "+formatarCentavos(falta)+" antes da próxima entrada prevista. Confira os vencimentos." : avisoInicio(resumo);
    if (sinais && sinais.reajuste>0) dicas.push({tipo:"atenta",titulo:t.analise,texto:"Os reajustes das assinaturas somam "+formatarCentavos(sinais.reajuste)+" a mais por mês. Revise as cobranças.",acao:planejamento});
    if (sinais && resumo.mes.entradasCentavos>0 && sinais.faturasMes>=resumo.mes.entradasCentavos*0.4)
      dicas.push({tipo:"preocupada",titulo:t.alerta,texto:"As faturas equivalem a "+Math.round(sinais.faturasMes*100/resumo.mes.entradasCentavos)+"% das entradas do mês. Confira antes de parcelar.",acao:{nome:t.verCartao,destino:"/cartoes"}});
    if (sinais && sinais.maiorAssinatura>0 && !sinais.reajuste)
      dicas.push({tipo:"pensando",titulo:t.analise,texto:"Sua maior assinatura custa "+formatarCentavos(sinais.maiorAssinatura)+" por mês. Se não a usa, cancelar evitaria até "+formatarCentavos(12*sinais.maiorAssinatura)+" em 12 meses.",acao:planejamento});
    if(aviso) dicas.unshift({tipo:"preocupada",titulo:t.alerta,texto:aviso,acao:planejamento});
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

// Assinatura da dica por conta e família. Sem texto financeiro no armazenamento.
const sinalizadas = new Map<string, string>();

export function DicaDaCaju(contexto: Contexto) {
  const dicas = useDicas(contexto);
  const modo = useFrequenciaDaCaju();
  const { pathname } = useLocation();
  const { familia } = useFamiliaAtual();
  const uid = useUsuarioAtual().data?.uid;
  const [dica,...outras] = dicas;
  const guiando = useGuiaAtivo();
  if (guiando || !dica) return null;
  const tela = "caju-dica-v2:"+uid+":"+familia.id+":"+(pathname.split("/")[1] || "inicio");
  const sinal = !uid || modo === "manual" || (modo === "contexto" && dica.tipo === "oi")
    ? "" : JSON.stringify([dica,...outras]);
  return <DicaNoCabecalho key={tela + sinal} tela={tela} sinal={sinal} dica={dica} outras={outras} />;
}

function DicaNoCabecalho({ tela, sinal, dica, outras }: { outras:Dica[]; tela: string; sinal: string; dica: Dica }) {
  const t = useTextos().caju;
  const [aberta, mudar] = useState(false);
  const diaria=useFrequenciaDaCaju()==="diaria";
  const {familia}=useFamiliaAtual();
  const hoje=obterHojeNoFuso({fuso:familia.fuso});
  const limite=tela.slice(0,tela.lastIndexOf(":"))+":dia";
  const [brilho, destacar] = useState(false);
  const [alvos, posicionar] = useState<{ icone: HTMLElement; painel: HTMLElement } | null>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const rota = useLocation().pathname.split("/")[1] ?? "";
  const ajuda = t.explicacoes[rota === "planejamento" ? "plano" : rota];
  const acao = dica.acao;

  useLayoutEffect(() => {
    const icone = document.getElementById("cantinho-caju");
    const painel = document.getElementById("espaco-dica-caju");
    if (icone && painel) posicionar({ icone, painel });
  }, []);

  useEffect(() => {
    if (!sinal || !alvos || !crypto.subtle) return;
    let ativo=true;
    let timer:number|undefined;
    void crypto.subtle.digest("SHA-256",new TextEncoder().encode(tela+sinal)).then(bytes=>{
      if(!ativo) return;
      const id=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("");
      if(sinalizadas.get(tela)===id) return;
      try { if(localStorage.getItem(tela)===id) return; } catch { /* sessão local */ }
      if(diaria){
        if(sinalizadas.get(limite)===hoje) return;
        try{if(localStorage.getItem(limite)===hoje)return;localStorage.setItem(limite,hoje)}catch{/* sessão */}
        sinalizadas.set(limite,hoje);
      }
      sinalizadas.set(tela,id);
      try { localStorage.setItem(tela,id); } catch { /* sessão local */ }
      destacar(true);
      timer=window.setTimeout(()=>destacar(false),1800);
    }).catch(()=>destacar(false));
    return ()=>{ativo=false;window.clearTimeout(timer)};
  }, [sinal,tela,alvos,diaria,hoje,limite]);

  function fechar() {
    mudar(false);
    botao.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (!aberta || !alvos) return;
    alvos.painel.scrollIntoView({ block: "start" });
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) fechar();
    }
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberta, alvos]);

  if (!alvos) return null;
  return <>
    {createPortal(
      <button ref={botao} id="abrir-dica-caju" type="button"
        className={brilho ? "atalho-caju caju-sinal" : "atalho-caju"}
        aria-label={aberta ? t.fechar : t.abrir} title={aberta ? t.fechar : t.abrir}
        aria-expanded={aberta} aria-controls={aberta ? "dica-caju" : undefined}
        onClick={() => {
          if (aberta) return fechar();
          destacar(false);
          mudar(true);
        }}>
        <IconeCaju classe="h-9 w-9" />
        {brilho && <Icone nome="ideia" tamanho={18} />}
      </button>, alvos.icone)}
    {aberta && createPortal(
      <aside id="dica-caju" aria-label={t.nome}
        className="caju-dica mx-4 mt-3 flex items-start gap-2 rounded-2xl border border-borda bg-superficie p-3 md:mx-8">
        <ExpressaoDaCaju pequena tipo={dica.tipo} />
        <div className="min-w-0 flex-1 text-sm leading-snug [overflow-wrap:anywhere]">
          <p aria-live="polite"><Fala key={dica.texto} tom={rota==="cartoes"?"cartoes":"dica"}/>{dica.texto}</p>
          {acao && (acao.destino.startsWith("/") ?
            <Link className={classes.linkDeAcao} to={acao.destino}>{acao.nome}</Link> :
            <button type="button" className={classes.linkDeAcao}
              onClick={() => { mudar(false); requestAnimationFrame(() => irPara(acao.destino)); }}>{acao.nome}</button>)}
          {outras.length>0 && <details>
            <summary className="cursor-pointer py-2 font-semibold">Outros avisos ({outras.length})</summary>
            {outras.map((item,i)=><div key={i} className="border-t border-borda py-2">
              <p><Fala/>{item.texto}</p>
              {item.acao && (item.acao.destino.startsWith("/") ?
                <Link className={classes.linkDeAcao} to={item.acao.destino}>{item.acao.nome}</Link> :
                <button type="button" className={classes.linkDeAcao} onClick={()=>{mudar(false);requestAnimationFrame(()=>irPara(item.acao!.destino))}}>{item.acao.nome}</button>)}
            </div>)}
          </details>}
          {ajuda && ajuda !== dica.texto && <details>
            <summary className="cursor-pointer py-3 font-semibold text-destaque-claro">{t.ajuda}</summary>
            <p>{ajuda}</p>
          </details>}
        </div>
        <button type="button" aria-label={t.fechar} onClick={fechar}
          className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-texto-suave hover:bg-superficie-alta">
          <Icone nome="fechar" tamanho={18} />
        </button>
      </aside>, alvos.painel)}
  </>;
}
