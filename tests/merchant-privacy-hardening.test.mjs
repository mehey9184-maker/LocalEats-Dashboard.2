import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
const read=(p)=>readFileSync(p,"utf8");
test("browser build cannot inject private AI or server map credentials and disables public source maps",()=>{
 const config=read("vite.config.ts");
 assert.doesNotMatch(config,/loadEnv|process\.env\.GEMINI_API_KEY|GOOGLE_MAPS_PLATFORM_KEY/);
 assert.match(config,/sourcemap:\s*false/);
 assert.match(config,/pure:\s*\["console.log", "console.info", "console.warn", "console.error", "console.debug"\]/);
 const scanner=read("src/components/AIMenuScannerModal.tsx");
 assert.doesNotMatch(scanner,/GoogleGenAI|VITE_GEMINI_API_KEY|generateContent|\.insert\(|\.setItem\(/);
 assert.match(scanner,/manual menu/i);
});
test("merchant telemetry is local-only, without automatic session replay or remote diagnostic payloads",()=>{
 assert.doesNotMatch(read("src/main.tsx"),/initSentry|captureException/);
 assert.equal(existsSync("src/utils/sentry.ts"),false);
 const handler=read("src/utils/errorHandler.ts");
 assert.doesNotMatch(handler,/sendErrorToSupabaseLogs|captureErrorToSentry|supabase\.from|localStorage\.setItem\(STORAGE_KEY/);
 assert.match(handler,/localStorage\.removeItem\(STORAGE_KEY\)/);
 const modal=read("src/components/DiagnosticUtilityModal.tsx");
 assert.doesNotMatch(modal,/navigator\.userAgent|window\.location\.href/);
 assert.match(modal,/await navigator\.clipboard\.writeText/);
});
test("local diagnostics preserve useful categories but never serialize synthetic arbitrary private input",async()=>{
 const {safeDiagnosticEntry}=await import("../src/utils/diagnosticPrivacy.ts");
 const synthetic="fixture-person@example.invalid synthetic-private-order-001 https://example.invalid/media?token=fixture-only";
 const a=safeDiagnosticEntry("Orders Service",new Error(synthetic+" network timeout"),{code:synthetic,details:synthetic,closeReason:synthetic});
 assert.equal(a.context,"Orders Service");
 assert.equal(a.message,"Request timed out. Please check your connection and retry.");
 assert.equal(a.type,"api_gateway");
 assert.equal(a.code,undefined);
 assert.doesNotMatch(JSON.stringify(a),/fixture-person|private-order|https|token|fixture-only/);
 const b=safeDiagnosticEntry(synthetic,{message:synthetic},{type:"general"});
 assert.equal(b.context,"App notice");
 assert.equal(b.message,"An unexpected notice occurred. Check your connection and retry.");
 assert.doesNotMatch(JSON.stringify(b),/fixture-person|private-order|https|token|fixture-only/);
 const c=safeDiagnosticEntry("Menu Service",{message:"permission denied",code:"42501"},{closeCode:1008});
 assert.equal(c.code,"42501");
 assert.equal(c.closeCode,1008);
 assert.equal(c.message,"Access restricted. Try signing in again or contact support.");
});

test("production console minimization removes payload emission without dropping argument side effects",async()=>{
 const {transformSync}=await import("esbuild");
 const {runInNewContext}=await import("node:vm");
 const code=transformSync("let hits=0;function effect(){hits++;return 'synthetic-private-notice'};console.error(effect());globalThis.hits=hits",{pure:["console.error"],minify:true}).code;
 const sandbox={console:{error(){throw Error("log must not emit")}}};
 runInNewContext(code,sandbox);
 assert.equal(sandbox.hits,1);
});
