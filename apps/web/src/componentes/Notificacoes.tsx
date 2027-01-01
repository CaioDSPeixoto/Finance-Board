import { Fala, IconeCaju } from "../componentes/Radical";
import { useQuery } from "@tanstack/react-query";
import { useUsuarioAtual } from "../api/usuario";
import { chamarApi } from "../api/cliente";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { useNotificacoes, type Notificacao } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarDataCurta, obterHojeNoFuso, obterMesDaData } from "../utilidades/datas";
import { formatarCentavos } from "../utilidades/dinheiro";
import { guardarNotificacoesVistas, lerNotificacoesVistas } from "../utilidades/notificacoesVistas";
import { Icone, type NomeDoIcone } from "./Icone";
import { ValorProtegido } from "./ValorProtegido";
import { EstadoDeErro, EsqueletoDeLista, IconeEmCirculo, type TomVisual } from "./Visual";

type AvisoChamado = {id:string;versao:number;tipo:"criar"|"responder"|"reabrir";data:string};
const tituloAviso = {criar:"Novo chamado",responder:"Nova resposta",reabrir:"Chamado reaberto"};
const chaveAviso=(a:AvisoChamado)=>a.id+"."+a.versao;
function lerAvisos(chave:string){
  try { return new Set((localStorage.getItem(chave)??"").split(",")) }
  catch { return new Set<string>() }
}

type TipoDeNotificacao = Notificacao["tipo"];

const VISUAL_DO_TIPO: Record<TipoDeNotificacao, { icone: NomeDoIcone; tom: TomVisual }> = {
  comemoracao: { icone:"calendario", tom:"neutro" },
  contaAtrasada: { icone: "alerta", tom: "perigo" },
  faturaAtrasada: { icone: "cartoes", tom: "perigo" },
  tetoMensal: { icone: "grafico", tom: "aviso" },
  limiteAlto: { icone: "grafico", tom: "aviso" },
  contaVencendo: { icone: "calendario", tom: "aviso" },
  faturaVencendo: { icone: "cartoes", tom: "aviso" },
  lancamentoAdiado: { icone: "relogio", tom: "neutro" },
  lancamentoExcluido: { icone: "lixeira", tom: "neutro" },
};

export function SinoDeNotificacoes() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const notificacoes = useNotificacoes({ familiaId: familia.id });
  const [params, atualizar] = useSearchParams();
  const [aberto, setAberto] = useState(false);
  const abrirPorPush = params.get("avisos")==="1";
  const usuario=useUsuarioAtual().data;
  const caixa=usuario?.uid+":"+familia.id;
  const [vistas, setVistas] = useState(() => lerNotificacoesVistas({ familiaId: caixa }));
  const lista = notificacoes.data ?? [];
  const admin=!!usuario?.ehAdministrador;
  const suporte=useQuery({queryKey:["avisosChamados",usuario?.uid],enabled:admin,
    queryFn:()=>chamarApi<AvisoChamado[]>({metodo:"GET",caminho:"/api/chamados/avisos"}),
    staleTime:60000,refetchInterval:180000,refetchOnWindowFocus:true});
  const avisos=admin?(suporte.data??[]):[];
  const chave="avisosChamados:"+usuario?.uid;
  const [lidos,marcar]=useState(()=>lerAvisos(chave));
  useEffect(()=>marcar(lerAvisos(chave)),[chave]);
  function ler(financeiros:string[], chamados:string[]){
    const ids = [...new Set([...vistas,...financeiros])].slice(-500);
    const tickets = [...new Set([...lidos,...chamados])].slice(-500);
    setVistas(new Set(ids));
    marcar(new Set(tickets));
    try {
      guardarNotificacoesVistas({familiaId:caixa,ids});
      if(admin) localStorage.setItem(chave,tickets.join(","));
    } catch { /* Mantém a leitura durante esta sessão. */ }
  }
  const naoVistas = avisos.filter(a=>!lidos.has(chaveAviso(a))).length + lista.filter((notificacao) => !vistas.has(notificacao.id)).length;

  useEffect(() => {
    setVistas(lerNotificacoesVistas({ familiaId: caixa }));
  }, [caixa]);

  useEffect(()=>{
    if (!abrirPorPush || notificacoes.isPending) return;
    abrir();
    const novos = new URLSearchParams(params);
    novos.delete("avisos");
    atualizar(novos,{replace:true});
  },[abrirPorPush,notificacoes.isPending]);

  function abrir() {
    setAberto(true);
    if(admin) void suporte.refetch();

  }

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        aria-label={naoVistas > 0 ? textos.notificacoes.abrirComNovas(naoVistas) : textos.notificacoes.titulo}
        className={`${classes.botaoDeIcone} relative`}
      >
        <Icone nome="sino" />
        {naoVistas > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-perigo-forte px-1 text-[11px] font-bold text-texto-sobre-perigo">
            {naoVistas > 9 ? textos.notificacoes.maisDeNove : naoVistas}
          </span>
        )}
      </button>
      {aberto && <PainelDeNotificacoes ler={ler} vistas={vistas} lidos={lidos} avisos={avisos} erroSuporte={admin && suporte.isError} consulta={notificacoes} aoFechar={() => setAberto(false)} />}
    </>
  );
}

