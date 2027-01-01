import { CodigosAdmin } from "./paginas/CodigosAdmin";
import { PrivacidadeLocal } from "./componentes/PrivacidadeLocal";
import { Novidades } from "./paginas/Novidades";

import { CarregamentoCaju } from "./componentes/CarregamentoCaju";

import { lazy, Suspense } from "react";
import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router";
import { useFamilias } from "./api/financeiro";
import { MarcaDoApp } from "./componentes/MarcaDoApp";
import { usePreferencias, useUsuarioAtual, useSair } from "./api/usuario";
import { AguardandoAcesso } from "./componentes/AguardandoAcesso";
import { Layout } from "./componentes/Layout";
import { Cartoes } from "./paginas/Cartoes";



import { Convite } from "./paginas/Convite";
import { CriarFamilia } from "./paginas/CriarFamilia";
import { Entrar } from "./paginas/Entrar";
import { Familia } from "./paginas/Familia";

import { Inicio } from "./paginas/Inicio";
import { Menu, Exportar } from "./paginas/Menu";

import { RecuperarConta } from "./paginas/RecuperarConta";

import { aplicarPreferencias } from "./tema/aplicarPreferencias";
import { classes } from "./tema/classes";
import { useTextos } from "./textos";
import { guardarFamiliaEscolhida } from "./utilidades/familiaEscolhida";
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
  const [offline,desconectado]=useState(!navigator.onLine);
  useEffect(()=>{
    const atualizar=()=>desconectado(!navigator.onLine);
    window.addEventListener("online",atualizar);
    window.addEventListener("offline",atualizar);
    return ()=>{window.removeEventListener("online",atualizar);window.removeEventListener("offline",atualizar)};
  },[]);
  if(offline && !usuario) return <main className={classes.paginaCentralizada}>Sem conexão. Reconecte para abrir a sessão.</main>;
  if (isPending) return <CarregamentoCaju modo="inicio" />;
  if (isError) return <p className={`m-6 ${classes.alertaDeErro}`}>{textos.geral.servidorIndisponivel}</p>;

  const paginas=(
    <Suspense fallback={<CarregamentoCaju modo="lista" />}><Routes>
      <Route path="/convite/:codigo" element={<Convite usuario={usuario ?? null} />} />
      <Route path="/entrar" element={usuario ? <Navigate to="/" replace /> : <Entrar />} />
      <Route path="/recuperar" element={usuario ? <Navigate to="/" replace /> : <RecuperarConta />} />
      <Route element={usuario ? <PortaDaFamilia key={usuario.uid} /> : <Navigate to="/entrar" replace />}>
        <Route path="/" element={<Inicio />} />
        <Route path="/comecar" element={<Comecar />} />
        <Route path="/cartoes/importar" element={<Importar cartao />} />
        <Route path="/importar" element={<Importar />} />
        <Route path="/lancamentos" element={<Lancamentos />} />
        <Route path="/financas" element={<Financas />} />
        <Route path="/planejamento" element={<Planejamento />} />
        <Route path="/cartoes" element={<Cartoes />} />
        <Route path="/cartoes/:cartaoId" element={<Cartao />} />
        <Route path="/chamados" element={<Chamados key="meus"/>} />
        <Route path="/admin/codigos" element={usuario?.ehAdministrador && preferencias.isPending ? <CarregamentoCaju modo="lista"/> :
          usuario?.ehAdministrador && preferencias.data?.podeVerCodigos ? <CodigosAdmin key={usuario.uid}/> : <Navigate to="/menu" replace/>} />
        <Route path="/admin/chamados" element={usuario?.ehAdministrador?<Chamados key="equipe" admin/>:<Navigate to="/menu" replace/>} />
        <Route path="/exportar" element={<Exportar />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/contas" element={<Contas />} />
        <Route path="/fixos" element={<Fixos />} />
        <Route path="/conquistas" element={<Jornada />} />
        <Route path="/metas" element={<Metas />} />
        <Route path="/novidades" element={<Novidades />} />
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
  return usuario?<PrivacidadeLocal key={usuario.uid} uid={usuario.uid}>{paginas}</PrivacidadeLocal>:paginas;
}

function PortaDaFamilia() {
  const textos = useTextos();
  const familias = useFamilias();
  const sair=useSair();
  const navegar = useNavigate();
  const [escolhida, setEscolhida] = useState<string>();
  useEffect(()=>{
    const restaurou=(e:PageTransitionEvent)=>{if(e.persisted)setEscolhida(undefined)};
    window.addEventListener("pageshow",restaurou);
    return ()=>window.removeEventListener("pageshow",restaurou);
  },[]);
  const [criandoFamilia, setCriandoFamilia] = useState(false);
  function escolherFamilia(familiaId: string, destino = "/") {
    guardarFamiliaEscolhida({ familiaId });
    setEscolhida(familiaId);
    navegar(destino);
  }
  if (familias.isPending) return <CarregamentoCaju modo="inicio" />;
  if (familias.isError) return <p className={`m-6 ${classes.alertaDeErro}`}>{textos.geral.naoFoiPossivelCarregar(familias.error.message)}</p>;
  const selecionada=familias.data.find(f=>f.id===escolhida);
  if(!criandoFamilia && familias.data.length>1 && !selecionada) return <main className={classes.paginaCentralizada}>
    <MarcaDoApp subtitulo="Qual família você quer acessar?"/>
    {familias.data.map(f=><button key={f.id} className={classes.cartao+" flex items-center justify-between gap-2 text-left hover:border-destaque"}
      onClick={()=>{guardarFamiliaEscolhida({familiaId:f.id});setEscolhida(f.id);
        if((location.pathname.startsWith("/cartoes/") && location.pathname!=="/cartoes/importar") || ((location.search.includes("avisos=1") || location.search.includes("movimentoPush=1")) && localStorage.getItem("familiaPush")!==f.id)) navegar("/",{replace:true});
      }}>
      <strong className="break-all">{f.acessoPendente?"Família aguardando acesso":f.nome+" · #"+f.id.slice(-4)}</strong><span className={classes.textoPequenoSuave}>{f.acessoPendente?"Acesso pendente":textos.papeis[f.papel]}</span>
    </button>)}
    <button className={classes.linkDeAcao} disabled={sair.isPending} onClick={()=>sair.mutate()}>{textos.menu.sairDoApp}</button>
  </main>;
  const familia=selecionada??familias.data[0];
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
    return <AguardandoAcesso aoTrocar={familias.data.length>1?()=>setEscolhida(undefined):undefined} aoAtualizar={() => void familias.refetch()} atualizando={familias.isFetching} aoCriarFamilia={() => setCriandoFamilia(true)} />;
  }
  return <Layout key={familia.id} familia={familia} escolherFamilia={escolherFamilia} />;
}

