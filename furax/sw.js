// Furax Studio (iPad) - guarda o app no iPad para abrir rápido e sem internet.
// Telas e código: tenta a versão nova primeiro. Arquivos grandes (IA, fontes, 3D): guarda e reusa.
const CACHE = 'furax-1.0.3-6166c09c';
const BIG = /\/(lib|vendor|models|fonts)\//;
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('furax-') && k !== CACHE && k !== 'furax-big').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.includes('/furax/')) return;
  if (e.request.headers.get('range')) return;
  if (BIG.test(u.pathname)) {
    e.respondWith(caches.open('furax-big').then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request)));
});
