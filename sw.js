// Офлайн-режим. Есть интернет — берём свежие файлы и обновляем кэш.
// Нет интернета (или он медленный, дольше 3 секунд) — отдаём из кэша.
const VERSION = 'v4';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/sound.js', 'js/art.js', 'js/pages.js',
  'js/games/carwash.js', 'js/games/coloring.js', 'js/games/maze.js', 'js/games/memory.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const net = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; });
    const timeout = new Promise(r => setTimeout(r, 3000));
    try {
      const res = await Promise.race([net, timeout]);
      if (res) return res;
    } catch (err) { /* нет сети */ }
    const hit = await cache.match(req, { ignoreSearch: true });
    return hit || net;
  })());
});