const Cartao = lazy(() => import("./paginas/Cartao").then(m => ({ default: m.Cartao })));
const Lancamentos = lazy(() => import("./paginas/Lancamentos").then(m => ({ default: m.Lancamentos })));
const Contas = lazy(() => import("./paginas/Contas").then(m => ({ default: m.Contas })));

const Importar = lazy(() => import("./paginas/Importar").then(m => ({default:m.Importar})));

const Jornada = lazy(() => import("./paginas/Jornada").then(m=>({default:m.Jornada})));

const Chamados = lazy(()=>import("./paginas/Chamados"));
const Comecar = lazy(() => import("./paginas/Comecar"));

const Financas=lazy(()=>import("./paginas/Financas").then(m=>({default:m.Financas})));

const Planejamento=lazy(()=>import("./componentes/Planejamento").then(m=>({default:m.Planejamento})));

const Metas=lazy(()=>import("./paginas/Metas").then(m=>({default:m.Metas})));

const UsuariosDoSistema=lazy(()=>import("./paginas/UsuariosDoSistema").then(m=>({default:m.UsuariosDoSistema})));

const ConvidarPessoas=lazy(()=>import("./paginas/ConvidarPessoas").then(m=>({default:m.ConvidarPessoas})));

const ConfigurarFamilia=lazy(()=>import("./paginas/ConfigurarFamilia").then(m=>({default:m.ConfigurarFamilia})));

const Fixos=lazy(()=>import("./paginas/Fixos").then(m=>({default:m.Fixos})));

const Configuracoes=lazy(()=>import("./paginas/Configuracoes").then(m=>({default:m.Configuracoes})));
