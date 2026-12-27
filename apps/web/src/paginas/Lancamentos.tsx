import { useState } from "react";
import { useSearchParams } from "react-router";
import { Auditoria } from "../componentes/Auditoria";
import { useCategorias, useFaturasDoMes, useLancamentos } from "../api/financeiro";
import { Icone } from "../componentes/Icone";
import { LinhaDeFatura } from "../componentes/LinhaDeFatura";
import { LinhaDeLancamento } from "../componentes/LinhaDeLancamento";
import { EsqueletoDeLista, EstadoDeErro, EstadoVazio, Secao } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { deslocarMes, formatarNomeDoMes, obterHojeNoFuso, obterMesDaData } from "../utilidades/datas";

const PADRAO_DE_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

function normalizar(valor: string) {
  return valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function Lancamentos() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const mesAtual = obterMesDaData({ data: obterHojeNoFuso({ fuso: familia.fuso }) });
  const [parametros, atualizar] = useSearchParams();
  const mesDoEndereco = parametros.get("mes");
  const mesValidoDoEndereco = mesDoEndereco && PADRAO_DE_MES.test(mesDoEndereco) ? mesDoEndereco : null;
  const mes = mesValidoDoEndereco ?? mesAtual;
  const tipo = ["entrada","despesa","fatura"].find(t=>t===parametros.get("tipo")) ?? "";
  const situacao = ["aberto","quitado"].find(t=>t===parametros.get("situacao")) ?? "";
  function filtrar(campos: Record<string, string>) {
    const novos = new URLSearchParams(parametros);
    for (const [campo,valor] of Object.entries(campos)) {
      if (valor) novos.set(campo,valor);
      else novos.delete(campo);
    }
    atualizar(novos, {replace:true});
  }
  const setMes = (mes: string) => filtrar({mes});
  const lancamentos = useLancamentos({ familiaId: familia.id, mes });
  const categorias = useCategorias({ familiaId: familia.id });
  const faturas = useFaturasDoMes({ familiaId: familia.id, mes });
  const [busca, pesquisar] = useState("");
  const termo = normalizar(busca);
  const filtrando = Boolean(termo || tipo || situacao);
  const aceita = (quitado: boolean) => !situacao || quitado === (situacao === "quitado");
  const nomes = new Map(categorias.data?.map(c => [c.id, c.nome]));
  const filtrados = (lancamentos.data ?? []).filter(l =>
    (!tipo || l.tipo === tipo) && aceita(l.quitado) &&
    normalizar([l.titulo, l.observacao, nomes.get(l.categoriaId ?? "")].join(" ")).includes(termo));
  const contasDoCartao = (faturas.data ?? []).filter(f =>
    (!tipo || tipo === "fatura") && aceita(f.abertoCentavos <= 0) &&
    normalizar(textos.cartoes.faturaDe(f.cartaoNome) + " cartao").includes(termo));
  const total = filtrados.length + contasDoCartao.length;
  const emAberto = filtrados.filter((lancamento) => !lancamento.quitado);
  const quitados = filtrados.filter((lancamento) => lancamento.quitado);
  return (
    <main className={classes.pagina}>
      <header className="flex flex-col gap-4">
        <h1 className={classes.tituloDaPagina}>{textos.lancamentos.titulo}</h1>
        <div data-guia="mes" className={`${classes.cartaoFino} flex items-center justify-between gap-2`}>
          <button type="button" onClick={() => setMes(deslocarMes({ mes, deslocamento: -1 }))} aria-label={textos.lancamentos.mesAnterior} className={classes.botaoDeIcone}>
            <Icone nome="voltar" />
          </button>
          <span className="flex flex-col items-center">
            <span className="font-semibold first-letter:uppercase">{formatarNomeDoMes({ mes })}</span>
            {mes !== mesAtual && (
              <button type="button" onClick={() => setMes(mesAtual)} className={classes.linkDeAcao}>
                {textos.lancamentos.voltarParaEsteMes}
              </button>
            )}
          </span>
          <button type="button" onClick={() => setMes(deslocarMes({ mes, deslocamento: 1 }))} aria-label={textos.lancamentos.proximoMes} className={classes.botaoDeIcone}>
            <Icone nome="seguir" />
          </button>
        </div>
      </header>
      <div className="grid gap-2 grid-cols-2">
        <input type="search" className={classes.campo + " col-span-2"} aria-label={textos.operacoes.pesquisar} placeholder="Descrição, categoria ou cartão" value={busca} onChange={e => pesquisar(e.target.value)} />
        <select className={classes.selecao} aria-label="Tipo" value={tipo} onChange={e => filtrar({tipo:e.target.value})}>
          <option value="">Todos os tipos</option><option value="despesa">{textos.geral.gasto}</option><option value="entrada">{textos.geral.entrada}</option>
          <option value="fatura">{textos.lancamentos.faturas}</option>
        </select>
        <select className={classes.selecao} aria-label="Situação" value={situacao} onChange={e => filtrar({situacao:e.target.value})}>
          <option value="">Todas</option>
          <option value="aberto">Em aberto</option>
          <option value="quitado">Quitados</option>
        </select>
        {filtrando && <div className="col-span-2 flex items-center justify-between gap-2 text-sm">
          <span role="status">{lancamentos.isSuccess && faturas.isSuccess && (!termo || categorias.isSuccess) &&
            (total === 0 ? "Nenhum resultado" : total === 1 ? "1 resultado" : total + " resultados")}</span>
          <button type="button" className={classes.linkDeAcao} onClick={() => { pesquisar(""); filtrar({tipo:"",situacao:""}); }}>Limpar filtros</button>
        </div>}
      </div>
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
          {(!filtrando || emAberto.length > 0) && <Secao titulo={textos.lancamentos.emAberto}>
            {emAberto.length === 0 ? (
              <EstadoVazio icone="confirmar" titulo={textos.lancamentos.nadaEmAberto} texto={textos.lancamentos.nadaEmAbertoDetalhe} />
            ) : (
              <ul className="flex flex-col gap-2">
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
