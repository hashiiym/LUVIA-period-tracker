// Luvia V1.1 — Minimal Public-Assets-Only Service Worker (PRD §9 & Phase 6)
// STRICT SECURITY INVARIANT:
//   - Caches ONLY public static assets (manifest + app icon).
//   - NEVER caches authenticated HTML, /api/* responses, personal health views,
//     partner summaries, or OAuth/auth callbacks.

const CACHE_NAME = "luvia-public-static-v1";
const PUBLIC_ASSETS = ["/manifest.webmanifest", "/icons/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PUBLIC_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Strictly only intercept allowlisted public static files.
  if (!PUBLIC_ASSETS.includes(url.pathname)) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request)),
  );
});
