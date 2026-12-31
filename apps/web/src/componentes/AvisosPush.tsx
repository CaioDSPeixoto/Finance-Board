import {useEffect, useState} from "react";
import {chamarApi} from "../api/cliente";
import type {components} from "../api/tipos-gerados";
import {useFamiliaAtual} from "../contexto/familia";
import {classes} from "../tema/classes";

type Estado = components["schemas"]["EstadoPush"];
type Preferencias = NonNullable<Estado["preferencias"]>;
const iniciais:Preferencias = {comemoracoes:true,contas:true,faturas:true,antecedencia:1};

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
  async function configurar(acao:"consultar"|"ativar"|"desativar"|"testar") {
    bloquear(true);
    informar("");
    try {
      if (acao==="ativar" && estado?.chave!=="simulada" && Notification.permission!=="granted" && await Notification.requestPermission()!=="granted") {
        informar("Permita notificações nas configurações do navegador para continuar.");
        return;
      }
      const config = acao==="consultar" ? await chamarApi<Estado>({caminho,metodo:"GET"}) : estado!;
      if (!config.disponivel) {
        informar("O envio push ainda não foi habilitado no servidor.");
        return;
      }
      if(!config.permitido && acao!=="desativar") {
        informar("O responsável pela família desativou suas notificações.");
        return;
      }
      if(config.chave==="simulada" && import.meta.env.DEV) {
        const endpoint=localStorage.getItem("pushDemo")??"https://push.invalid/"+crypto.randomUUID();
        localStorage.setItem("pushDemo",endpoint);
        const resposta=await chamarApi<Estado>({caminho,metodo:"POST",corpo:{acao,endpoint,...(acao==="ativar"?{preferencias:prefs}:{})}});
        definir(resposta);
        mudar(resposta.preferencias??iniciais);
        informar(acao==="testar"?"Teste simulado com sucesso.":"Simulação local sem entrega externa.");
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
      if (acao==="testar" && !assinatura) { informar("Renove a inscrição antes de testar."); return; }
      const resposta = assinatura ? await chamarApi<Estado>({caminho,metodo:"POST",corpo:{
        acao,endpoint:assinatura.endpoint,...(acao==="ativar"?{preferencias:prefs,chaves:assinatura.toJSON().keys}:{}),
      }}) : {...config,preferencias:null};
      if (acao==="testar") { informar("Teste aceito pelo serviço. Confira as notificações do aparelho."); return; }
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
      informar(acao==="testar" ? "Falha no teste. Salve e renove os avisos. Faça até três testes em 15 minutos." : "Não foi possível configurar o push. O sino continua disponível.");
    } finally { bloquear(false); }
  }
  return <details open={location.hash==="#push" || undefined} id="push" className={classes.cartao}>
    <summary className="cursor-pointer font-semibold">Avisos da Caju neste aparelho</summary>
    <div className="mt-3 grid gap-3 text-sm">
      <p>Um resumo diário e avisos opcionais por evento, sem valores na tela bloqueada. Ativar para {nome} substitui a família anterior neste navegador.</p>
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
          <label><input type="checkbox" checked={!!prefs.movimentos} onChange={e=>mudar({...prefs,movimentos:e.target.checked})}/> Compras, lançamentos e pagamentos de outros membros</label>
          <label><input type="checkbox" checked={prefs.comemoracoes!==false} onChange={e=>mudar({...prefs,comemoracoes:e.target.checked})}/> Datas comemorativas da Caju</label>
          <label><input type="checkbox" checked={!!prefs.suporte} onChange={e=>mudar({...prefs,suporte:e.target.checked})}/> Respostas da equipe aos meus chamados</label>
          <p>Silêncio no horário da família. Eventos nesse intervalo não serão reenviados. O resumo diário depende do horário do servidor.</p>
          <div className="grid grid-cols-2 gap-2">{(["silencioInicio","silencioFim"] as const).map((k,i)=>
            <label key={k}>{i?"Voltar às":"Silenciar às"}
              <select className={classes.selecao} value={prefs[k]??(i?8:20)} onChange={e=>mudar({...prefs,[k]:Number(e.target.value)})}>
                {Array.from({length:24},(_,h)=><option key={h} value={h}>{h}h</option>)}
              </select>
            </label>)}</div>
          {(prefs.silencioInicio??20)===(prefs.silencioFim??8) && <p role="alert">Escolha horários diferentes.</p>}
          <p>Se o atraso continuar sem mudanças, a Caju aguarda três dias para repetir.</p>
          <button className={classes.botaoPrimario} disabled={(!prefs.contas && !prefs.faturas && !prefs.movimentos && !prefs.suporte && prefs.comemoracoes===false) || (prefs.silencioInicio??20)===(prefs.silencioFim??8)} onClick={()=>void configurar("ativar")}>{estado.preferencias?"Salvar e renovar":"Ativar avisos"}</button>
          {estado.preferencias && <button className={classes.botaoSecundario} onClick={()=>void configurar("testar")}>Testar notificação agora</button>}
          {estado.preferencias && <button className={classes.botaoSecundario} onClick={()=>void configurar("desativar")}>Desativar neste aparelho</button>}
        </fieldset>}
      <p role="status">{aviso}</p>
    </div>
  </details>;
}
