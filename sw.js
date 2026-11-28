// 离线缓存：首次访问后可离线游玩；有网络时后台自动更新
const VERSION = 'emberguard-v2';
const FILES = [
  './',
  './css/style.css',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
  './index.html',
  './js/audio.js',
  './js/data/enemies.js',
  './js/data/heroes.js',
  './js/data/maps.js',
  './js/data/progression.js',
  './js/data/towers.js',
  './js/game/autopilot.js',
  './js/game/entities.js',
  './js/game/game.js',
  './js/game/path.js',
  './js/game/waves.js',
  './js/main.js',
  './js/render/fx.js',
  './js/render/icons.js',
  './js/render/particles.js',
  './js/render/renderer.js',
  './js/render/sprites.js',
  './js/render/terrain.js',
  './js/save.js',
  './js/ui/dom.js',
  './js/ui/hud.js',
  './js/ui/screens.js',
  './js/util.js',
  './manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // 先用缓存秒开，同时联网拉取新版本更新缓存
  e.respondWith(
    caches.open(VERSION).then((cache) =>
      cache.match(e.request, { ignoreSearch: true }).then((cached) => {
        const net = fetch(e.request)
          .then((res) => {
            if (res && res.ok) cache.put(e.request, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    )
  );
});
