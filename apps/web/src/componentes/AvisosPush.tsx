import {useEffect, useState} from "react";
import {chamarApi} from "../api/cliente";
import type {components} from "../api/tipos-gerados";
import {useFamiliaAtual} from "../contexto/familia";
import {classes} from "../tema/classes";

type Estado = components["schemas"]["EstadoPush"];
type Preferencias = NonNullable<Estado["preferencias"]>;
const iniciais:Preferencias = {contas:true,faturas:true,antecedencia:1};

export function AvisosPush() {
  const {familia} = useFamiliaAtual();
  return <PreferenciasPush key={familia.id} familiaId={familia.id} nome={familia.nome}/>;
}

function PreferenciasPush({familiaId,nome}:{familiaId:string;nome:string}) {
  const [estado,definir] = useState<Estado>();
  const [prefs,mudar] = useState(iniciais);
  const [aviso,informar] = useState("");
  const [ocupado,bloquear] = useState(false);
  useEffect(()=>{
    if (location.hash==="#push") document.getElementById("push")?.scrollIntoView({block:"center"});
  },[]);
  const caminho = "/api/familias/"+familiaId+"/push";
  const suporte = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  async function configurar(acao:"consultar"|"ativar"|"desativar") {
    bloquear(true);
    informar("");
    try {
      if (acao==="ativar" && Notification.permission!=="granted" && await Notification.requestPermission()!=="granted") {
        informar("Permita notificações nas configurações do navegador para continuar.");
        return;
      }
      const config = acao==="consultar" ? await chamarApi<Estado>({caminho,metodo:"GET"}) : estado!;
      if (!config.disponivel || config.chave==="simulada") {
        informar(config.disponivel?"Simulação local. Nenhum aviso será enviado.":"O envio push ainda não foi habilitado no servidor.");
        return;
      }
      const registro = await navigator.serviceWorker.getRegistration();
      if (!registro?.active) {
        informar("Instale ou atualize o aplicativo e abra novamente para ativar os avisos.");
        return;
      }
      let assinatura = await registro.pushManager.getSubscription();
      if (acao==="ativar" && assinatura?.options.applicationServerKey) {
        const antiga = btoa(String.fromCharCode(...new Uint8Array(assinatura.options.applicationServerKey)))
          .replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
        if (antiga!==config.chave) {
          await assinatura.unsubscribe();
          assinatura = null;
        }
      }
      if (acao==="ativar" && !assinatura) {
        assinatura = await registro.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:config.chave});
      }
      if (!config.permitido && acao!=="desativar") {
        informar("O responsável pela família desativou suas notificações.");
        return;
      }
      const resposta = assinatura ? await chamarApi<Estado>({caminho,metodo:"POST",corpo:{
        acao,endpoint:assinatura.endpoint,...(acao==="ativar"?{preferencias:prefs}:{}),
      }}) : {...config,preferencias:null};
      if (acao==="desativar") {
        localStorage.removeItem("familiaPush");
        await assinatura?.unsubscribe();
        informar("Avisos desativados neste aparelho.");
      } else if (acao==="ativar" && resposta.preferencias) {
        localStorage.setItem("familiaPush",familiaId);
        informar("Avisos ativos por 90 dias. Salve novamente para renovar.");
      }
      definir(resposta);
      mudar(resposta.preferencias??iniciais);
    } catch {
      informar("Não foi possível configurar o push. O sino continua disponível.");
    } finally { bloquear(false); }
  }
  return <details open={location.hash==="#push" || undefined} id="push" className={classes.cartao}>
    <summary className="cursor-pointer font-semibold">Avisos da Caju neste aparelho</summary>
    <div className="mt-3 grid gap-3 text-sm">
      <p>Até um aviso diário, sem valores na tela bloqueada. Ativar para {nome} substitui a família anterior neste navegador.</p>
      {!suporte ? <p>Use um navegador compatível com push. No iPhone, abra o aplicativo pela Tela de Início.</p> :
        !estado ? <button className={classes.botaoSecundario} disabled={ocupado} onClick={()=>void configurar("consultar")}>Configurar avisos</button> :
        <fieldset disabled={ocupado} className="grid min-w-0 gap-3">
          <legend className="mb-2 font-semibold">{estado.preferencias?"Ativos":"Desativados"}</legend>
          <label><input type="checkbox" checked={prefs.contas} onChange={e=>mudar({...prefs,contas:e.target.checked})}/> Contas a pagar</label>
          <label><input type="checkbox" checked={prefs.faturas} onChange={e=>mudar({...prefs,faturas:e.target.checked})}/> Faturas fechadas</label>
          <label className="grid gap-1">Começar a lembrar
            <select className={classes.selecao} value={prefs.antecedencia} onChange={e=>mudar({...prefs,antecedencia:Number(e.target.value) as 0|1|3})}>
              <option value={0}>No vencimento</option><option value={1}>Um dia antes</option><option value={3}>Três dias antes</option>
            </select>
          </label>
          <p>Se o atraso continuar sem mudanças, a Caju aguarda três dias para repetir.</p>
          <button className={classes.botaoPrimario} disabled={!prefs.contas && !prefs.faturas} onClick={()=>void configurar("ativar")}>{estado.preferencias?"Salvar e renovar":"Ativar avisos"}</button>
          {estado.preferencias && <button className={classes.botaoSecundario} onClick={()=>void configurar("desativar")}>Desativar neste aparelho</button>}
        </fieldset>}
      <p role="status">{aviso}</p>
    </div>
  </details>;
}
