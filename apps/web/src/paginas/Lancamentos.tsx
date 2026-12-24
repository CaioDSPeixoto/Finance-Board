import { useState, type ReactNode } from "react";
import { useCategorias, useLancamentos } from "../api/financeiro";
import { Icone } from "../componentes/Icone";
import { LinhaDeLancamento } from "../componentes/LinhaDeLancamento";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { deslocarMes, formatarNomeDoMes, obterHojeNoFuso, obterMesDaData } from "../utilidades/datas";

export function Lancamentos() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const [mes, setMes] = useState(() => obterMesDaData({ data: obterHojeNoFuso({ fuso: familia.fuso }) }));
  const lancamentos = useLancamentos({ familiaId: familia.id, mes });
  const categorias = useCategorias({ familiaId: familia.id });
  const emAberto = (lancamentos.data ?? []).filter((lancamento) => !lancamento.quitado);
  const quitados = (lancamentos.data ?? []).filter((lancamento) => lancamento.quitado);
  return (
    <main className={classes.pagina}>
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMes(deslocarMes({ mes, deslocamento: -1 }))}
          aria-label={textos.lancamentos.mesAnterior}
          className="flex w-11 items-center justify-center rounded-full bg-superficie"
        >
          <Icone nome="voltar" />
        </button>
        <h1 className="text-lg font-bold capitalize">{formatarNomeDoMes({ mes })}</h1>
        <button
          type="button"
          onClick={() => setMes(deslocarMes({ mes, deslocamento: 1 }))}
          aria-label={textos.lancamentos.proximoMes}
          className="flex w-11 items-center justify-center rounded-full bg-superficie"
        >
          <Icone nome="seguir" />
        </button>
      </header>
      {lancamentos.isPending && <p className={classes.textoSuave}>{textos.geral.carregando}</p>}
      {lancamentos.isError && <p className={classes.alertaDeErro}>{textos.geral.naoFoiPossivelCarregar(lancamentos.error.message)}</p>}
      {lancamentos.data && (
        <>
          <Secao titulo={textos.lancamentos.emAberto} vazio={textos.lancamentos.nadaEmAberto}>
            {emAberto.map((lancamento) => (
              <LinhaDeLancamento key={lancamento.id} lancamento={lancamento} categorias={categorias.data ?? []} />
            ))}
          </Secao>
          <Secao titulo={textos.lancamentos.pagosERecebidos} vazio={textos.lancamentos.nadaPago}>
            {quitados.map((lancamento) => (
              <LinhaDeLancamento key={lancamento.id} lancamento={lancamento} categorias={categorias.data ?? []} />
            ))}
          </Secao>
        </>
      )}
    </main>
  );
}

function Secao({ titulo, vazio, children }: { titulo: string; vazio: string; children: ReactNode[] }) {
  return (
    <section>
      <h2 className={classes.tituloDaSecao}>{titulo}</h2>
      {children.length === 0 ? <p className={classes.textoSuave}>{vazio}</p> : <ul className="flex flex-col gap-2">{children}</ul>}
    </section>
  );
}
