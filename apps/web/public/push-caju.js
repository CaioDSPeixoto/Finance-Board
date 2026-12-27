// O conteúdo financeiro permanece na aplicação autenticada.
self.addEventListener("push", evento => {
  evento.waitUntil(self.registration.showNotification("Caju", {
    body: "Você tem lembretes para conferir. Toque para abrir as notificações.",
    icon: "/caju-192.png",
    tag: "caju-diario",
    renotify: false,
    data: { origem: "caju" }
  }));
});

self.addEventListener("notificationclick", evento => {
  if (evento.notification.data?.origem !== "caju") return;
  evento.notification.close();
  evento.waitUntil(self.clients.openWindow(new URL("/?avisos=1", self.location.origin).href));
});
