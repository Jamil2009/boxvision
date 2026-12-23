/**
 * BoxVision service worker: after one visit online, the app opens and works offline (a gym
 * with no signal). It caches only the app itself, never the athlete's data or video, which
 * don't go through the network at all.
 *
 * Two caches:
 * - app: the page and the build's files. Named after the build (`?v=` on the script URL, set
 *   by src/main.tsx), so each release starts clean and old files don't pile up.
 * - models: pose models and the MediaPipe runtime (6–30 MB). Kept across releases; bump
 *   MODELS_VERSION when those files change.
 *
 * Pages are network-first with a short timeout (weak gym signal shouldn't mean a blank
 * screen), everything else cache-first. Registered from src/main.tsx in production only.
 */
const BUILD = new URL(self.location.href).searchParams.get('v') || 'dev';
const APP_CACHE = `boxvision-app-${BUILD}`;
const MODELS_VERSION = 'v1';
const MODELS_CACHE = `boxvision-models-${MODELS_VERSION}`;
const NETWORK_TIMEOUT_MS = 4000;
const MODEL_PATH = /\/(models|mediapipe)\//;
// voice/: the coach's recorded phrases, cached once played or preloaded for the language.
const APP_PATH = /\/(assets|icons|voice)\/|\.(svg|png|webmanifest)$/;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('boxvision-') && key !== APP_CACHE && key !== MODELS_CACHE) {
          await caches.delete(key);
        }
      }
      await self.clients.claim();
    })(),
  );
});

// The page lists the files it loaded before this worker took control, so the very first
// visit is enough to work offline.
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'precache' || !Array.isArray(data.urls)) return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(APP_CACHE);
      for (const raw of data.urls.slice(0, 50)) {
        const url = new URL(raw, self.location.href);
        if (url.origin !== self.location.origin || MODEL_PATH.test(url.pathname)) continue;
        if (await cache.match(url.href, { ignoreVary: true })) continue;
        try {
          const response = await fetch(url.href);
          if (isCacheable(response, url)) await cache.put(url.href, response);
        } catch {
          // Offline right now: it will be cached on its next successful fetch.
        }
      }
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
    // Only the app itself. The static pages (/ru/course/ …, scripts/pages.ts) go straight to the
    // network: stored as './' they would replace the app when offline.
    if (isApp(url)) event.respondWith(page(event));
  } else if (MODEL_PATH.test(url.pathname)) {
    event.respondWith(cacheFirst(event, MODELS_CACHE));
  } else if (APP_PATH.test(url.pathname)) {
    event.respondWith(cacheFirst(event, APP_CACHE));
  }
});

/**
 * Only real files are stored: a host that answers a missing asset with the HTML page (an
 * SPA fallback) or a captive portal must not get its page cached as a script or a model.
 */
function isCacheable(response, url) {
  if (!response.ok || response.type === 'opaque') return false;
  const type = response.headers.get('content-type') || '';
  const wantsHtml = url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  return wantsHtml || !type.includes('text/html');
}

/** The app's own address: the folder this worker serves, or its index.html. */
function isApp(url) {
  const root = new URL('./', self.location.href).pathname;
  return url.pathname === root || url.pathname === `${root}index.html`;
}

async function cacheFirst(event, cacheName) {
  const cache = await caches.open(cacheName);
  // ignoreVary: a host's "Vary: Origin" would otherwise make the copy stored by the precache
  // (a plain fetch) miss for the page's own module request (which carries an Origin).
  const hit = await cache.match(event.request, { ignoreVary: true });
  if (hit) return hit;
  const response = await fetch(event.request);
  if (isCacheable(response, new URL(event.request.url))) {
    // Not awaited before answering: the page gets the response while the copy is stored. A
    // full disk only loses the copy, never the response.
    event.waitUntil(cache.put(event.request, response.clone()).catch(() => {}));
  }
  return response;
}

async function page(event) {
  const cache = await caches.open(APP_CACHE);
  try {
    const response = await Promise.race([
      fetch(event.request),
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error('timeout')), NETWORK_TIMEOUT_MS);
      }),
    ]);
    const type = response.headers.get('content-type') || '';
    if (response.ok && type.includes('text/html')) {
      // A redirected response can't be replayed for a navigation; store a plain copy.
      const copy = response.redirected
        ? new Response(await response.clone().blob(), {
            status: response.status,
            headers: response.headers,
          })
        : response.clone();
      event.waitUntil(cache.put('./', copy).catch(() => {}));
    }
    return response;
  } catch (err) {
    const cached = await cache.match('./', { ignoreVary: true });
    if (cached) return cached;
    // Timed out with nothing cached yet: wait for the network after all.
    return fetch(event.request).catch(() => {
      throw err;
    });
  }
}
