const assets = BUILD_FILES;
const scope = self.registration.scope;
const prefix = "mapocho-" + scope + "-";
const cacheName = prefix + "BUILD_RELEASE";
function requests(entries) {
  return new Map(
    Object.entries(entries).map(([path, { integrity }]) => {
      const url = new URL(path, scope).href;
      return [
        url,
        new Request(url, { integrity, cache: "no-store", redirect: "error" }),
      ];
    }),
  );
}
const core = requests(assets.core);
const tiles = requests(assets.tiles);

self.addEventListener("install", (event) => event.waitUntil(install()));
async function install() {
  const cache = await caches.open(cacheName);
  try {
    await cache.addAll([...core.values()].map((request) => request.clone()));
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
}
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
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.hash = "";
  const path = url.href === scope ? scope + "index.html" : url.href;
  const request = core.get(path) ?? tiles.get(path);
  if (request) event.respondWith(verified(request));
  else if (path.startsWith(scope + "data/tiles/"))
    event.respondWith(Response.error());
});

async function verified(request) {
  const cache = await caches.open(cacheName);
  const saved = await cache.match(request.url);
  if (saved) return saved;
  const response = await fetch(request.clone());
  if (!response.ok) return Response.error();
  await cache.put(request.url, response.clone());
  return response;
}
