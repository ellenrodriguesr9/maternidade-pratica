// Deixa o site rápido no celular e funcionando com internet fraca.
// Páginas: internet primeiro, mas se demorar mais de 1,2 segundo usa a cópia guardada. Preços: internet primeiro (até 5 segundos). Fotos e letras: cópia guardada.
const CACHE = "mp-v58";
const BASE = ["./", "base.css", "ofertas.html", "comparador.html", "casa.html", "planos.html", "para-voce.html", "viagens.html", "organizacao.html", "calculadora.html", "receitinhas.html", "comidinhas.html", "alertas.html", "mensagem.html", "gestacao.html", "plano-de-parto.html", "puerperio.html", "amamentacao.html", "enxoval.html", "privacidade.html", "bem-vinda.html", "cancelar.html", "assuntos.html", "paginas.js", "parceiros.js", "cupons.js", "mensagens.js", "marcos.html", "diario.html", "vip.html", "vip.js", "vip-fase.js", "avisos.js", "achadinhos.js", "favoritos.js", "notificar.js", "manifest.webmanifest", "icones/icone-192.png?v=2", "icones/logo-claro.svg", "fontes/nunito-sans-latin-wght-normal.woff2", "fontes/overlock-latin-900-italic.woff2", "fontes/overlock-latin-900-normal.woff2", "fontes/overlock-latin-700-normal.woff2"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE.map((u) => new Request(u, { cache: "reload" })))));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const guardar = (req, r) => { if (r && r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(req, copia)).catch(() => {}); } return r; };

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (/\.(woff2|png|jpg|svg)$/.test(url.pathname) || /supabase-[\d.]+\.js$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then((g) => g || fetch(req).then((r) => guardar(req, r))));
    return;
  }
  const pagina = req.mode === "navigate";
  // a cópia da página serve para qualquer endereço dela (ofertas.html?s=praia usa a mesma), menos o retorno do login
  const chave = pagina ? url.origin + url.pathname : req;
  if (pagina && /[?&](code|error)=/.test(url.search)) return;
  const rede = fetch(req).then((r) => guardar(chave, r));
  e.waitUntil(rede.catch(() => {}));
  e.respondWith(caches.match(chave).then((g) => {
    if (!g) return rede;
    const espera = new Promise((ok) => setTimeout(() => ok(g), pagina ? 1200 : 5000));
    return Promise.race([rede.catch(() => g), espera]);
  }));
});

// Aviso que chega no celular
self.addEventListener("push", (e) => {
  let m = {}; try { m = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(m.titulo || "Mais Prática", { body: m.texto || "Tem novidade para você.", icon: "icones/icone-192.png?v=2", tag: m.tag || "avisos", lang: "pt-BR", data: m.link || "alertas.html" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const u = new URL(e.notification.data || "alertas.html", self.registration.scope);
  if (u.origin !== location.origin) return;
  e.waitUntil(self.clients.openWindow(u.href));
});
