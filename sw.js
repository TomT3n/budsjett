// Budsjett service worker: appen virker uten nett.
// Selve appen hentes fra nett når mulig (så oppdateringer kommer med), ellers fra lagret kopi.
const CACHE = 'budsjett-v8';
const CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './icon-mono-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // Versjonssjekken skal alltid til nettet, og andre nettsteder enn skrifttypene lagres ikke
  const vert = new URL(req.url).hostname;
  if (req.mode !== 'navigate' && (req.cache === 'reload' || req.cache === 'no-store')) return;
  if (vert !== self.location.hostname && !/^fonts\.(googleapis|gstatic)\.com$/.test(vert)) return;
  if (req.mode === 'navigate') {
    // Nett først for selve appen, lagret kopi hvis offline
    // cache: 'no-store' hopper over nettleserens mellomlager, så en ny versjon fra GitHub kommer med en gang
    // Bare selve appen lagres som forside, ikke eventuelle andre sider
    const u = new URL(req.url).pathname, main = u.endsWith('/') || u.endsWith('/index.html');
    e.respondWith(fetch(req, { cache: 'no-store' }).then(res => {
      if (res.ok && main) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); } return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // Ikoner, manifest og skrifttyper: lagret kopi først, oppdateres i bakgrunnen
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
