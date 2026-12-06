// Network-first. The cache is a fallback for the installed app, and it may hold
// the encrypted dataset. It must never be the only copy of a plaintext archive.
const CACHE = "immy-v3.1";

self.addEventListener("install", (event) => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(
  caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()),
));

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== location.origin) return;
  event.respondWith(fetch(event.request, { cache: "no-store" }).then((response) => {
    if (response.ok && (event.request.mode === "navigate" || /\.(js|css|webmanifest|png|json)$/.test(url.pathname))) {
      const copy = response.clone();
      const key = event.request.mode === "navigate" ? new Request(new URL("./", location).href) : event.request;
      caches.open(CACHE).then((cache) => cache.put(key, copy));
    }
    return response;
  }).catch(() => caches.match(event.request.mode === "navigate" ? new URL("./", location).href : event.request)));
});
