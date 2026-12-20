// Candidate-only Cloudflare adapter for the original Express API. Not an activation configuration.
// No local fallback, no caller-selected budget key and no caller-controlled clock.
import http from "node:http";
import {createHmac} from "node:crypto";
import {httpServerHandler} from "cloudflare:node";
import {env} from "cloudflare:workers";
import {createApiApp} from "../dist/server.js";
import {createSharedApiAdmission} from "../dist/middleware/apiAdmission.js";
export {SharedPickupAdmission} from "./shared-admission.mjs";
const fixedNamespace="localeats-pickup-api-v1";
function checkStage(){
 const flags=["PICKUP_WRITES_ENABLED","DELIVERY_WRITES_ENABLED","MERCHANT_AVAILABILITY_WRITES_ENABLED","PICKUP_PAYMENT_SETTINGS_WRITES_ENABLED","PROFILE_WRITES_ENABLED","ADMIN_RIDER_VERIFICATION_WRITES_ENABLED"];
 if(env.LOCALEATS_PREVIEW_READ_ONLY!=="true"||flags.some(k=>env[k]!=="false"))throw Error("STAGE_WRITE_FENCE_REQUIRED");
 // A configured database in this staging-only adapter must match the exact approved stage.
 if(env.SUPABASE_URL!==undefined&&env.SUPABASE_URL!=="https://rgpbdajhlrwfmhopzgzk.supabase.co")throw Error("STAGE_TARGET_REQUIRED");
 if(env.SUPABASE_URL===undefined&&env.SUPABASE_SERVICE_ROLE_KEY!==undefined)throw Error("STAGE_TARGET_REQUIRED");
}
const take=async(kind,uid)=>{
 checkStage();
 const secret=env.ADMISSION_KEY_HEX;
 if(typeof secret!=="string"||!/^[a-f0-9]{64}$/.test(secret)||!env.ADMISSION_BUDGET)throw Error("ADMISSION_CONFIGURATION_REQUIRED");
 const actor=uid?createHmac("sha256",Buffer.from(secret,"hex")).update(uid,"utf8").digest("hex"):"";
 const ns=env.ADMISSION_BUDGET;
 return ns.get(ns.idFromName(fixedNamespace)).take(kind,actor);
};
const handler=httpServerHandler(http.createServer(createApiApp(createSharedApiAdmission(take))));
export default {
 fetch(request,bindings,ctx){
  try{checkStage();}
  catch{return Response.json({success:false,code:"PREVIEW_READ_ONLY",error:"Staging configuration unavailable."},{status:503,headers:{"Cache-Control":"no-store"}});}
  return handler.fetch(request,bindings,ctx);
 }
};
