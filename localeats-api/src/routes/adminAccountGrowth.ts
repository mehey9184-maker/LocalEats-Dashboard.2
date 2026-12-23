import {Router,type RequestHandler} from "express";
import {getAuth} from "firebase-admin/auth";
import {authenticateAdminFirebase} from "../middleware/authenticateAdminFirebase.js";
import {authorizeSuperAdmin,type SuperAdminRequest} from "../middleware/authorizeSuperAdmin.js";
import {canReadAdminOverview} from "./adminOverview.js";
import {createProviderBudget} from "../lib/providerDeadline.js";
import {createWindowBudget} from "../middleware/apiAdmission.js";

const PAGE_LIMIT=1000;
type AccountRecord={disabled:boolean;metadata:{creationTime:string;lastSignInTime:string}};
type AccountPage={users:AccountRecord[];pageToken?:string};
type Provider=(limit:number)=>Promise<AccountPage>;
const ownerConfig=(env:NodeJS.ProcessEnv=process.env):string|null=>{
 const uid=env.ADMIN_USER_DIRECTORY_OWNER_UID;
 return env.ADMIN_ACCOUNT_GROWTH_ENABLED==="true"&&typeof uid==="string"&&canReadAdminOverview(uid,env)?uid:null;
};
export const canReadAdminAccountGrowth=(uid:string,env:NodeJS.ProcessEnv=process.env)=>ownerConfig(env)===uid;
const formatter=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Johannesburg",year:"numeric",month:"2-digit",day:"2-digit"});
const localDate=(ms:number)=>{const p=formatter.formatToParts(new Date(ms));const get=(k:string)=>p.find(x=>x.type===k)!.value;return get("year")+"-"+get("month")+"-"+get("day")};
const parse=(value:string,now:number)=>{const ms=Date.parse(value);return Number.isFinite(ms)&&ms>0&&ms<=now?localDate(ms):null};
export function buildAccountGrowth(page:AccountPage,now=Date.now()){
 if(!Array.isArray(page.users)||page.users.length>PAGE_LIMIT||page.pageToken)throw Error("INCOMPLETE_ACCOUNT_DIRECTORY");
 const today=localDate(now),end=Date.parse(today+"T00:00:00Z");
 const signup_series=Array.from({length:30},(_,i)=>({date:new Date(end-(29-i)*86400000).toISOString().slice(0,10),signups:0}));
 const byDate=new Map(signup_series.map(x=>[x.date,x]));
 const recentStart=new Date(end-6*86400000).toISOString().slice(0,10);
 let unknownSignup=0,recent=0,disabled=0;
 for(const user of page.users){
  if(user.disabled)disabled++;
  const created=parse(user.metadata.creationTime,now),last=parse(user.metadata.lastSignInTime,now);
  if(!created)unknownSignup++;else{const bucket=byDate.get(created);if(bucket)bucket.signups++}
  if(last&&last>=recentStart&&last<=today)recent++;
 }
 return {as_of:new Date(now).toISOString(),timezone:"Africa/Johannesburg",registered_accounts:page.users.length,
  disabled_accounts:disabled,recent_sign_ins:recent,unknown_signup_dates:unknownSignup,signup_series};
}
const list:Provider=(limit)=>getAuth().listUsers(limit);
export function createAdminAccountGrowthRouter(provider:Provider=list,authenticate:RequestHandler=authenticateAdminFirebase,
 authorize:RequestHandler=authorizeSuperAdmin,owner:()=>string|null=ownerConfig,now=Date.now){
 const router=Router();
 // Additional warm-process protection under the existing shared admission gate.
 // Not a distributed quota or a durable snapshot.
 const budget=createWindowBudget(2,300000,now);
 router.use((_req,res,next)=>{res.set("Cache-Control","no-store");next()});
 const gate:RequestHandler=(req,res,next)=>{
  const r=req as SuperAdminRequest,uid=r.authUser?.uid;
  if(!uid||r.adminUser?.firebase_uid!==uid||r.adminUser.role!=="super_admin"){res.status(403).json({success:false,error:"Forbidden"});return}
  const expected=owner();
  if(!expected){res.status(503).json({success:false,code:"ADMIN_GROWTH_DISABLED",error:"Account growth is not enabled."});return}
  if(uid!==expected){res.status(403).json({success:false,error:"Forbidden"});return}next();
 };
 router.head("/",authenticate,authorize,gate,(_req,res)=>{res.status(405).end()});
 router.get("/",authenticate,authorize,gate,async(req,res)=>{
  if(Object.keys(req.query).length){res.status(400).json({success:false,error:"Invalid account growth request."});return}
  const debit=budget.take("owner-growth",3);
  if(!debit.allowed){res.set("Retry-After",String(debit.retryAfter)).status(429).json({success:false,error:"Wait before refreshing account growth."});return}
  const providerBudget=createProviderBudget(5000);
  try{
   const page=await providerBudget.run(()=>provider(PAGE_LIMIT));
   res.json({success:true,growth:buildAccountGrowth(page,now())});
  }catch(e){
   const incomplete=e instanceof Error&&e.message==="INCOMPLETE_ACCOUNT_DIRECTORY";
   res.status(503).json({success:false,code:incomplete?"ACCOUNT_GROWTH_INCOMPLETE":"ACCOUNT_GROWTH_UNAVAILABLE",error:incomplete?"Account totals require a complete background snapshot.":"Account growth unavailable. Try again."});
  }finally{providerBudget.close()}
 });
 return router;
}
