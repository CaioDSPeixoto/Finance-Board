import { useState } from "react";
import { Link } from "react-router";
import { useFamilias, useMembros } from "../api/financeiro";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { CampoDeCodigoDeConvite } from "../componentes/CampoDeCodigoDeConvite";
import { Icone } from "../componentes/Icone";
import { IconeEmCirculo, Secao } from "../componentes/Visual";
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
          escolherFamilia(criada.id, "/comecar");
          setCriandoNova(false);
          mostrarAviso({ texto: textos.familia.familiaCriada(criada.nome) });
        }}
      />
    );
  }

  return (
    <main className={classes.pagina}>
      <CabecalhoDeSubpagina titulo={textos.familia.titulo} />

      <Secao titulo={textos.familia.atual}>
        <Link to="/familia/configurar" className={`${classes.cartaoDestaque} flex items-center gap-3`}>
          <IconeEmCirculo icone="familia" tom="destaque" />
          <span className="min-w-0 flex-1">
            <span className="block break-words text-lg font-semibold">{familia.nome} · #{familia.id.slice(-4)}</span>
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
      </Secao>

      {outrasFamilias.length > 0 && (
        <Secao titulo={textos.familia.outras}>
          <ul className={classes.listaAgrupada}>
            {outrasFamilias.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    escolherFamilia(item.id);
                    if (!item.acessoPendente) mostrarAviso({ texto: textos.familia.trocouPara(item.nome) });
                  }}
                  className={classes.linhaClicavel}
                >
                  <IconeEmCirculo icone="familia" tom="neutro" tamanho="pequeno" />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-medium">{item.acessoPendente ? textos.familia.aguardandoAcesso : item.nome} · #{item.id.slice(-4)}</span>
                    <span className={`block ${classes.textoPequenoSuave}`}>{textos.papeis[item.papel]}</span>
                  </span>
                  <span className="shrink-0 text-sm text-destaque-claro">{textos.familia.usar}</span>
                </button>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      <section className="flex flex-col gap-2">
        <button type="button" onClick={() => setCriandoNova(true)} className={`${classes.botaoSecundario} h-12`}>
          <Icone nome="mais" tamanho={18} />
          {textos.familia.criarNovaFamilia}
        </button>
        {usandoCodigo ? (
          <div className={`${classes.cartao} flex flex-col gap-2`}>
            <p className={classes.textoSuave}>{textos.familia.explicacaoDoCodigo}</p>
            <CampoDeCodigoDeConvite />
          </div>
        ) : (
          <button type="button" onClick={() => setUsandoCodigo(true)} className={`${classes.botaoSecundario} h-12`}>
            <Icone nome="convite" tamanho={18} />
            {textos.familia.entrarComCodigo}
          </button>
        )}
      </section>
    </main>
  );
}
