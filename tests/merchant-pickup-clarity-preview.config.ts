import path from "node:path";
import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
 plugins:[react(),tailwindcss()],base:"./",publicDir:false,
 resolve:{alias:[
  {find:/^\.\.\/services\/MerchantApi$/,replacement:path.resolve("tests/merchant-refinement-api-stub.ts")},
  {find:/^\.\.\/lib\/supabase$/,replacement:path.resolve("tests/merchant-refinement-db-stub.ts")},
 ]},
 define:{"import.meta.env.VITE_PICKUP_ORDERING_ENABLED":JSON.stringify("false"),"import.meta.env.VITE_MERCHANT_FAKE_ORDERS_ENABLED":JSON.stringify("false")},
 build:{outDir:"../merchant-pickup-clarity-preview",emptyOutDir:true,rollupOptions:{input:path.resolve("tests/merchant-pickup-clarity-preview.html")}},
});
