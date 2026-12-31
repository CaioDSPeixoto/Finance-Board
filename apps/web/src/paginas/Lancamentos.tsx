import { FolhaDeLancar } from "../componentes/FolhaDeLancar";
import { AporteOpcional } from "../componentes/AporteOpcional";
import { ValorProtegido } from "../componentes/ValorProtegido";
import { formatarCentavos } from "../utilidades/dinheiro";
import { Favoritos } from "../componentes/Atalhos";
import { useLocation } from "react-router";
import { useUsuarioAtual } from "../api/usuario";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Auditoria } from "../componentes/Auditoria";
import { pode, useCategorias, useFaturasDoMes, useLancamentos, useMetas } from "../api/financeiro";
import { NavegacaoMensal } from "../componentes/NavegacaoMensal";
import { LinhaDeFatura } from "../componentes/LinhaDeFatura";
import { LinhaDeLancamento } from "../componentes/LinhaDeLancamento";
import { EsqueletoDeLista, EstadoDeErro, EstadoVazio, Secao } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { obterHojeNoFuso, obterMesDaData } from "../utilidades/datas";

const PADRAO_DE_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

function normalizar(valor: string) {
  return valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function Lancamentos() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const [aporte,abrirAporte]=useState(false);
  const mesAtual = obterMesDaData({ data: obterHojeNoFuso({ fuso: familia.fuso }) });
  const [parametros, atualizar] = useSearchParams();
  const mesDoEndereco = parametros.get("mes");
  const mesValidoDoEndereco = mesDoEndereco && PADRAO_DE_MES.test(mesDoEndereco) ? mesDoEndereco : null;
  const mes = mesValidoDoEndereco ?? mesAtual;
  const uid = useUsuarioAtual().data?.uid;
  const chave = uid ? "filtros:"+uid+":"+familia.id : "";
  const estado = useLocation().state;
  const hoje = obterHojeNoFuso({fuso:familia.fuso});
  let salvo = "";
  try { if(chave && !parametros.toString() && !estado?.busca) salvo = localStorage.getItem(chave) ?? "" } catch { /* opcional */ }
  const filtros = salvo ? new URLSearchParams(salvo) : parametros;
  const prazo = ["atraso","hoje"].find(t=>t===filtros.get("prazo")) ?? "";
  const noPrazo = (data:string) => !prazo || (prazo==="hoje" ? data===hoje : data<hoje);
  const tipo = ["entrada","despesa","fatura","meta"].find(t=>t===filtros.get("tipo")) ?? "";
  const situacao = ["aberto","quitado"].find(t=>t===filtros.get("situacao")) ?? "";
  function filtrar(campos: Record<string, string>) {
    const novos = new URLSearchParams(filtros);
    for (const [campo,valor] of Object.entries(campos)) {
      if (valor) novos.set(campo,valor);
      else novos.delete(campo);
    }
    if (chave) try {
      const preferencias = new URLSearchParams();
      for (const campo of ["tipo","situacao"]) {
        const valor = novos.get(campo);
        if(valor) preferencias.set(campo,valor);
      }
      if(!novos.has("prazo")) localStorage.setItem(chave,preferencias.toString());
    } catch { /* opcional */ }
    atualizar(novos, {replace:true});
  }
  const setMes = (mes: string) => filtrar({mes,prazo:""});
  const chaveOpcionais="sem-opcionais:"+uid+":"+familia.id;
  const [ocultar,definirOculto]=useState(()=>{
    try{return localStorage.getItem(chaveOpcionais)==="1"}catch{return false}
  });
  const [edicoes,editar]=useState<Record<string,number>>({});
  const mostrarMetas=tipo==="meta" || (!ocultar && (!tipo || tipo==="despesa"));
  const consultar=mostrarMetas && mes===mesAtual && !prazo && situacao!=="quitado";
  const metas=useMetas({familiaId:familia.id,enabled:consultar});
  const lancamentos = useLancamentos({ familiaId: familia.id, mes,enabled:!consultar || !metas.isPending });
  const categorias = useCategorias({ familiaId: familia.id });
  const faturas = useFaturasDoMes({ familiaId: familia.id, mes });
  const [busca, pesquisar] = useState<string>(estado?.familiaId===familia.id ? estado.busca ?? "" : "");
  const termo = normalizar(busca);
  const filtrando = Boolean(termo || tipo || situacao || prazo);
  const aceita = (quitado: boolean) => !situacao || quitado === (situacao === "quitado");
  const nomes = new Map(categorias.data?.map(c => [c.id, c.nome]));
  const filtrados = (lancamentos.data ?? []).filter(l =>
    (l.metaId ? (tipo==="meta" || ((!tipo || tipo==="despesa") && (!ocultar || l.quitado))) : (!tipo || l.tipo === tipo)) && aceita(l.quitado) && noPrazo(l.vencimento) &&
    normalizar([l.metaId?"meta":"",l.titulo, l.observacao, nomes.get(l.categoriaId ?? "")].join(" ")).includes(termo));
  const contasDoCartao = (faturas.data ?? []).filter(f =>
    (!tipo || tipo === "fatura") && aceita(f.abertoCentavos <= 0) && noPrazo(f.vencimento) &&
    normalizar(textos.cartoes.faturaDe(f.cartaoNome) + " cartao").includes(termo));
  const opcionais=consultar?(metas.data??[]).flatMap(meta=>{
    const plano=meta.plano;
    if(!plano || plano.mes!==mes || meta.prazoMes || meta.situacao!=="ativa" || !meta.faltaCentavos ||
        !normalizar("meta "+meta.nome).includes(termo)) return [];
    const restante=Math.min(meta.faltaCentavos,Math.max(0,plano.sugestaoCentavos-plano.guardadoNoMesCentavos));

    const chave=mes+meta.id+":"+plano.guardadoNoMesCentavos;
    return [{meta,chave,restante,valor:edicoes[chave]??restante}];
  }):[];
  const total = filtrados.length + contasDoCartao.length + opcionais.length;
  const emAberto = filtrados.filter((lancamento) => !lancamento.quitado);
  const aPagar=emAberto.reduce((s,l)=>s+(l.tipo==="despesa" && !l.metaId?l.abertoCentavos:0),0)
    +contasDoCartao.reduce((s,f)=>s+Math.max(0,f.abertoCentavos),0);
  const aGuardar=emAberto.reduce((s,l)=>s+(l.metaId?l.abertoCentavos:0),0)
    +opcionais.reduce((s,o)=>s+o.restante,0);
  const quitados = filtrados.filter((lancamento) => lancamento.quitado);
  return (
    <main className={classes.pagina}>
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className={classes.tituloDaPagina}>{textos.lancamentos.titulo}</h1>
          {mes===mesAtual && pode(familia,"pagar") && <button className={classes.botaoSecundario} onClick={()=>abrirAporte(true)}>Guardei</button>}
        </div>
        {aporte && <FolhaDeLancar key={familia.id} aporte rapido aoFechar={()=>abrirAporte(false)}/>}
        <Favoritos/>
        <NavegacaoMensal guia mes={mes} mesAtual={mesAtual} setMes={setMes}/>
      </header>
      <div className="flex flex-wrap gap-2">
        {["hoje","atraso"].map(v=><button key={v} aria-pressed={prazo===v}
          className={classes.chip+" min-h-11 "+(prazo===v?classes.chipAtivo:classes.chipInativo)}
          onClick={()=>filtrar({prazo: prazo===v?"":v,situacao: prazo===v?"":"aberto"})}>
          {v==="hoje"?"Vencem hoje":"Em atraso"} · {mes.slice(5)}/{mes.slice(0,4)}
        </button>)}
      </div>
      <div className="grid gap-2 grid-cols-2">
        <input type="search" className={classes.campo + " col-span-2"} aria-label={textos.operacoes.pesquisar} placeholder="Descrição, categoria ou cartão" value={busca} onChange={e => pesquisar(e.target.value)} />
        <select className={classes.selecao} aria-label="Tipo" value={tipo} onChange={e => filtrar({tipo:e.target.value})}>
          <option value="">Todos os tipos</option><option value="despesa">{textos.geral.gasto}</option><option value="entrada">{textos.geral.entrada}</option>
          <option value="meta">Metas</option>
          <option value="fatura">{textos.lancamentos.faturas}</option>
        </select>
        <select className={classes.selecao} aria-label="Situação" value={situacao} onChange={e => filtrar({situacao:e.target.value,prazo:""})}>
          <option value="">Todas</option>
          <option value="aberto">Em aberto</option>
          <option value="quitado">Quitados</option>
        </select>
        {filtrando && <div className="col-span-2 flex items-center justify-between gap-2 text-sm">
          <span role="status">{lancamentos.isSuccess && faturas.isSuccess && (!termo || categorias.isSuccess) &&
            (total === 0 ? "Nenhum resultado" : total === 1 ? "1 resultado" : total + " resultados")}</span>
          <button type="button" className={classes.linkDeAcao} onClick={() => { pesquisar(""); filtrar({tipo:"",situacao:"",prazo:""}); }}>Limpar filtros</button>
        </div>}
      </div>
      {tipo!=="entrada" && tipo!=="fatura" && situacao!=="quitado" && <>
        {tipo!=="meta" && <label className="inline-flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={ocultar} onChange={e=>{
            const valor=e.target.checked;
            definirOculto(valor);editar({});
            try {localStorage.setItem(chaveOpcionais,valor?"1":"0")} catch { /* preferência da sessão */ }
          }}/> Não mostrar opcionais
        </label>}
        {consultar && metas.isError && <button className={classes.botaoSecundario} onClick={()=>void metas.refetch()}>Recarregar metas para calcular o total</button>}
      </>}
      {tipo!=="entrada" && situacao!=="quitado" && lancamentos.isSuccess && faturas.isSuccess && (!consultar || metas.isSuccess) &&
        <section className={classes.cartaoCompacto+" grid gap-1 text-sm"} aria-label="Resumo dos lançamentos em aberto">
          <div className="flex flex-wrap justify-between gap-2 font-bold">
            <span>{tipo==="meta"?"A guardar":aGuardar?"A pagar e guardar":"A pagar"}{filtrando?" · filtrado":""}</span>
            <ValorProtegido>{formatarCentavos(aPagar+aGuardar)}</ValorProtegido>
          </div>
          {aGuardar>0 && tipo!=="meta" && <p className={classes.ajudaDoCampo}><ValorProtegido>{formatarCentavos(aPagar)} em contas e faturas + {formatarCentavos(aGuardar)} em metas opcionais.</ValorProtegido></p>}
        </section>}
      {faturas.isPending && <EsqueletoDeLista linhas={1} />}
      {faturas.isError && <EstadoDeErro mensagem={textos.lancamentos.faturas + " — " + faturas.error.message} aoTentarDeNovo={() => void faturas.refetch()} />}
      {categorias.isError && <EstadoDeErro mensagem={categorias.error.message} aoTentarDeNovo={() => void categorias.refetch()} />}
      {contasDoCartao.length > 0 && (
        <Secao titulo={textos.lancamentos.faturas}>
          <ul className="flex flex-col gap-2">
            {contasDoCartao.map((fatura) => (
              <LinhaDeFatura key={fatura.id} fatura={fatura} />
            ))}
          </ul>
        </Secao>
      )}
      {lancamentos.isPending && <EsqueletoDeLista linhas={4} />}
      {lancamentos.isError && (
        <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(lancamentos.error.message)} aoTentarDeNovo={() => void lancamentos.refetch()} />
      )}
      {lancamentos.data && (
        <>
          {(!filtrando || emAberto.length > 0 || opcionais.length>0) && <Secao titulo={textos.lancamentos.emAberto}>
            {emAberto.length === 0 && !opcionais.length ? (
              <EstadoVazio icone="confirmar" titulo={textos.lancamentos.nadaEmAberto} texto={textos.lancamentos.nadaEmAbertoDetalhe} />
            ) : (
              <ul className="flex flex-col gap-2">
                {opcionais.map(({meta,chave,valor,restante})=><AporteOpcional key={chave} meta={meta} restante={restante} valor={valor} hoje={hoje}
                  alterar={n=>editar(anteriores=>{
                    const novos={...anteriores};
                    if(n===null) delete novos[chave];else novos[chave]=n;
                    return novos;
                  })}/>)}
                {emAberto.map((lancamento) => (
                  <LinhaDeLancamento key={lancamento.id} lancamento={lancamento} categorias={categorias.data ?? []} />
                ))}
              </ul>
            )}
          </Secao>}
          {(!filtrando || quitados.length > 0) && <Secao titulo={textos.lancamentos.pagosERecebidos}>
            {quitados.length === 0 ? (
              <EstadoVazio icone="vazio" titulo={textos.lancamentos.nadaPago} />
            ) : (
              <ul className="flex flex-col gap-2">
                {quitados.map((lancamento) => (
                  <LinhaDeLancamento key={lancamento.id} lancamento={lancamento} categorias={categorias.data ?? []} />
                ))}
              </ul>
            )}
          </Secao>}
        </>
      )}
      <Auditoria key={familia.id} />
    </main>
  );
}
