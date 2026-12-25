import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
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
  const emAberto = (lancamentos.data ?? []).filter((lancamento) => !lancamento.quitado);
  const quitados = (lancamentos.data ?? []).filter((lancamento) => lancamento.quitado);
  return (
    <main className={classes.pagina}>
      <header className="flex flex-col gap-4">
        <h1 className={classes.tituloDaPagina}>{textos.lancamentos.titulo}</h1>
        <div className={`${classes.cartaoFino} flex items-center justify-between gap-2`}>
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
      {(faturas.data?.length ?? 0) > 0 && (
        <Secao titulo={textos.lancamentos.faturas}>
          <ul className="flex flex-col gap-2">
            {faturas.data?.map((fatura) => (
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
