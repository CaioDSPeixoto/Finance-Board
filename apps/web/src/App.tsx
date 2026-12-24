import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router";
import { useFamilias } from "./api/financeiro";
import { useUsuarioAtual } from "./api/usuario";
import { Layout } from "./componentes/Layout";
import { Contas } from "./paginas/Contas";
import { Convite } from "./paginas/Convite";
import { CriarFamilia } from "./paginas/CriarFamilia";
import { Entrar } from "./paginas/Entrar";
import { Familia } from "./paginas/Familia";
import { Fixos } from "./paginas/Fixos";
import { Inicio } from "./paginas/Inicio";
import { Mais } from "./paginas/Mais";
import { guardarFamiliaEscolhida, lerFamiliaEscolhida } from "./utilidades/familiaEscolhida";

export function App() {
  const { data: usuario, isPending, isError } = useUsuarioAtual();

  if (isPending) return <p className="p-6 text-slate-400">Carregando...</p>;
  if (isError) return <p className="p-6 text-red-300">Não foi possível falar com o servidor. Atualize a página.</p>;

  return (
    <Routes>
      <Route path="/convite/:codigo" element={<Convite usuario={usuario ?? null} />} />
      <Route path="/entrar" element={usuario ? <Navigate to="/" replace /> : <Entrar />} />
      <Route element={usuario ? <PortaDaFamilia /> : <Navigate to="/entrar" replace />}>
        <Route path="/" element={<Inicio />} />
        <Route path="/contas" element={<Contas />} />
        <Route path="/mais" element={<Mais />} />
        <Route path="/fixos" element={<Fixos />} />
        <Route path="/familia" element={<Familia />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function PortaDaFamilia() {
  const familias = useFamilias();
  const navegar = useNavigate();
  const [escolhida, setEscolhida] = useState(lerFamiliaEscolhida);
  function escolherFamilia(familiaId: string) {
    guardarFamiliaEscolhida({ familiaId });
    setEscolhida(familiaId);
  }
  if (familias.isPending) return <p className="p-6 text-slate-400">Carregando...</p>;
  if (familias.isError) return <p className="p-6 text-red-300">Não foi possível carregar suas famílias. {familias.error.message}</p>;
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
