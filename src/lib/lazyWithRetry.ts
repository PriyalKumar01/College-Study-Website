import { ComponentType, lazy, LazyExoticComponent } from 'react';
import { isChunkLoadError, triggerSingleChunkReload } from '@/components/RouteErrorBoundary';

/**
 * Wraps React.lazy with automatic single-reload recovery when a stale PWA or
 * browser cache requests a dynamic chunk hash that no longer exists on the server.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer();
    } catch (error) {
      if (isChunkLoadError(error)) {
        const reloaded = triggerSingleChunkReload();
        if (reloaded) {
          // Keep Suspense fallback visible while the browser reloads
          return new Promise<{ default: T }>(() => {});
        }
      }
      throw error;
    }
  });
}
