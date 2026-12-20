// QuietMoneyClub · 2027 Savings Bingo — offline cache. Same-origin only, no network calls elsewhere.
// Bump VERSION whenever any app file changes so phones pick up the update.
const VERSION = 'qmc-bingo-v1';
const CORE = [
  './', 'index.html', 'app.css', 'app.js', 'store.js', 'art.js', 'engine.js', 'handdrawn.js',
  'manifest.webmanifest', 'fonts/fraunces-latin.woff2', 'fonts/dmsans-latin.woff2',
];
const OPTIONAL = ['icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(CORE);
    await Promise.all(OPTIONAL.map((u) => cache.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('qmc-bingo-') && k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Cache first (works offline), then refresh the cached copy in the background.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const isNav = req.mode === 'navigate';
    const cached = await cache.match(isNav ? 'index.html' : req, { ignoreSearch: true });
    const refresh = fetch(req).then((res) => {
      if (res && res.ok && res.type === 'basic') cache.put(isNav ? 'index.html' : req, res.clone());
      return res;
    }).catch(() => null);
    if (cached) { e.waitUntil(refresh); return cached; }
    const net = await refresh;
    return net || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  })());
});
