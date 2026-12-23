const CACHE_NAME = "geoatlas-shell-v10";
const APP_SHELL = [
  "./",
  "./index.html",
  "./sertifika.html",
  "./sertifika.svg",
  "./certificate-background.jpg",
  "./styles.css",
  "./data.js",
  "./joystick.settings.js",
  "./app.js",
  "./manifest.json",
  "./icon.svg"
];
const LEAFLET_ASSETS = [
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await Promise.all(LEAFLET_ASSETS.map(async url => {
      try {
        await cache.add(new Request(url, { mode: "cors", credentials: "omit" }));
      } catch (error) {
        console.warn("Leaflet çevrimdışı önbelleğe alınamadı:", url, error);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter(name => name.startsWith("geoatlas-shell-") && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const isLeafletAsset = LEAFLET_ASSETS.includes(url.href);
  if (url.origin !== self.location.origin && !isLeafletAsset) return;

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (response.ok && (url.origin === self.location.origin || isLeafletAsset)) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      if (request.mode === "navigate") {
        const appPage = await caches.match("./index.html");
        if (appPage) return appPage;
      }
      throw error;
    }
  })());
});
