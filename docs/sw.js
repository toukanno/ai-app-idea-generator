// Network first, so a new article is never hidden by an old copy.
// The copy of a page that was opened before is used only when there is no connection.
const store = "pages-v1";
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(store)
      .then((c) => c.add("index.html"))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
async function keep(request, response) {
  const cache = await caches.open(store);
  const url = new URL(request.url);
  // One copy per file: drop the versions that the new one replaces.
  for (const old of await cache.keys())
    if (
      new URL(old.url).pathname === url.pathname &&
      old.url !== url.origin + url.pathname + url.search
    )
      await cache.delete(old);
  await cache.put(url.origin + url.pathname + url.search, response);
}
self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || !request.url.startsWith(registration.scope))
    return;
  e.respondWith(
    (async () => {
      try {
        const response = await fetch(request);
        if (response.ok && !response.redirected) {
          const page = request.mode === "navigate";
          const url = new URL(request.url);
          // Searches and filters are the same page.
          const key = page ? new Request(url.origin + url.pathname) : request;
          e.waitUntil(keep(key, response.clone()));
        }
        return response;
      } catch (error) {
        const cache = await caches.open(store);
        const hit =
          (await cache.match(request, { ignoreSearch: true })) ||
          (request.mode === "navigate" && (await cache.match("index.html")));
        if (hit) return hit;
        throw error;
      }
    })(),
  );
});
