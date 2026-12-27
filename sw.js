/*
 * Emperor Admin service worker.
 * Intentionally network-only: authenticated pages and data must not fall back to Cache Storage.
 * Only remove caches belonging to this admin app; never clear unrelated origin caches.
 */
const APP_CACHE_PREFIX = "emperor-admin-";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(APP_CACHE_PREFIX))
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

// No fetch handler: the browser uses the network and never serves cached admin pages.