function PainelDeNotificacoes({ ler, vistas, lidos, avisos:todosAvisos, erroSuporte, consulta, aoFechar }: { ler:(f:string[],c:string[])=>void;vistas:Set<string>;lidos:Set<string>; avisos:AvisoChamado[];erroSuporte:boolean;consulta: ReturnType<typeof useNotificacoes>; aoFechar: () => void }) {
  const textos = useTextos();
  const janela = useRef<HTMLDialogElement>(null);
  const [historico, mostrar] = useState(false);
  const itens = consulta.data??[];
  const novas=itens.filter(n=>!vistas.has(n.id));
  const pendentes=todosAvisos.filter(a=>!lidos.has(chaveAviso(a)));
  const avisos=historico?todosAvisos:pendentes;
  const lista=historico?itens:novas;
  const total=novas.length+pendentes.length;

  useEffect(() => {
    const elemento = janela.current;
    elemento?.showModal();
    const rolagemAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = rolagemAnterior;
      elemento?.close();
    };
  }, []);

  function aoClicarNoFundo(evento: MouseEvent<HTMLDialogElement>) {
    if (evento.target === janela.current) aoFechar();
  }

  return (
    <dialog
      ref={janela}
      aria-label={textos.notificacoes.titulo}
      onCancel={(evento) => {
        evento.preventDefault();
        aoFechar();
      }}
      onClick={aoClicarNoFundo}
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border border-borda bg-fundo p-0 text-texto backdrop:bg-sobreposicao md:ml-auto md:mr-[max(2rem,calc(50vw-30rem))] md:mt-16 md:max-w-md md:rounded-3xl"
    >
      <div className="flex flex-col gap-4 p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{textos.notificacoes.titulo}</h2>
          <button type="button" onClick={aoFechar} aria-label={textos.geral.fechar} className={classes.botaoDeIcone}>
            <Icone nome="fechar" />
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {total>0 && <button className={classes.botaoPrimario} onClick={()=>{ler(novas.map(n=>n.id),pendentes.map(chaveAviso));mostrar(false)}}>Marcar todas como lidas</button>}
          {itens.length+todosAvisos.length>total && <button className={classes.botaoSecundario} onClick={()=>mostrar(!historico)}>{historico?"Só não lidas":"Mostrar também as lidas"}</button>}
        </div>
        {consulta.data && !historico && total===0 && <p role="status"><Fala tom="feito"/>Nenhuma notificação nova.</p>}
        <Link className={classes.linkDeAcao} to="/configuracoes#push" onClick={aoFechar}>Configurar avisos neste aparelho</Link>
        {erroSuporte && <p role="alert">Não foi possível verificar os chamados.</p>}
        {avisos.length>0 && <section className="grid gap-2">
          <h3 className="font-semibold">Chamados pendentes · Administração</h3>
          {avisos.map(a=><Link key={a.id} className={classes.cartaoCompacto} onClick={()=>{ler([],[chaveAviso(a)]);aoFechar()}}
            to={"/admin/chamados?chamado="+a.id}>{tituloAviso[a.tipo]} #{a.id.slice(-6)}
            <span className={"block "+classes.textoPequenoSuave}>{new Date(a.data).toLocaleString("pt-BR")}</span>
          </Link>)}
        </section>}
        {avisos.length>0 && <h3 className="font-semibold">Avisos financeiros</h3>}
        {consulta.isPending && <EsqueletoDeLista linhas={2} />}
        {consulta.isError && <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(consulta.error.message)} aoTentarDeNovo={() => void consulta.refetch()} />}
        {lista.length > 0 && (
          <ul className={classes.listaAgrupada}>
            {lista.map((notificacao) => (
              <ItemDeNotificacao key={notificacao.id} notificacao={notificacao} aoAbrir={()=>{ler([notificacao.id],[]);aoFechar()}} />
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}

function ItemDeNotificacao({ notificacao, aoAbrir }: { notificacao: Notificacao; aoAbrir: () => void }) {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const hoje = obterHojeNoFuso({ fuso: familia.fuso });
  const visual = VISUAL_DO_TIPO[notificacao.tipo];
  const data = formatarDataCurta({ data: notificacao.data });
  const valor = formatarCentavos(notificacao.valorCentavos);
  const destino = notificacao.tipo==="comemoracao" ? "/" : notificacao.tipo === "tetoMensal" && !notificacao.cartaoId ? "/cartoes" : notificacao.cartaoId
    ? `/cartoes/${notificacao.cartaoId}${notificacao.mes ? `?mes=${notificacao.mes}` : ""}`
    : `/lancamentos?mes=${obterMesDaData({ data: notificacao.data })}`;
  const { titulo, detalhe } = montarTexto({ notificacao, textos, hoje, data, valor });
  return (
    <li>
      <Link to={destino} onClick={aoAbrir} className={classes.linhaClicavel}>
        {notificacao.tipo==="comemoracao"?<IconeCaju classe="w-10" arte="trofeu"/>:<IconeEmCirculo icone={visual.icone} tom={visual.tom} tamanho="pequeno" />}
        <span className="min-w-0 flex-1">
          <span className="block font-medium"><ValorProtegido>{titulo}</ValorProtegido></span>
          <span className={`block ${classes.textoPequenoSuave}`}><ValorProtegido><Fala tom={notificacao.tipo==="comemoracao"?"festa":"lembrete"}/>{detalhe}</ValorProtegido></span>
          {notificacao.humor && <span className="mt-1 block text-xs">{notificacao.humor}</span>}
        </span>
        <span className="text-texto-apagado">
          <Icone nome="seguir" tamanho={18} />
        </span>
      </Link>
    </li>
  );
}

function montarTexto({
  notificacao,
  textos,
  hoje,
  data,
  valor,
}: {
  notificacao: Notificacao;
  textos: ReturnType<typeof useTextos>;
  hoje: string;
  data: string;
  valor: string;
}): { titulo: string; detalhe: string } {
  const venceHoje = notificacao.data === hoje;
  switch (notificacao.tipo) {
    case "comemoracao": return {titulo:"Uma mensagem da Caju",detalhe:notificacao.titulo};
    case "lancamentoAdiado":
      return { titulo: textos.notificacoes.lancamentoAdiado({ conta: notificacao.titulo }), detalhe: textos.notificacoes.adiadoPara({ data, valor }) };
    case "lancamentoExcluido":
      return { titulo: textos.notificacoes.lancamentoExcluido({ conta: notificacao.titulo }), detalhe: textos.notificacoes.excluidoDe({ data, valor }) };
    case "contaAtrasada":
      return { titulo: textos.notificacoes.contaAtrasada({ conta: notificacao.titulo }), detalhe: textos.notificacoes.venceuEm({ data, valor }) };
    case "contaVencendo":
      return {
        titulo: textos.notificacoes.contaVencendo({ conta: notificacao.titulo }),
        detalhe: venceHoje ? textos.notificacoes.venceHoje({ valor }) : textos.notificacoes.venceEm({ data, valor }),
      };
    case "faturaAtrasada":
      return { titulo: textos.notificacoes.faturaAtrasada({ cartao: notificacao.titulo }), detalhe: textos.notificacoes.venceuEm({ data, valor }) };
    case "faturaVencendo":
      return {
        titulo: textos.notificacoes.faturaVencendo({ cartao: notificacao.titulo }),
        detalhe: venceHoje ? textos.notificacoes.venceHoje({ valor }) : textos.notificacoes.venceEm({ data, valor }),
      };
    case "tetoMensal":
      return { titulo: textos.gestao.limite + " · " + (notificacao.titulo || textos.gestao.geral),
        detalhe: valor + " · " + notificacao.percentualDoLimite + "% " + textos.gestao.teto.toLowerCase() };
    case "limiteAlto":
      return {
        titulo: textos.notificacoes.limiteAlto({ cartao: notificacao.titulo, percentual: notificacao.percentualDoLimite ?? 0 }),
        detalhe: textos.notificacoes.disponivel({ valor }),
      };
  }
}
