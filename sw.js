/* ============================================================
   THE LAST STRAWBERRY — offline cache.
   Bump CACHE_VERSION whenever shipped files change.
   The page shows "Update available" and sends SKIP_WAITING;
   nothing reloads on its own.
   ============================================================ */
'use strict';

const CACHE_VERSION = 'tls-v1.1.0';
const CACHE_NAME = CACHE_VERSION;

const PRECACHE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/three.min.js',
  'js/config.js',
  'js/assets.js',
  'js/models.js',
  'js/game.js',
  'js/pwa.js',
  'assets/fonts/baloo2-latin.woff2',
  'assets/fonts/nunito-latin.woff2',
  'assets/favicon.png',
  'assets/art/menu-key.webp',
  'assets/tex/grass.png',
  'assets/tex/path.png',
  'assets/tex/plot.png',
  'assets/tex/spark.png',
  'assets/tex/dot.png',
  'assets/tex/grain.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE))
      .catch(err => {
        console.warn('[tls] precache incomplete', err);
      })
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.indexOf('tls-') === 0 && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isCacheable(request, response) {
  if (!response || response.status !== 200) return false;
  if (response.type === 'opaque') return false;
  const url = new URL(request.url);
  return url.origin === self.location.origin;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (isCacheable(request, response)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put('index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then(hit => hit || caches.match('index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(hit => {
      if (hit) return hit;
      return fetch(request).then(response => {
        if (isCacheable(request, response)) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
