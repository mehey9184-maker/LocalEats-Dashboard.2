import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [
      react(), 
      tailwindcss(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        // The large install PNG stays available to the manifest on demand.
        includeManifestIcons: false,
        manifest: {
          short_name: "LocalEats",
          name: "LocalEats",
          icons: [
            {
              src: "logo.png", // Assuming logo.png is large enough, or icon.svg
              sizes: "192x192 512x512",
              type: "image/png",
              purpose: "any maskable"
            }
          ],
          start_url: "/",
          background_color: "#faf9f8",
          display: "standalone",
          theme_color: "#FF5A36",
          description: "LocalEats Platform for ordering and selling."
        },
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,woff}'],
          // Keep the kitchen, menu and sign-in available without installing optional tools.
          globIgnores: ["logo.png", "assets/{maps,LeafletMap,Marketing,ShopProfile,CreateShopOnboarding,Insights,Coupons,PaymentHistory,DiagnosticUtilityModal,ShopDiagnosticPanel,jspdf*,html2canvas*,purify*,index.es*,sentry*}-*.js"],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        }
      })
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            const file = id.replaceAll('\\','/');
            if (file.includes("commonjsHelpers") || /\/node_modules\/(react|react-dom|scheduler)\//.test(file)) return "react-runtime";
            if (/\/node_modules\/(framer-motion|motion-dom|motion-utils|lucide-react)\//.test(file)) return "ui";
            if (file.includes("/node_modules/@firebase/firestore/")) return "document-store";
            if (file.includes("/node_modules/@firebase/")) return "session";
            if (file.includes("/node_modules/leaflet/")) return "maps";
          }
        }
      },
    },
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GOOGLE_MAPS_PLATFORM_KEY': JSON.stringify(env.GOOGLE_MAPS_PLATFORM_KEY || env.VITE_GOOGLE_MAPS_PLATFORM_KEY || ''),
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
