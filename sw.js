const CACHE_NAME = 'cofferi-v11';
const CORE_ASSETS = [
  './',
  './index.html',
  './admin.html',
  './manifest.webmanifest',
  './css/tokens.css',
  './css/base.css',
  './css/sections.css',
  './css/modals.css',
  './css/flagship.css',
  './css/admin.css',
  './data/cofferi-data.js',
  './js/store.js',
  './js/supabase-client.js',
  './js/buyer-tahap2.js',
  './js/tahap3.js',
  './js/i18n.js',
  './js/animations.js',
  './js/catalog.js',
  './js/interactive.js',
  './js/checkout.js',
  './js/main.js',
  './js/admin.js',
  './assets/icons/icon-cofferi.svg',
  './assets/images/logo-cofferi-dark.png',
  './assets/images/logo-cofferi-light.png',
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
