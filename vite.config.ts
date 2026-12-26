import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {randomUUID} from 'node:crypto';
const merchantBuildId=(process.env.VERCEL_GIT_COMMIT_SHA||"local")+"-"+randomUUID();
import {defineConfig} from 'vite';

import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(), 
      tailwindcss(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'prompt',
        injectRegister: 'inline',
        manifest: {
          short_name: "LocalEats Shop",
          name: "LocalEats Merchant Dashboard",
          icons: [
            {
              src: "/pwa-icon-192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any"
            },
            {
              src: "/pwa-icon-512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any"
            }
          ],
          start_url: "/",
          background_color: "#faf9f8",
          display: "standalone",
          theme_color: "#FF5A36",
          description: "LocalEats Merchant Dashboard for managing your shop, menu and pickup preparation."
        },
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,woff}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        }
      })
    ],
    build: {
      chunkSizeWarningLimit: 1000,
      sourcemap: false,
    },
    // No browser console payloads or private server credential substitutions.
    // Pure calls are removed by production minification without dropping argument side effects.
    esbuild: { pure: ["console.log", "console.info", "console.warn", "console.error", "console.debug"] },
    define: {
      __MERCHANT_APP_BUILD_ID__: JSON.stringify(merchantBuildId),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
      dedupe: ['react', 'react-dom'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
