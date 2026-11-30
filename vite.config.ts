import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    define: {
      'process.env.R2_ENDPOINT': JSON.stringify(env.R2_ENDPOINT || ''),
      'process.env.R2_ACCESS_KEY_ID': JSON.stringify(env.R2_ACCESS_KEY_ID || ''),
      'process.env.R2_SECRET_ACCESS_KEY': JSON.stringify(env.R2_SECRET_ACCESS_KEY || ''),
      'process.env.R2_BUCKET_NAME': JSON.stringify(env.R2_BUCKET_NAME || ''),
      'process.env.VITE_R2_PUBLIC_URL': JSON.stringify(env.VITE_R2_PUBLIC_URL || ''),
    },
    server: {
      host: "::",
      port: 8080,
    },
  plugins: [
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
