const CACHE_NAME = 'cofferi-v14';
const CORE_ASSETS = [
  './',
  './index.html',
  './admin.html',
  './manifest.webmanifest',
  './css/luxury.css',
  './css/tokens.css',
  './css/base.css',
  './css/modals.css',
  './css/admin.css',
  './data/cofferi-data.js',
  './js/store.js',
  './js/supabase-client.js',
  './js/luxury-app.js',
  './js/admin.js',
  './assets/icons/favicon-cofferi.png',
  './assets/images/hero-dark-1.webp',
  './assets/images/hero-dark-2.webp',
  './assets/images/hero-dark-3.webp',
  './assets/images/hero-thumb-1.webp',
  './assets/images/hero-thumb-2.webp',
  './assets/images/hero-thumb-3.webp',
  './assets/images/qris-placeholder.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
