/**
 * PlaylistBridge — sw.js (v3.1)
 * Service Worker: PWA caching, offline shell, background stability.
 * ─────────────────────────────────────────────────────────────────
 * Strategy:
 *   • App shell (HTML, CSS, JS, icons) → Cache First
 *   • Netlify functions (API calls)    → Network only
 *   • External (Firebase, YouTube)     → Network Only (never cache)
 */

const CACHE_NAME = "pb-shell-v3-12";

/* Files to pre-cache on install — the app shell */
const SHELL_FILES = [
  "/",
  "/index.html",
  "/style.css",
  "/script.js",
  "/ui.js",
  "/player.js",
  "/share-system.js",
  "/sharecard.js",
  "/os.js",
  "/library.css",
  "/library.js",
  "/sessions.html",
  "/sessions.js",
  "/session-wire.js",
  "/session-transport.js",
  "/session-player.js",
  "/match.html",
  "/match.js",
  "/match-view.js",
  "/discovery.js",
  "/dna.js",
  "/dna-worker.js",
  "/music-identity.js",
  "/aura.js",
  "/mood.js",
  "/studio.js",
  "/mood-starters.js",
  "/intelligence-client.js",
  "/graph-client.js",
  "/graph-view.js",
  "/sharing-client.js",
  "/sharing.js",
  "/community.js",
  "/sharing.css",
  "/qr.mjs",
  "/privacy.js",
  "/editor.js",
  "/music.js",
  "/identity.js",
  "/classification.js",
  "/contributions.js",
  "/providers.js",
  "/storage.js",
  "/folders.js",
  "/folder-view.js",
  "/history.js",
  "/portable.js",
  "/site.webmanifest",
  "/favicon.ico",
  "/favicon-32x32.png",
  "/favicon-16x16.png",
  "/android-chrome-192x192.png",
  "/android-chrome-512x512.png",
  "/apple-touch-icon.png",
];

self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((c) =>
        c.addAll(
          SHELL_FILES.map((path) => new Request(path, { cache: "reload" })),
        ),
      ),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => /^pb-(shell|runtime)-/.test(k) && k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    u.origin !== location.origin ||
    u.search ||
    !SHELL_FILES.includes(u.pathname)
  )
    return;
  e.respondWith(
    caches
      .open(CACHE_NAME)
      .then(async (c) => (await c.match(e.request)) || fetch(e.request)),
  );
});
self.addEventListener("message", (e) => {
  if (e.data?.type === "SKIP_WAITING") self.skipWaiting();
});
