// Lightweight zero-cache service worker solely to support native 1-tap PWA installation.
// Intentionally does NOT precache assets or intercept fetches, preventing stale HTML/chunk bugs.
const LEGACY_CACHE_PREFIXES = ['workbox', 'precache', 'google-drive-cache'];

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((key) => LEGACY_CACHE_PREFIXES.some((prefix) => key.includes(prefix)))
            .map((key) => caches.delete(key))
        );
      } catch {
        // Ignore cache cleanup errors
      }
      await self.clients.claim();
    })()
  );
});
