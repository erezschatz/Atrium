// Domo has no service worker. Deno Atrium's Domo had one, and a browser that was
// on this address then would go on showing its old files; this takes its place
// there, once, and removes it.

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) await caches.delete(name);
    await self.registration.unregister();
  })());
});
