import { Link } from "react-router";
import { useCategorias, useResumo } from "../api/financeiro";
import { Icone } from "../componentes/Icone";
import { LinhaDeFatura } from "../componentes/LinhaDeFatura";
import { LinhaDeLancamento } from "../componentes/LinhaDeLancamento";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarCentavos } from "../utilidades/dinheiro";

export function Inicio() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const resumo = useResumo({ familiaId: familia.id });
  const categorias = useCategorias({ familiaId: familia.id });
  if (resumo.isPending) return <p className={`p-6 ${classes.textoSuave}`}>{textos.geral.carregando}</p>;
  if (resumo.isError) return <p className={`m-4 ${classes.alertaDeErro}`}>{textos.geral.naoFoiPossivelCarregar(resumo.error.message)}</p>;
  const dados = resumo.data;
  return (
    <main className={classes.pagina}>
      <header>
        <p className={classes.subtituloDaPagina}>{familia.nome}</p>
        <h1 className={classes.tituloDaPagina}>{textos.inicio.titulo}</h1>
      </header>
      <Link to="/contas" className={`${classes.cartao} flex items-end justify-between gap-3`}>
        <span>
          <span className={`block ${classes.textoSuave}`}>{textos.inicio.saldo}</span>
          <span className="block text-3xl font-bold">{formatarCentavos(dados.saldoTotalCentavos)}</span>
        </span>
        <span className="flex items-center text-sm text-destaque-claro">
          {textos.inicio.verContas}
          <Icone nome="seguir" tamanho={18} />
        </span>
      </Link>
      <section className="grid grid-cols-3 gap-2">
        <Indicador
          rotulo={textos.inicio.vencidos}
          valor={formatarCentavos(dados.vencidos.totalCentavos)}
          detalhe={textos.inicio.quantidadeDeContas(dados.vencidos.quantidade)}
          alerta={dados.vencidos.quantidade > 0}
        />
        <Indicador rotulo={textos.inicio.aPagarEm7Dias} valor={formatarCentavos(dados.aPagarNosProximosDiasCentavos)} detalhe="" alerta={false} />
        <Indicador rotulo={textos.inicio.aReceberEm7Dias} valor={formatarCentavos(dados.aReceberNosProximosDiasCentavos)} detalhe="" alerta={false} />
      </section>
      <section>
        <h2 className={classes.tituloDaSecao}>{textos.inicio.proximosVencimentos}</h2>
        {dados.proximosVencimentos.length === 0 && dados.faturasAPagar.length === 0 ? (
          <p className={classes.textoSuave}>{textos.inicio.nadaVencendo}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {dados.faturasAPagar.map((fatura) => (
              <LinhaDeFatura key={fatura.id} fatura={fatura} />
            ))}
            {dados.proximosVencimentos.map((lancamento) => (
              <LinhaDeLancamento key={lancamento.id} lancamento={lancamento} categorias={categorias.data ?? []} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function Indicador({ rotulo, valor, detalhe, alerta }: { rotulo: string; valor: string; detalhe: string; alerta: boolean }) {
  return (
    <div className={`rounded-2xl p-3 ${alerta ? "bg-perigo-fundo text-texto-sobre-perigo" : "bg-superficie"}`}>
      <p className={classes.textoPequenoSuave}>{rotulo}</p>
      <p className="font-semibold">{valor}</p>
      {detalhe && <p className={classes.textoPequenoSuave}>{detalhe}</p>}
    </div>
  );
}
