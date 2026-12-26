import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // SECURITY: Never expose R2_ACCESS_KEY_ID or R2_SECRET_ACCESS_KEY to the client bundle!
  // Only public bucket metadata (public CDN URL & bucket name) may be read by Vite.
  return {
    define: {
      'import.meta.env.VITE_R2_PUBLIC_URL': JSON.stringify(
        env.VITE_R2_PUBLIC_URL || 'https://pub-a7a8e9cce7e14983a69b9c28a6487e28.r2.dev'
      ),
      'import.meta.env.VITE_R2_BUCKET_NAME': JSON.stringify(
        env.VITE_R2_BUCKET_NAME || 'college-study-notes'
      ),
    },
    server: {
      host: "127.0.0.1",
      port: 8080,
    },
    plugins: [
      {
        name: 'r2-sync-dev-middleware',
        configureServer(server: any) {
          // Make server-only env vars available to the local Netlify function handler in dev only
          for (const key of [
            'R2_ENDPOINT',
            'R2_ACCESS_KEY_ID',
            'R2_SECRET_ACCESS_KEY',
            'R2_BUCKET_NAME',
            'R2_PUBLIC_URL',
            'SUPABASE_URL',
            'SUPABASE_SERVICE_ROLE_KEY',
            'SUPABASE_ANON_KEY',
            'VITE_SUPABASE_ANON_KEY',
          ]) {
            if (!process.env[key] && env[key]) {
              process.env[key] = env[key];
            }
          }

          server.middlewares.use(async (req: any, res: any, next: any) => {
            const url = req.url?.split('?')[0];
            if (url !== '/api/sync-r2' && url !== '/.netlify/functions/sync-r2') {
              return next();
            }

            let body = '';
            const MAX_BYTES = 8 * 1024 * 1024;
            let tooLarge = false;
            req.on('data', (chunk: any) => {
              body += chunk;
              if (body.length > MAX_BYTES) {
                tooLarge = true;
                req.destroy();
              }
            });
            req.on('end', async () => {
              if (tooLarge) {
                res.writeHead(413, { 'Content-Type': 'application/json' });
                return res.end(JSON.stringify({ success: false, error: 'Payload too large' }));
              }
              try {
                const mod = await import('./netlify/functions/sync-r2.mjs');
                const response = await mod.handler({
                  httpMethod: req.method,
                  headers: req.headers,
                  body,
                });
                res.writeHead(response.statusCode || 200, response.headers || { 'Content-Type': 'application/json' });
                res.end(response.body || '');
              } catch (err: any) {
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: false, error: 'Local sync error' }));
              }
            });
          });
        },
      },
      react(),
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
