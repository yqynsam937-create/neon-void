// Service Worker: cache-first for full offline play after first visit.
const CACHE = 'neonvoid-v2';
const FILES = [
  './', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png',
  './styles/main.css', './styles/hud.css', './styles/screens.css',
  './src/main.js', './src/config.js',
  './src/core/engine.js', './src/core/input.js', './src/core/audio.js', './src/core/pool.js',
  './src/core/particles.js', './src/core/camera.js', './src/core/storage.js', './src/core/sprites.js',
  './src/entities/player.js', './src/entities/bullet.js', './src/entities/enemy.js',
  './src/entities/boss.js', './src/entities/pickup.js', './src/entities/event.js',
  './src/systems/waves.js', './src/systems/spawner.js', './src/systems/upgrades.js',
  './src/systems/combo.js', './src/systems/collisions.js', './src/systems/progression.js',
  './src/ui/hud.js', './src/ui/screens.js', './src/ui/settings.js',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
