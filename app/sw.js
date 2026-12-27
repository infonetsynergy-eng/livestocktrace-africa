// Keeps a copy of the app on the phone, so it opens with no signal. Online, the newest version is always used.
const FILES = [
 "./",
 "app.css",
 "app.js",
 "proofs.json",
 "manifest.webmanifest",
 "../lib/qrcode.js",
 "../lib/jsQR.js",
 "../icon.svg",
 "../fonts/barlow-latin-400-normal.woff2",
 "../fonts/barlow-latin-600-normal.woff2",
 "../fonts/barlow-latin-ext-400-normal.woff2",
 "../fonts/barlow-latin-ext-600-normal.woff2",
 "../fonts/barlow-semi-condensed-latin-700-normal.woff2",
 "../fonts/barlow-semi-condensed-latin-ext-700-normal.woff2"
];
self.addEventListener('install', (e) => e.waitUntil(caches.open('app').then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open('app').then((c) => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || Response.error())));
});
