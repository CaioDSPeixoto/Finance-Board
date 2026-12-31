import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useSair } from "../api/usuario";
import { classes } from "../tema/classes";

const evento="caju:bloquear";
const chave=(uid:string)=>"caju:protecao:"+uid;
const desafio=()=>crypto.getRandomValues(new Uint8Array(32));
function ler(uid:string){
  try{return localStorage.getItem(chave(uid))}catch{return null}
}

// Cortina local. O servidor continua exigindo sua própria sessão autenticada.
async function confirmar(id:string){
  const rawId=Uint8Array.from(atob(id),c=>c.charCodeAt(0));
  const credencial=await navigator.credentials.get({publicKey:{
    challenge:desafio(),userVerification:"required",timeout:60000,
    allowCredentials:[{type:"public-key",id:rawId,transports:["internal"]}]
  }});
  if(!(credencial instanceof PublicKeyCredential) || btoa(String.fromCharCode(...new Uint8Array(credencial.rawId)))!==id)
    throw Error("Identificação cancelada");
}

export function PreferenciaLocal({uid}:{uid:string}){
  const [suporte,habilitar]=useState(false);
  const [id,definir]=useState(()=>ler(uid));
  const [ocupado,esperar]=useState(false);
  const [erro,avisar]=useState("");
  useEffect(()=>{
    if(window.isSecureContext && window.PublicKeyCredential)
      void PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.().then(habilitar).catch(()=>habilitar(false));
  },[]);
  async function configurar(){
    esperar(true);avisar("");
    try{
      if(id){
        await confirmar(id);
        localStorage.removeItem(chave(uid));
        definir(null);
      }else{
        const cadastro=await navigator.credentials.create({publicKey:{
          challenge:desafio(),rp:{name:"Caju"},user:{id:desafio(),name:"Caju neste aparelho",displayName:"Caju"},
          pubKeyCredParams:[{type:"public-key",alg:-7},{type:"public-key",alg:-257}],
          authenticatorSelection:{authenticatorAttachment:"platform",userVerification:"required",residentKey:"discouraged"},
          timeout:60000,attestation:"none"
        }});
        if(!(cadastro instanceof PublicKeyCredential)) throw Error();
        const novo=btoa(String.fromCharCode(...new Uint8Array(cadastro.rawId)));
        localStorage.setItem(chave(uid),novo);
        definir(novo);
      }
    }catch{avisar("Não foi possível confirmar no aparelho. A configuração não mudou.")}
    finally{esperar(false)}
  }
  return <section className={classes.cartao+" grid gap-2 text-sm"}>
    <h2 className="font-semibold">Bloqueio de tela neste navegador</h2>
    {suporte||id?<><p>Ao abrir ou ficar um minuto em segundo plano, confirme com biometria ou PIN do aparelho. Protege a visualização local. Não substitui sua senha.</p>
      <button disabled={ocupado} onClick={()=>void configurar()} className={classes.botaoSecundario}>{ocupado?"Aguardando confirmação…":id?"Desativar bloqueio":"Ativar bloqueio"}</button>
      {id && <button className={classes.botaoPrimario} onClick={()=>window.dispatchEvent(new Event(evento))}>Bloquear agora</button>}
    </>:<p>Verificação do aparelho indisponível neste navegador.</p>}
    {erro && <p role="alert">{erro}</p>}
  </section>;
}

export function PrivacidadeLocal({uid,children}:{uid:string;children:ReactNode}){
  const [bloqueio,travar]=useState(()=>ler(uid));
  const [iniciado,iniciar]=useState(!bloqueio);
  const [erro,avisar]=useState(false);
  const [ocupado,esperar]=useState(false);
  const dialogo=useRef<HTMLDialogElement>(null);
  const sair=useSair();
  useLayoutEffect(()=>{
    if(!bloqueio) return;
    const alvo=dialogo.current!;
    alvo.showModal();
    return ()=>alvo.close();
  },[bloqueio]);
  useEffect(()=>{
    let inicio=0;
    const bloquear=()=>travar(ler(uid));
    const visibilidade=()=>{
      if(document.hidden) inicio=Date.now();
      else if(inicio && Date.now()-inicio>=60000) bloquear();
    };
    const restaurar=(e:PageTransitionEvent)=>{if(e.persisted) bloquear()};
    const outraAba=(e:StorageEvent)=>{if(e.key===chave(uid) && e.newValue) bloquear()};
    window.addEventListener(evento,bloquear);
    window.addEventListener("pageshow",restaurar);
    window.addEventListener("storage",outraAba);
    document.addEventListener("visibilitychange",visibilidade);
    return ()=>{
      window.removeEventListener(evento,bloquear);
      window.removeEventListener("pageshow",restaurar);
      window.removeEventListener("storage",outraAba);
      document.removeEventListener("visibilitychange",visibilidade);
    };
  },[uid]);
  async function liberar(id:string){
    esperar(true);avisar(false);
    try{await confirmar(id);iniciar(true);travar(null)}
    catch{avisar(true)}
    finally{esperar(false)}
  }
  return <>
    {iniciado && <div hidden={!!bloqueio} inert={!!bloqueio}>{children}</div>}
    {bloqueio && <dialog ref={dialogo} onCancel={e=>e.preventDefault()} aria-label="Tela bloqueada" className="m-auto w-80 rounded-3xl bg-superficie p-6 text-texto backdrop:bg-black">
      <div className="grid gap-4 text-center">
        <img src="/caju-64.png" alt="" className="mx-auto"/>
        <h1 className="text-xl font-bold">Tela bloqueada</h1>
        <button disabled={ocupado||sair.isPending} className={classes.botaoPrimario} onClick={()=>void liberar(bloqueio)}>Desbloquear</button>
        {erro && <p role="alert">Não foi possível confirmar. Tente novamente ou saia da conta e entre com a senha.</p>}
        <button disabled={ocupado||sair.isPending} className={classes.botaoSecundario} onClick={()=>void sair.mutateAsync().then(()=>localStorage.removeItem(chave(uid))).catch(()=>avisar(true))}>Sair e remover bloqueio local</button>
        {sair.isError && <p role="alert">Conecte-se para sair da conta.</p>}
      </div>
    </dialog>}
  </>;
}
