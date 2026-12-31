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
  evento.waitUntil(self.registration.showNotification("Caju", {
    body: tipo==="diario" && typeof dados.saudacao==="string" ? dados.saudacao : body, icon: "/caju-192.png", tag: "caju-"+tipo, renotify: true,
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
