// Budsjett service worker: appen virker uten nett.
// Selve appen hentes fra nett når mulig (så oppdateringer kommer med), ellers fra lagret kopi.
const CACHE = 'budsjett-v5';
const CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).then(() => c.add('./klassisk.html').catch(() => {}))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    // Nett først for selve appen, lagret kopi hvis offline
    // cache: 'no-store' hopper over nettleserens mellomlager, så en ny versjon fra GitHub kommer med en gang
    // Klassisk versjon lagres for seg, så den aldri havner på plassen til hovedappen
    const page = new URL(req.url).pathname.endsWith('/klassisk.html') ? './klassisk.html' : './index.html';
    e.respondWith(fetch(req, { cache: 'no-store' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(page, copy)); } return res;
    }).catch(() => caches.match(page).then(r => r || caches.match('./index.html'))));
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
