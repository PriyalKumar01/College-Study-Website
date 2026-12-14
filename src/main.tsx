// Application entry point and DOM mounting
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { triggerSingleChunkReload } from './components/RouteErrorBoundary'

// Recover cleanly when a stale index/SW requests a missing Vite preload chunk after deployment
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    triggerSingleChunkReload();
  });
}

// Unregister stale Workbox service workers & clear outdated caches that caused stale HTML/chunk failures
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      registration.unregister().catch(() => {});
    }
  }).catch(() => {});

  if ('caches' in window) {
    window.caches.keys().then((keys) => {
      for (const key of keys) {
        if (key.includes('workbox') || key.includes('precache') || key.includes('google-drive-cache')) {
          window.caches.delete(key).catch(() => {});
        }
      }
    }).catch(() => {});
  }
}

createRoot(document.getElementById("root")!).render(
  <App />
);
// Reviewed: academic catalog & interface consistency check (v2.0.147)
