// Network-first Service Worker with app-shell precaching, runtime cache updates, and offline navigation fallback.
const CACHE_NAME = 'golden-deer-atlas-v3';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './deer-logo.png',
  './deer-logo-sm.png',
  './app-icon-32.png',
  './app-icon-192.png',
  './app-icon-256.png',
  './app-icon-512.png',
  './apple-touch-icon.png',
  './favicon.ico',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.cache === 'only-if-cached' && event.request.mode !== 'same-origin') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const swPathname = new URL('./sw.js', self.location.href).pathname;
  if (url.pathname === swPathname) return;

  let cachePutPromise = Promise.resolve();
  const responsePromise = fetch(event.request)
    .then((response) => {
      if (response && response.ok && (response.type === 'basic' || response.type === 'cors')) {
        const copy = response.clone();
        cachePutPromise = caches
          .open(CACHE_NAME)
          .then((cache) => cache.put(event.request, copy))
          .catch(() => {});
      }
      return response;
    })
    .catch(async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      if (event.request.mode === 'navigate' || event.request.destination === 'document') {
        const shell = (await caches.match('./index.html')) || (await caches.match('./'));
        if (shell) return shell;
      }
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    });

  event.respondWith(responsePromise);
  event.waitUntil(responsePromise.then(() => cachePutPromise));
});
