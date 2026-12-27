import { Financas } from "./paginas/Financas";
import { CarregamentoCaju } from "./componentes/CarregamentoCaju";
import { Planejamento } from "./componentes/Planejamento";
import { lazy, Suspense } from "react";
import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router";
import { useFamilias } from "./api/financeiro";
import { usePreferencias, useUsuarioAtual } from "./api/usuario";
import { AguardandoAcesso } from "./componentes/AguardandoAcesso";
import { Layout } from "./componentes/Layout";
import { Cartoes } from "./paginas/Cartoes";
import { ConfigurarFamilia } from "./paginas/ConfigurarFamilia";
import { Configuracoes } from "./paginas/Configuracoes";
import { ConvidarPessoas } from "./paginas/ConvidarPessoas";
import { Convite } from "./paginas/Convite";
import { CriarFamilia } from "./paginas/CriarFamilia";
import { Entrar } from "./paginas/Entrar";
import { Familia } from "./paginas/Familia";
import { Fixos } from "./paginas/Fixos";
import { Inicio } from "./paginas/Inicio";
import { Menu } from "./paginas/Menu";
import { Metas } from "./paginas/Metas";
import { RecuperarConta } from "./paginas/RecuperarConta";
import { UsuariosDoSistema } from "./paginas/UsuariosDoSistema";
import { aplicarPreferencias } from "./tema/aplicarPreferencias";
import { classes } from "./tema/classes";
import { useTextos } from "./textos";
import { guardarFamiliaEscolhida, lerFamiliaEscolhida } from "./utilidades/familiaEscolhida";
import { guardarPreferencias } from "./utilidades/preferenciasGuardadas";

export function App() {
  const textos = useTextos();
  const { data: usuario, isPending, isError } = useUsuarioAtual();
  const preferencias = usePreferencias({ ativo: Boolean(usuario) });

  useEffect(() => {
    if (!preferencias.data) return;
    aplicarPreferencias({ preferencias: preferencias.data });
    guardarPreferencias({ preferencias: preferencias.data });
  }, [preferencias.data]);
  if (isPending) return <CarregamentoCaju modo="inicio" />;
  if (isError) return <p className={`m-6 ${classes.alertaDeErro}`}>{textos.geral.servidorIndisponivel}</p>;

  return (
    <Suspense fallback={<progress />}><Routes>
      <Route path="/convite/:codigo" element={<Convite usuario={usuario ?? null} />} />
      <Route path="/entrar" element={usuario ? <Navigate to="/" replace /> : <Entrar />} />
      <Route path="/recuperar" element={usuario ? <Navigate to="/" replace /> : <RecuperarConta />} />
      <Route element={usuario ? <PortaDaFamilia /> : <Navigate to="/entrar" replace />}>
        <Route path="/" element={<Inicio />} />
        <Route path="/comecar" element={<Comecar />} />
        <Route path="/importar" element={<Importar />} />
        <Route path="/lancamentos" element={<Lancamentos />} />
        <Route path="/financas" element={<Financas />} />
        <Route path="/planejamento" element={<Planejamento />} />
        <Route path="/cartoes" element={<Cartoes />} />
        <Route path="/cartoes/:cartaoId" element={<Cartao />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/contas" element={<Contas />} />
        <Route path="/fixos" element={<Fixos />} />
        <Route path="/conquistas" element={<Jornada />} />
        <Route path="/metas" element={<Metas />} />
        <Route path="/configuracoes" element={<Configuracoes />} />
        <Route path="/convidar" element={usuario?.podeConvidar ? <ConvidarPessoas /> : <Navigate to="/menu" replace />} />
        <Route path="/usuarios" element={usuario?.ehAdministrador ? <UsuariosDoSistema /> : <Navigate to="/menu" replace />} />
        <Route path="/familia" element={<Familia />} />
        <Route path="/familia/configurar" element={<ConfigurarFamilia />} />
        <Route path="/mais" element={<Navigate to="/menu" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></Suspense>
  );
}

function PortaDaFamilia() {
  const textos = useTextos();
  const familias = useFamilias();
  const navegar = useNavigate();
  const [escolhida, setEscolhida] = useState(()=>new URLSearchParams(location.search).get("avisos")==="1" ? localStorage.getItem("familiaPush") ?? lerFamiliaEscolhida() : lerFamiliaEscolhida());
  const [criandoFamilia, setCriandoFamilia] = useState(false);
  function escolherFamilia(familiaId: string, destino = "/") {
    guardarFamiliaEscolhida({ familiaId });
    setEscolhida(familiaId);
    navegar(destino);
  }
  if (familias.isPending) return <CarregamentoCaju modo="inicio" />;
  if (familias.isError) return <p className={`m-6 ${classes.alertaDeErro}`}>{textos.geral.naoFoiPossivelCarregar(familias.error.message)}</p>;
  const familia =
    familias.data.find((item) => item.id === escolhida && !item.acessoPendente) ?? familias.data.find((item) => !item.acessoPendente) ?? familias.data[0];
  if (!familia || criandoFamilia) {
    return (
      <CriarFamilia
        aoCriar={(criada) => {
          setCriandoFamilia(false);
          escolherFamilia(criada.id, "/comecar");
        }}
      />
    );
  }
  if (familia.acessoPendente) {
    return <AguardandoAcesso aoAtualizar={() => void familias.refetch()} atualizando={familias.isFetching} aoCriarFamilia={() => setCriandoFamilia(true)} />;
  }
  return <Layout familia={familia} escolherFamilia={escolherFamilia} />;
}

const Cartao = lazy(() => import("./paginas/Cartao").then(m => ({ default: m.Cartao })));
const Lancamentos = lazy(() => import("./paginas/Lancamentos").then(m => ({ default: m.Lancamentos })));
const Contas = lazy(() => import("./paginas/Contas").then(m => ({ default: m.Contas })));

const Importar = lazy(() => import("./paginas/Importar").then(m => ({default:m.Importar})));

const Jornada = lazy(() => import("./paginas/Jornada").then(m=>({default:m.Jornada})));

const Comecar = lazy(() => import("./paginas/Comecar"));
