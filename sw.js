// Guarda só a tela do app pra abrir sem internet. Sempre tenta a versão nova primeiro.
// O som das rádios vem sempre ao vivo da internet.
const CACHE = "radios-v7";
const ARQ = ["./", "index.html", "radios.js?v=6", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "logo.png"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQ.map(u => new Request(u, {cache: "reload"})))).catch(() => {})); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("radios-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // rádios, logos e fontes passam direto
  if (u.pathname.includes("/furax/")) return; // o Furax Studio tem o próprio
  e.respondWith(fetch(e.request, {cache: "no-store"}).then(r => { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
