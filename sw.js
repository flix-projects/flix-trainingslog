const CACHE_NAME = "flix-trainingslog-v3";
const APP_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles/utilities.css",
  "./styles/theme.css",
  "./js/seed.js",
  "./js/store.js",
  "./js/analytics.js",
  "./js/charts.js",
  "./js/app.js",
  "./assets/icons/icon.svg",
  "./assets/icons/icon-maskable.svg",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/apple-touch-icon.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Stale-While-Revalidate:
  // - Sofortiger App-Start aus dem lokalen Cache (auch bei schlechtem Empfang im Gym)
  // - Im Hintergrund wird die aktuelle Version von GitHub Pages geladen und gecached
  const cacheKey = req.mode === "navigate" ? "./index.html" : req;

  event.respondWith(
    caches.open(CACHE_NAME).then(async cache => {
      const cached = await cache.match(cacheKey, { ignoreSearch: req.mode === "navigate" });

      const networkFetch = fetch(req)
        .then(res => {
          if (res && res.ok) {
            cache.put(cacheKey, res.clone());
          }
          return res;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkFetch);
        return cached;
      }

      const fresh = await networkFetch;
      if (fresh) return fresh;

      // Fallback für Offline-Navigation
      if (req.mode === "navigate") {
        const fallback = await cache.match("./index.html");
        if (fallback) return fallback;
      }
      return new Response("Offline", { status: 503, statusText: "Offline" });
    })
  );
});
