{
  const proximas = new Map();
  const tons = {
    diario: ["Acorda, porra!", "Ô cabeça de vento!", "Lá vem a chata do calendário.", "Olha a agenda, cacete!", "Cadê você, peste?", "Chega de migué.", "Abre o olho, criatura!", "O esquecimento tá de férias?"],
    festa: ["Comemora, porra!", "Brinda aí, seu peste!", "Faz barulho, cacete!", "Festa sim, falência não!", "Segura o cartão e solta o confete!", "Hoje eu dou trégua, criatura."],
    movimentos: ["Mexeram no placar, campeão.", "Espia essa porra.", "Acorda, fiscal do Pix!", "Olha a novidade, peste!", "Se liga, distraído."],
    suporte: ["Chegou resposta, caramba!", "Abre aí, criatura!", "Olha a mensagem, porra!", "Sem vácuo, hein, peste?"],
    teste: ["Tô na área, cacete!", "Tá me ouvindo, peste?", "Cheguei pra te azucrinar!", "Funciona, porra!"]
  };
// O conteúdo financeiro permanece na aplicação autenticada.
self.addEventListener("push", evento => {
  let dados = {};
  try { dados = evento.data?.json() ?? {}; } catch { /* Inscrição antiga */ }
  const destinos = new Map([
    ["movimentos", ["Há movimentações na família. Toque para conferir.", "/lancamentos?movimentoPush=1"]],
    ["suporte", ["A equipe respondeu ao seu chamado.", /^\d{13}-[\da-f-]{36}$/.test(dados.chamado) ? "/chamados?chamado="+dados.chamado : "/chamados"]],
    ["teste", ["Este é um teste dos avisos da Caju.", "/?avisos=1"]]
  ]);
  const tipo = destinos.has(dados.tipo) ? dados.tipo : "diario";
  const [body, destino] = destinos.get(tipo) ?? ["Você tem lembretes para conferir. Toque para abrir.", "/?avisos=1"];
  const radical = dados.radical === true;
  const frases = tons[dados.festa === true ? "festa" : tipo];
  const indice = proximas.get(frases) ?? Math.floor(Math.random()*frases.length);
  if (radical) proximas.set(frases,(indice+1)%frases.length);
  const chamada = frases[indice];
  evento.waitUntil(self.registration.showNotification(radical ? "😈 Caju · "+chamada : "Caju", {
    body: tipo==="diario" && typeof dados.saudacao==="string" ? dados.saudacao : body, icon: radical ? (dados.festa ? "/caju-trofeu.png" : "/caju-aviso.png") : "/caju-192.png", tag: "caju-"+tipo, renotify: true,
    actions: [{action:"abrir",title:tipo==="suporte"?"Ver chamado":tipo==="movimentos"?"Ver lançamentos":"Ver avisos"},
      {action:"planejar",title:"Planejar"}],
    data: { origem: "caju", destino }
  }));
});

self.addEventListener("notificationclick", evento => {
  if (evento.notification.data?.origem !== "caju") return;
  evento.notification.close();
  const url = new URL(evento.action==="planejar"?"/planejamento":evento.notification.data.destino ?? "/?avisos=1", self.location.origin);
  if (url.origin === self.location.origin) evento.waitUntil(self.clients.openWindow(url.href));
});
}
