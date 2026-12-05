// Application entry point and DOM mounting
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// Reload once when an updated PWA service worker takes control so stale cached bundles aren't retained
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing) {
      refreshing = true;
      window.location.reload();
    }
  });
}

createRoot(document.getElementById("root")!).render(
  <App />
);
// Reviewed: academic catalog & interface consistency check (v2.0.147)
