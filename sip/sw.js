// Sip service worker — offline support, fast launches, notification taps.
// Bump VERSION whenever you deploy changes so installed apps pick them up.
const VERSION = 'sip-20261203-023559';
const CORE = [
  './', 'index.html', 'manifest.webmanifest',
  'css/app.css', 'css/screens.css', 'fonts/nunito.woff2',
  'vendor/preact.js', 'vendor/three.js',
  'js/main.js', 'js/app.js', 'js/theme.js', 'js/store.js', 'js/util.js', 'js/ui.js', 'js/icons.js', 'js/brand.js',
  'js/dewey.js', 'js/hydration.js', 'js/catalog.js', 'js/cloud.js', 'js/notify.js', 'js/feedback.js', 'js/pickers.js',
  'js/splash.js', 'js/bottle3d.js',
  'js/screens/auth.js', 'js/screens/onboarding.js', 'js/screens/home.js', 'js/screens/trends.js', 'js/screens/social.js', 'js/screens/profile.js',
  'icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/badge-96.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.allSettled(CORE.map((u) => cache.add(new Request(u, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter((k) => k.startsWith('sip-') && k !== VERSION);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    if (old.length) {
      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach((c) => c.postMessage({ type: 'sip-update' }));
    }
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Pages: network first (fresh deploys show up), cache when offline.
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        const cache = await caches.open(VERSION);
        cache.put('index.html', res.clone());
        return res;
      } catch {
        return (await caches.match('index.html')) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }

  // Everything else: stale-while-revalidate.
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    return hit || (await net) || Response.error();
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow('./');
  })());
});
