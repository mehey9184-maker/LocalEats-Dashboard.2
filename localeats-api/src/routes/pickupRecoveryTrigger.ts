import {timingSafeEqual} from "node:crypto";
import {Router} from "express";
import {beforeFirebaseVerification,afterFirebaseVerification} from "../middleware/apiAdmission.js";

type SweepResult={status:"processed"|"unavailable";recipients:number};
type TriggerOptions={
 run:()=>Promise<SweepResult>;
 enabled?:()=>boolean;
 secret?:()=>string|undefined;
};
export const pickupBackgroundRecoveryEnabled=()=>process.env.PICKUP_BACKGROUND_RECOVERY_ENABLED==="true";
const expectedSecret=()=>process.env.PICKUP_BACKGROUND_RECOVERY_SECRET;
const SECRET=/^[a-f0-9]{64}$/;

// Only a dedicated, randomly generated scheduler credential is accepted.
// No Firebase token, request identity or client-controlled recipient can admit work.
function trusted(authorization:string|undefined,secret:string):boolean{
 if(!authorization||!authorization.startsWith("Bearer "))return false;
 const value=authorization.slice(7);
 if(!SECRET.test(value))return false;
 return timingSafeEqual(Buffer.from(value,"ascii"),Buffer.from(secret,"ascii"));
}

export function makePickupRecoveryTriggerRouter({run,enabled=pickupBackgroundRecoveryEnabled,secret=expectedSecret}:TriggerOptions){
 const router=Router();
 router.post("/",async(req,res)=>{
  res.set("Cache-Control","no-store");
  const key=secret();
  if(!enabled()||!key||!SECRET.test(key)){res.status(404).json({success:false,code:"NOT_FOUND"});return;}
  if(!await beforeFirebaseVerification(res))return;
  if(req.headers.origin!==undefined||!trusted(req.headers.authorization,key)){
   res.status(401).json({success:false,code:"UNAUTHORIZED"});return;
  }
  // Shares the existing per-process/distributed admission budget; no special bypass.
  if(!await afterFirebaseVerification(res,"internal:pickup-recovery"))return;
  const body=req.body as unknown;
  const rawNonEmpty=body===undefined&&(Number(req.headers["content-length"]??0)>0||req.headers["transfer-encoding"]!==undefined);
  if(Object.keys(req.query).length||rawNonEmpty||(body!==undefined&&(body===null||typeof body!=="object"||Array.isArray(body)||Object.keys(body).length!==0))){
   res.status(400).json({success:false,code:"INVALID_REQUEST"});return;
  }
  try{
   const result=await run();
   if(result?.status!=="processed"||!Number.isInteger(result.recipients)||result.recipients<0||result.recipients>5){
    res.status(503).json({success:false,code:"RECOVERY_UNCONFIRMED"});return;
   }
   res.json({success:true,status:"processed",recipients:result.recipients});
  }catch{
   res.status(503).json({success:false,code:"RECOVERY_UNCONFIRMED"});
  }
 });
 return router;
}
