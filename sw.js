/* Phone Factory service worker — caches the game shell (page + local
   assets) so the installed PWA loads offline. The page itself is
   network-first (so updates reach players); local assets are
   cache-first. External resources (three.js CDN, Google Fonts) are
   never cached — they are fetched from the network as usual.
   v2 (2026-11-29 repair): the v1 precache list still named the three
   reference photos deleted in the Nov 29 cleanup (ref-hall/pink/row),
   and cache.addAll() rejects if ANY entry 404s — so the worker could
   never install or update again, and phones kept the stale v1 cache
   forever. v2 drops the deleted files, precaches the actual live
   background (ref-bg-1.webp, missing from v1), and the new cache
   name makes the activate handler purge the v1 cache on takeover.
   v3 (2026-11-29 icon fix): manifest.json replaced by manifest.webmanifest with the new coyote icon set; cache renamed so phones refetch the new icons.
   v4 (2026-11-29 icon fix follow-up): icon links now point at real files (iOS ignores data: apple-touch-icon); favicon-32 added to precache.
   v5 (2026-12-01 new icon): coyote icon set replaced by the almost-assembled phone-layers artwork; cache renamed so phones refetch the new icons. */
var CACHE = "phone-factory-v5";
var SHELL = [
  "./",
  "./index.html",
  "./assets/manifest.webmanifest",
  "./assets/favicon-32.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/hero-factory.webp",
  "./assets/lin-sheet.webp",
  "./assets/lin-era1.webp",
  "./assets/lin-era3.webp",
  "./assets/lin-era5.webp",
  "./assets/ref-bg-1.webp"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return; // external: network only
  if (event.request.mode === "navigate") {
    // Page: network first, fall back to the cached shell when offline.
    event.respondWith(
      fetch(event.request).then(function (resp) {
        var copy = resp.clone();
        caches.open(CACHE).then(function (cache) { cache.put("./index.html", copy); });
        return resp;
      }).catch(function () { return caches.match("./index.html"); })
    );
    return;
  }
  // Local assets: cache first, populate the cache on a miss.
  event.respondWith(
    caches.match(event.request).then(function (hit) {
      if (hit) return hit;
      return fetch(event.request).then(function (resp) {
        if (resp && resp.ok) {
          var copy = resp.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        }
        return resp;
      });
    })
  );
});
