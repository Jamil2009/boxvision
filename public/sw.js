/**
 * BoxVision service worker: after one visit online, the app opens and works offline (a gym
 * with no signal). It caches only the app itself, never the athlete's data or video, which
 * don't go through the network at all.
 *
 * - Pages: network first, so a new version arrives as soon as there is a connection; the
 *   cached page is the fallback offline.
 * - Build assets (hashed names), pose models and the MediaPipe runtime: cache first. They are
 *   large (models 6–30 MB) and only change with their file name or with VERSION below.
 *
 * Registered from src/main.tsx in production builds only.
 */
const VERSION = 'v1';
const CACHE = `boxvision-${VERSION}`;
const CACHE_FIRST = /\/(assets|models|mediapipe|icons)\/|\.(svg|png|webmanifest)$/;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('boxvision-') && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  // Range requests (media) and other methods go straight to the network.
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  } else if (CACHE_FIRST.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put('./', response.clone());
    return response;
  } catch (err) {
    const page = await cache.match('./');
    if (page) return page;
    throw err;
  }
}
