import path from "node:path";
import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({plugins:[react(),tailwindcss()],base:"./",publicDir:false,build:{outDir:"../preview",emptyOutDir:true,rollupOptions:{input:path.resolve("tests/merchant-update-preview.html")}}});
