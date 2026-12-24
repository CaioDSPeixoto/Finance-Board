import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router";
import { useFamilias } from "./api/financeiro";
import { useUsuarioAtual } from "./api/usuario";
import { Layout } from "./componentes/Layout";
import { Cartao } from "./paginas/Cartao";
import { Cartoes } from "./paginas/Cartoes";
import { ConfigurarFamilia } from "./paginas/ConfigurarFamilia";
import { Contas } from "./paginas/Contas";
import { Convite } from "./paginas/Convite";
import { CriarFamilia } from "./paginas/CriarFamilia";
import { Entrar } from "./paginas/Entrar";
import { Familia } from "./paginas/Familia";
import { Fixos } from "./paginas/Fixos";
import { Inicio } from "./paginas/Inicio";
import { Lancamentos } from "./paginas/Lancamentos";
import { Menu } from "./paginas/Menu";
import { Metas } from "./paginas/Metas";
import { classes } from "./tema/classes";
import { useTextos } from "./textos";
import { guardarFamiliaEscolhida, lerFamiliaEscolhida } from "./utilidades/familiaEscolhida";

export function App() {
  const textos = useTextos();
  const { data: usuario, isPending, isError } = useUsuarioAtual();

  if (isPending) return <p className={`p-6 ${classes.textoSuave}`}>{textos.geral.carregando}</p>;
  if (isError) return <p className={`m-6 ${classes.alertaDeErro}`}>{textos.geral.servidorIndisponivel}</p>;

  return (
    <Routes>
      <Route path="/convite/:codigo" element={<Convite usuario={usuario ?? null} />} />
      <Route path="/entrar" element={usuario ? <Navigate to="/" replace /> : <Entrar />} />
      <Route element={usuario ? <PortaDaFamilia /> : <Navigate to="/entrar" replace />}>
        <Route path="/" element={<Inicio />} />
        <Route path="/lancamentos" element={<Lancamentos />} />
        <Route path="/cartoes" element={<Cartoes />} />
        <Route path="/cartoes/:cartaoId" element={<Cartao />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/contas" element={<Contas />} />
        <Route path="/fixos" element={<Fixos />} />
        <Route path="/metas" element={<Metas />} />
        <Route path="/familia" element={<Familia />} />
        <Route path="/familia/configurar" element={<ConfigurarFamilia />} />
        <Route path="/mais" element={<Navigate to="/menu" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function PortaDaFamilia() {
  const textos = useTextos();
  const familias = useFamilias();
  const navegar = useNavigate();
  const [escolhida, setEscolhida] = useState(lerFamiliaEscolhida);
  function escolherFamilia(familiaId: string) {
    guardarFamiliaEscolhida({ familiaId });
    setEscolhida(familiaId);
  }
  if (familias.isPending) return <p className={`p-6 ${classes.textoSuave}`}>{textos.geral.carregando}</p>;
  if (familias.isError) return <p className={`m-6 ${classes.alertaDeErro}`}>{textos.geral.naoFoiPossivelCarregar(familias.error.message)}</p>;
  const familia = familias.data.find((item) => item.id === escolhida) ?? familias.data[0];
  if (!familia) {
    return (
      <CriarFamilia
        aoCriar={(criada) => {
          escolherFamilia(criada.id);
          navegar("/", { replace: true });
        }}
      />
    );
  }
  return <Layout familia={familia} escolherFamilia={escolherFamilia} />;
}
