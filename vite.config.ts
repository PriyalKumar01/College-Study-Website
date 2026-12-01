import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    define: {
      'import.meta.env.VITE_R2_ENDPOINT': JSON.stringify(env.VITE_R2_ENDPOINT || env.R2_ENDPOINT || 'https://0e29ff67bb5ea79e31b85e677e5de3eb.r2.cloudflarestorage.com'),
      'import.meta.env.VITE_R2_ACCESS_KEY_ID': JSON.stringify(env.VITE_R2_ACCESS_KEY_ID || env.R2_ACCESS_KEY_ID || '05edaddd4549070d37c45b2f058a5abf'),
      'import.meta.env.VITE_R2_SECRET_ACCESS_KEY': JSON.stringify(env.VITE_R2_SECRET_ACCESS_KEY || env.R2_SECRET_ACCESS_KEY || '905b2538315146f46266f8c616108a4a33bd97dff01669b4f35cae1c8c6d6465'),
      'import.meta.env.VITE_R2_BUCKET_NAME': JSON.stringify(env.VITE_R2_BUCKET_NAME || env.R2_BUCKET_NAME || 'college-study-notes'),
      'import.meta.env.VITE_R2_PUBLIC_URL': JSON.stringify(env.VITE_R2_PUBLIC_URL || 'https://pub-a7a8e9cce7e14983a69b9c28a6487e28.r2.dev'),
      'process.env.R2_ENDPOINT': JSON.stringify(env.VITE_R2_ENDPOINT || env.R2_ENDPOINT || 'https://0e29ff67bb5ea79e31b85e677e5de3eb.r2.cloudflarestorage.com'),
      'process.env.R2_ACCESS_KEY_ID': JSON.stringify(env.VITE_R2_ACCESS_KEY_ID || env.R2_ACCESS_KEY_ID || '05edaddd4549070d37c45b2f058a5abf'),
      'process.env.R2_SECRET_ACCESS_KEY': JSON.stringify(env.VITE_R2_SECRET_ACCESS_KEY || env.R2_SECRET_ACCESS_KEY || '905b2538315146f46266f8c616108a4a33bd97dff01669b4f35cae1c8c6d6465'),
      'process.env.R2_BUCKET_NAME': JSON.stringify(env.VITE_R2_BUCKET_NAME || env.R2_BUCKET_NAME || 'college-study-notes'),
      'process.env.VITE_R2_PUBLIC_URL': JSON.stringify(env.VITE_R2_PUBLIC_URL || 'https://pub-a7a8e9cce7e14983a69b9c28a6487e28.r2.dev'),
    },
    server: {
      host: "::",
      port: 8080,
    },
  plugins: [
    {
      name: 'r2-sync-dev-middleware',
      configureServer(server: any) {
        server.middlewares.use(async (req: any, res: any, next: any) => {
          const url = req.url?.split('?')[0];
          if (url !== '/api/sync-r2' && url !== '/.netlify/functions/sync-r2') {
            return next();
          }
          if (req.method === 'OPTIONS') {
            res.writeHead(204, {
              'Access-Control-Allow-Origin': '*',
              'Access-Control-Allow-Methods': 'POST, OPTIONS',
              'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            });
            return res.end();
          }
          if (req.method !== 'POST') {
            res.writeHead(405, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({ success: false, error: 'Method Not Allowed' }));
          }
          let body = '';
          req.on('data', (chunk: any) => { body += chunk; });
          req.on('end', async () => {
            try {
              const mod = await import('./netlify/functions/sync-r2.mjs');
              const parsed = JSON.parse(body || '{}');
              const data = await mod.syncSingleFileToR2(parsed.fileUrl);
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify(data));
            } catch (err: any) {
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ success: false, error: err?.message || 'Sync error' }));
            }
          });
        });
      },
    },
    react(),
    VitePWA({
      selfDestroying: false,
      registerType: 'autoUpdate',
      strategies: 'generateSW',
      injectRegister: 'auto',
      includeAssets: ['icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'College Study - College Notes & Resources',
        short_name: 'College Study',
        description: 'Access college notes, study materials, and resources for B.Tech, MBA, and BBA students',
        theme_color: '#ffffffff',
        background_color: '#ffffffff',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,jpeg}'],
        maximumFileSizeToCacheInBytes: 50 * 1024 * 1024, // 50MB
        navigateFallbackDenylist: [/^\/api\//, /^\/\.netlify\//],
        sourcemap: false,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/drive\.google\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-drive-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 7 // 7 days
              }
            }
          }
        ]
      }
    })
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
};
});
