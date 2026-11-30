const SHELL_CACHE = "welspun-shell-v1";
const RUNTIME_CACHE = "welspun-media-v1";
const MAX_RUNTIME_ENTRIES = 24;

const SHELL_ASSETS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/images/bg-texture.jpg",
  "/images/mask-group.svg",
  "/images/welspun-logo-blue.png",
  "/images/building.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/index.html"))
    );
    return;
  }

  // Runtime stale-while-revalidate for progress frames & assets
  if (url.pathname.startsWith("/images/progress/")) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkFetch = fetch(request)
          .then(async (res) => {
            if (res.ok) {
              await cache.put(request, res.clone());
              const keys = await cache.keys();
              if (keys.length > MAX_RUNTIME_ENTRIES) {
                await cache.delete(keys[0]);
              }
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request))
  );
});
