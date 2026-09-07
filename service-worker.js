'use strict';

/* Bump this on every deploy that changes cached app-shell files. The activate
   handler deletes any cache that doesn't match, so this is the entire update
   mechanism - no other versioning is needed. */
const CACHE_VERSION = 'partner-greeting-v1';

/* Local app-shell files only. Remote resources (Google Fonts, Font Awesome,
   html2canvas, jsPDF, Unsplash template photos) are deliberately NOT
   precached or intercepted here - see the fetch handler below. */
const APP_SHELL = [
  './',
  './index.html',
  './logo.png',
  './signature.png',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.filter(n => n !== CACHE_VERSION).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  /* Cross-origin requests (fonts.googleapis.com, cdnjs.cloudflare.com,
     images.unsplash.com, etc.) always go straight to the network - never
     cached or intercepted, so third-party assets can never go stale here. */
  if (url.origin !== self.location.origin) return;

  const isAppShellDoc = req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/');

  if (isAppShellDoc) {
    /* Network-first for the app shell document itself, so a new GitHub Pages
       deploy is picked up immediately when online; cache is only the
       offline fallback. */
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then(cache => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then(res => res || caches.match('./index.html')))
    );
    return;
  }

  /* Other local static assets (logo, signature, icons, manifest) - cache
     first since they rarely change, falling back to network and filling
     the cache for next time. */
  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE_VERSION).then(cache => cache.put(req, copy));
        return res;
      });
    })
  );
});
