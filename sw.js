// Service Worker: legt alle Spieldateien beim ersten Besuch in den Cache,
// danach läuft Limes komplett offline. Bei Änderungen VERSION erhöhen.
const VERSION = 'limes-v1';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/main.js',
  './vendor/three/three.module.min.js',
  './vendor/three/addons/utils/BufferGeometryUtils.js',
  './fonts/cinzel-latin-600-normal.woff2',
  './fonts/cinzel-latin-800-normal.woff2',
  './fonts/alegreya-sans-latin-400-normal.woff2',
  './fonts/alegreya-sans-latin-500-normal.woff2',
  './fonts/alegreya-sans-latin-700-normal.woff2',
  './fonts/alegreya-sans-latin-800-normal.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache zuerst, sonst Netz (und das Ergebnis für später merken).
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
  );
});
