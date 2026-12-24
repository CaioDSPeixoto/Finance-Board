import { useState } from "react";
import { Link } from "react-router";
import { useFamilias, useMembros } from "../api/financeiro";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { CampoDeCodigoDeConvite } from "../componentes/CampoDeCodigoDeConvite";
import { Icone } from "../componentes/Icone";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { CriarFamilia } from "./CriarFamilia";

export function Familia() {
  const textos = useTextos();
  const { familia, escolherFamilia, mostrarAviso } = useFamiliaAtual();
  const familias = useFamilias();
  const membros = useMembros({ familiaId: familia.id });
  const [criandoNova, setCriandoNova] = useState(false);
  const [usandoCodigo, setUsandoCodigo] = useState(false);
  const outrasFamilias = (familias.data ?? []).filter((item) => item.id !== familia.id);

  if (criandoNova) {
    return (
      <CriarFamilia
        aoCriar={(criada) => {
          escolherFamilia(criada.id);
          setCriandoNova(false);
          mostrarAviso({ texto: textos.familia.familiaCriada(criada.nome) });
        }}
      />
    );
  }

  return (
    <main className={classes.pagina}>
      <CabecalhoDeSubpagina titulo={textos.familia.titulo} />

      <section>
        <h2 className={classes.tituloDaSecao}>{textos.familia.atual}</h2>
        <Link to="/familia/configurar" className={`${classes.cartao} flex items-center justify-between gap-3`}>
          <span className="min-w-0">
            <span className="block truncate text-lg font-semibold">{familia.nome}</span>
            <span className={`block ${classes.textoPequenoSuave}`}>
              {textos.papeis[familia.papel]}
              {membros.data && `${textos.formato.separador}${textos.familia.quantidadeDeMembros(membros.data.length)}`}
            </span>
          </span>
          <span className="flex shrink-0 items-center text-sm text-destaque-claro">
            {textos.familia.configurar}
            <Icone nome="seguir" tamanho={18} />
          </span>
        </Link>
      </section>

      {outrasFamilias.length > 0 && (
        <section>
          <h2 className={classes.tituloDaSecao}>{textos.familia.outras}</h2>
          <ul className="flex flex-col gap-2">
            {outrasFamilias.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    escolherFamilia(item.id);
                    mostrarAviso({ texto: textos.familia.trocouPara(item.nome) });
                  }}
                  className={`${classes.itemDeLista} flex w-full items-center justify-between gap-3 p-4 text-left`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{item.nome}</span>
                    <span className={`block ${classes.textoPequenoSuave}`}>{textos.papeis[item.papel]}</span>
                  </span>
                  <span className="shrink-0 text-sm text-destaque-claro">{textos.familia.usar}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <button type="button" onClick={() => setCriandoNova(true)} className={classes.botaoSecundario}>
          {textos.familia.criarNovaFamilia}
        </button>
        {usandoCodigo ? (
          <div className={`${classes.cartao} flex flex-col gap-2`}>
            <p className={classes.textoSuave}>{textos.familia.explicacaoDoCodigo}</p>
            <CampoDeCodigoDeConvite />
          </div>
        ) : (
          <button type="button" onClick={() => setUsandoCodigo(true)} className={classes.botaoSecundario}>
            {textos.familia.entrarComCodigo}
          </button>
        )}
      </section>
    </main>
  );
}
