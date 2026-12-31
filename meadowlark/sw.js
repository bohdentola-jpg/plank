// Fresh when there is a signal, playable when there is not.
const CACHE = 'meadowlark-2';
const FILES = ['./', './index.html', './style.css', './manifest.webmanifest', './vendor/three.module.min.js', './icons/icon-180.png', './icons/icon-192.png',
  ...['apple', 'gothic', 'holtwood', 'standard-b', 'standard-i', 'standard', 'vastshadow'].map((f) => `./fonts/${f}.woff2`),
  ...['cottonwood', 'lark', 'pine', 'willow'].map((f) => `./img/${f}.jpg`),
  ...['atlas', 'audio', 'buildings', 'cabin', 'events', 'gfx', 'goods', 'input', 'items', 'main', 'pages', 'people', 'pixel', 'sim', 'sprites', 'state', 'story', 'travel', 'tunes', 'ui', 'util', 'world'].map((f) => `./js/${f}.js`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('meadowlark-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; }).catch(() => caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || Response.error())));
});
