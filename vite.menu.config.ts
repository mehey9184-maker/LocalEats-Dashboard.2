import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// A separate entry guarantees the local shop cannot enter the live app.
export default defineConfig({
  publicDir:false, envDir:false,
  plugins:[react(),tailwindcss()],
  build:{outDir:"dist-local",rollupOptions:{input:"local.html"}}
});
