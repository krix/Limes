// Service Worker: legt alle Spieldateien beim ersten Besuch in den Cache,
// danach läuft Limes komplett offline. Die Versionsnummer steht in version.js.
importScripts('./version.js');
const VERSION = 'limes-' + self.LIMES_VERSION;
const FILES = [
  './',
  './index.html',
  './version.js',
  './manifest.webmanifest',
  './css/style.css',
  './js/main.js',
  './vendor/three/three.module.min.js',
  './vendor/three/addons/utils/BufferGeometryUtils.js',
  './vendor/three/addons/postprocessing/EffectComposer.js',
  './vendor/three/addons/postprocessing/RenderPass.js',
  './vendor/three/addons/postprocessing/ShaderPass.js',
  './vendor/three/addons/postprocessing/MaskPass.js',
  './vendor/three/addons/postprocessing/Pass.js',
  './vendor/three/addons/postprocessing/UnrealBloomPass.js',
  './vendor/three/addons/postprocessing/OutputPass.js',
  './vendor/three/addons/shaders/CopyShader.js',
  './vendor/three/addons/shaders/LuminosityHighPassShader.js',
  './vendor/three/addons/shaders/OutputShader.js',
  './fonts/cinzel-latin-600-normal.woff2',
  './fonts/cinzel-latin-800-normal.woff2',
  './fonts/cinzel-latin-700-normal.woff2',
  './fonts/cinzel-decorative-latin-700-normal.woff2',
  './fonts/cinzel-decorative-latin-900-normal.woff2',
  './fonts/marcellus-latin-400-normal.woff2',
  './tex/atlas.webp',
  './tex/grass.webp',
  './tex/dirt.webp',
  './tex/paving.webp',
  './tex/keyart.webp',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  // cache:'reload' umgeht den HTTP-Cache, damit wirklich die neuen Dateien landen.
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))));
});

// Die Seite fragt nach, sobald der Spieler „Jetzt aktualisieren“ drückt.
self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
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
  if (req.method !== 'GET' || req.cache === 'no-store' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
  );
});
