/* OBD Sandero: service worker per l'uso senza internet.
   Strategia: rete con timeout breve, altrimenti la copia salvata sul telefono.
   Così quando c'è connessione arrivano gli aggiornamenti, e senza connessione l'app si apre lo stesso. */
const CACHE = 'obd-sandero-v1';
const CORE = ['./', './index.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = (await cache.match(req, { ignoreSearch: true })) ||
      (req.mode === 'navigate' ? (await cache.match('./', { ignoreSearch: true })) || (await cache.match('./index.html')) : null);
    const net = fetch(req).then(r => {
      if (r && r.ok) { cache.put(req.mode === 'navigate' ? './' : req, r.clone()); return r; }
      return cached || r;
    });
    if (!cached) return net;
    /* con rete lenta o assente: dopo 3,5 s usa la copia salvata (la rete aggiorna comunque la cache in background) */
    return Promise.race([net, new Promise(r => setTimeout(() => r(cached), 3500))]).catch(() => cached);
  })());
});
