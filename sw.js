const ROOT = new URL(self.registration.scope);
const CACHE_PREFIX = "moj-plan-dnia-pwa:" + ROOT.pathname + ":";
const CACHE = CACHE_PREFIX + "v1";
const INDEX = new URL("index.html", ROOT).href;
self.addEventListener("install", event => {
  // Do not skip waiting automatically: a user may be writing points.
  event.waitUntil(caches.open(CACHE));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Never intercept Firebase or requests carrying PINs/query data.
  if (url.origin !== ROOT.origin || url.search || ![ROOT.pathname, new URL(INDEX).pathname].includes(url.pathname)) return;
  if (request.mode !== "navigate") return; // Version checks always reach hosting.
  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: "no-store" });
      if (response.ok && response.headers.get("content-type")?.includes("text/html")) {
        try { const cache = await caches.open(CACHE); await cache.put(INDEX, response.clone()); } catch {}
      }
      return response;
    } catch (error) {
      const cache = await caches.open(CACHE);
      const saved = await cache.match(INDEX);
      if (saved) return saved;
      throw error;
    }
  })());
});
