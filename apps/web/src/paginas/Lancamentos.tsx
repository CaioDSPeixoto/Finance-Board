import { useEffect, useState } from "react";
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

export function Lancamentos() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const mesAtual = obterMesDaData({ data: obterHojeNoFuso({ fuso: familia.fuso }) });
  const [parametros] = useSearchParams();
  const mesDoEndereco = parametros.get("mes");
  const mesValidoDoEndereco = mesDoEndereco && PADRAO_DE_MES.test(mesDoEndereco) ? mesDoEndereco : null;
  const [mes, setMes] = useState(mesValidoDoEndereco ?? mesAtual);
  useEffect(() => {
    if (mesValidoDoEndereco) setMes(mesValidoDoEndereco);
  }, [mesValidoDoEndereco]);
  const lancamentos = useLancamentos({ familiaId: familia.id, mes });
  const categorias = useCategorias({ familiaId: familia.id });
  const faturas = useFaturasDoMes({ familiaId: familia.id, mes });
  const [busca, pesquisar] = useState("");
  const [tipo, mudarTipo] = useState("");
  const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const filtrados = (lancamentos.data ?? []).filter(l => (!tipo || l.tipo === tipo) &&
    normalizar([l.titulo,l.observacao,categorias.data?.find(c => c.id === l.categoriaId)?.nome].join(" ")).includes(normalizar(busca.trim())));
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
      {faturas.isPending && <EsqueletoDeLista linhas={1} />}
      {faturas.isError && <EstadoDeErro mensagem={textos.lancamentos.faturas + " — " + faturas.error.message} aoTentarDeNovo={() => void faturas.refetch()} />}
      {categorias.isError && <EstadoDeErro mensagem={categorias.error.message} aoTentarDeNovo={() => void categorias.refetch()} />}
      {(faturas.data?.length ?? 0) > 0 && (
        <Secao titulo={textos.lancamentos.faturas}>
          <ul className="flex flex-col gap-2">
            {faturas.data?.map((fatura) => (
              <LinhaDeFatura key={fatura.id} fatura={fatura} />
            ))}
          </ul>
        </Secao>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <input type="search" className={classes.campo} aria-label={textos.operacoes.pesquisar} placeholder={textos.operacoes.pesquisar} value={busca} onChange={e => pesquisar(e.target.value)} />
        <select className={classes.selecao} aria-label={textos.lancamentos.titulo} value={tipo} onChange={e => mudarTipo(e.target.value)}>
          <option value="">{textos.operacoes.todos}</option><option value="despesa">{textos.geral.gasto}</option><option value="entrada">{textos.geral.entrada}</option>
        </select>
      </div>
      <Auditoria key={familia.id} />
      {lancamentos.isPending && <EsqueletoDeLista linhas={4} />}
      {lancamentos.isError && (
        <EstadoDeErro mensagem={textos.geral.naoFoiPossivelCarregar(lancamentos.error.message)} aoTentarDeNovo={() => void lancamentos.refetch()} />
      )}
      {lancamentos.data && (
        <>
          <Secao titulo={textos.lancamentos.emAberto}>
            {emAberto.length === 0 ? (
              <EstadoVazio icone="confirmar" titulo={textos.lancamentos.nadaEmAberto} texto={textos.lancamentos.nadaEmAbertoDetalhe} />
            ) : (
              <ul className="flex flex-col gap-2">
                {emAberto.map((lancamento) => (
                  <LinhaDeLancamento key={lancamento.id} lancamento={lancamento} categorias={categorias.data ?? []} />
                ))}
              </ul>
            )}
          </Secao>
          <Secao titulo={textos.lancamentos.pagosERecebidos}>
            {quitados.length === 0 ? (
              <EstadoVazio icone="vazio" titulo={textos.lancamentos.nadaPago} />
            ) : (
              <ul className="flex flex-col gap-2">
                {quitados.map((lancamento) => (
                  <LinhaDeLancamento key={lancamento.id} lancamento={lancamento} categorias={categorias.data ?? []} />
                ))}
              </ul>
            )}
          </Secao>
        </>
      )}
    </main>
  );
}
