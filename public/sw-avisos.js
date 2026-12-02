// Avisos de pedido novo no celular do restaurante.
//
// Isto aqui não é a página do painel: é um programinha que o navegador
// guarda no aparelho e acorda sozinho quando o servidor manda um aviso.
// Por isso o apito funciona com o painel minimizado, com o navegador
// fechado e com a tela apagada — que é justamente o que a página sozinha
// não consegue fazer, porque o Android congela página que não está na
// frente.
//
// Ele não intercepta nada da navegação: só sabe receber aviso e abrir o
// painel quando alguém toca nele.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const PADRAO = {
  titulo: "Pedido novo",
  corpo: "Chegou um pedido no MenuFácil.",
  url: "/painel",
};

self.addEventListener("push", (event) => {
  let dados = {};
  try {
    dados = event.data ? event.data.json() : {};
  } catch {
    // aviso sem conteúdo legível: mostra o texto padrão, que é melhor do que nada
  }

  const url = dados.url || PADRAO.url;
  // "tem gente esperando" não pode parecer pedido novo: até 24/11/2026 os
  // dois chegavam com o mesmo ícone e a mesma vibração, e no balcão
  // confundiam os dois
  const atendimento = dados.estilo === "atendimento";
  // "o sistema quebrou" vai só para o celular do admin -- e esse mesmo
  // celular recebe pedido do restaurante. Sem cara própria, às sete da
  // noite os dois são a mesma coisa no bolso.
  const erro = dados.estilo === "erro";
  event.waitUntil(
    self.registration.showNotification(dados.titulo || PADRAO.titulo, {
      body: dados.corpo || PADRAO.corpo,
      icon: atendimento ? "/icone-atendimento.png" : "/icone-192.png",
      badge: "/icone-192.png",
      // cada pedido tem a sua tag: dois pedidos seguidos aparecem como dois
      // avisos, e o mesmo pedido reenviado não vira aviso repetido
      tag: dados.tag || "pedido",
      renotify: true,
      // Pedido fica na tela até alguém tocar: pedido não pode passar
      // batido. Erro não -- às três da manhã ele espera na gaveta de
      // avisos, porque não há nada a fazer com ele naquela hora.
      requireInteraction: !erro,
      // Uma vibração para cada coisa, porque é por ela que se sabe o que
      // chegou sem tirar o celular do bolso: o pedido novo são três
      // iguais, "tem gente esperando" é uma longa e duas curtas, e o erro
      // do sistema são duas longas e lentas -- a única que não quer dizer
      // "vá para o balcão agora". O som continua o mesmo nos três.
      vibrate: erro ? [600, 300, 600] : atendimento ? [500, 140, 120, 140, 120] : [220, 120, 220, 120, 220],
      actions: atendimento ? [{ action: "abrir", title: "Responder" }] : undefined,
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || PADRAO.url;

  event.waitUntil(
    (async () => {
      const abas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // já tem o painel aberto em algum lugar: traz ele para a frente
      for (const aba of abas) {
        if (aba.url.includes("/painel") || aba.url.includes("/admin")) {
          await aba.focus();
          if ("navigate" in aba) await aba.navigate(url).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
