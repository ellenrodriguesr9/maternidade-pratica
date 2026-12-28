// Guarda o site no celular para abrir rápido; os preços sempre vêm da internet quando houver conexão.
const CACHE = "mp-v24";
const BASE = ["./", "index.html", "comparador.html", "casa.html", "planos.html", "para-voce.html", "viagens.html", "organizacao.html", "calculadora.html", "receitinhas.html", "comidinhas.html", "vip.js", "imagens/gramado.jpg", "manifest.webmanifest", "icones/icone-192.png?v=2", "icones/logo-claro.svg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(r => { if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); } return r; })
      .catch(() => caches.match(e.request))
  );
});
