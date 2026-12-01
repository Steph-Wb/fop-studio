/* Only application assets are cached. User files never enter this cache. */
const CACHE = 'fop-studio-__VERSION__';
const ASSETS = ['app.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const urls = ASSETS.map((path) => new URL(path, self.registration.scope).href);
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(urls)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith('fop-studio-') && key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('message', (event) => {
  if (event.data?.type === 'ACTIVATE_UPDATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !urls.includes(event.request.url)) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => (await cache.match(event.request)) || fetch(event.request)),
  );
});
