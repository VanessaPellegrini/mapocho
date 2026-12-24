const assets = BUILD_FILES;
const prefix = "mapocho-" + self.registration.scope + "-";
const cacheName = prefix + "BUILD_RELEASE";
const files = new Set(
  assets.map((path) => new URL(path, self.registration.scope).href),
);
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assets))),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((k) => k.startsWith(prefix) && k !== cacheName)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = new URL(event.request.url);
  request.hash = "";
  const url =
    request.href === self.registration.scope
      ? new URL("index.html", self.registration.scope).href
      : request.href;
  if (event.request.method !== "GET") return;
  if (url.startsWith(self.registration.scope + "data/tiles/")) {
    event.respondWith(contextTile(url));
    return;
  }
  if (!files.has(url)) return;
  event.respondWith(
    caches
      .open(cacheName)
      .then((cache) => cache.match(url))
      .then((response) => response || fetch(event.request)),
  );
});

async function contextTile(url) {
  const cache = await caches.open(cacheName);
  const saved = await cache.match(url);
  if (saved) return saved;
  const res = await fetch(url);
  if (res.ok) await cache.put(url, res.clone());
  return res;
}
