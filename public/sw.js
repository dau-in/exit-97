// Network first, cache as the fallback: a deploy is seen at once, and with no network the
// app still opens. The emulation core and the played patches are stored by the app itself.
const CACHE = 'exit97-shell-1';
const SHELL = ['/', '/style.css', '/app.webmanifest', '/fonts/exit97.woff2', '/icons/logo.png', '/icons/icon-192.png', '/icons/favicon-32.png',
  ...['app', 'backup', 'bps', 'carols', 'credits', 'db', 'logbook', 'pace', 'pads', 'player', 'roll', 'room', 'scene', 'sound', 'sprites', 'themes', 'touch', 'tube', 'ui'].map((n) => `/js/${n}.js`), '/vendor/nostalgist.js', '/vendor/fflate.js'];

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('exit97-shell-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const key = e.request.mode === 'navigate' ? '/' : url.pathname;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) e.waitUntil(cache.put(key, res.clone()));
      return res;
    } catch (err) {
      const hit = await cache.match(key);
      if (hit) return hit;
      throw err;
    }
  })());
});
