import {Router,type RequestHandler} from "express";
import {authenticateAdminFirebase} from "../middleware/authenticateAdminFirebase.js";
import {authorizeSuperAdmin,type SuperAdminRequest} from "../middleware/authorizeSuperAdmin.js";
import {supabaseAdmin} from "../lib/supabaseAdmin.js";
import {createProviderBudget} from "../lib/providerDeadline.js";
import {ownerOverviewCache} from "../lib/adminOverviewCache.js";

type Period=7|30;
type OverviewProvider=(uid:string,days:Period)=>Promise<unknown>;
const configuredOwner=(env:NodeJS.ProcessEnv=process.env):string|null=>{
 const uid=env.ADMIN_USER_DIRECTORY_OWNER_UID;
 return env.ADMIN_OWNER_OVERVIEW_ENABLED==="true"&&typeof uid==="string"&&uid.length>0&&uid.length<=128&&uid===uid.trim()?uid:null;
};
export const canReadAdminOverview=(uid:string,env:NodeJS.ProcessEnv=process.env)=>configuredOwner(env)===uid;
const readOverview:OverviewProvider=async(actor,days)=>{
 const {data,error}=await supabaseAdmin.rpc("owner_admin_overview",{p_actor_uid:actor,p_days:days});
 if(error)throw Error("OVERVIEW_UNAVAILABLE");
 return data;
};
const object=(v:unknown):Record<string,unknown>=>{
 if(!v||typeof v!=="object"||Array.isArray(v))throw Error("INVALID_OVERVIEW");
 return v as Record<string,unknown>;
};
const count=(v:unknown):number=>{
 if(typeof v!=="number"||!Number.isSafeInteger(v)||v<0)throw Error("INVALID_OVERVIEW");
 return v;
};
const date=(v:unknown):string=>{
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error("INVALID_DATE");
 const t=Date.parse(v+"T00:00:00Z");
 if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==v)throw Error("INVALID_DATE");
 return v;
};
const safeOverview=(value:unknown,days:Period)=>{
 const v=object(value),s=object(v.shops),o=object(v.orders);
 if(v.days!==days||v.timezone!=="Africa/Johannesburg"||v.registered_auth_accounts!==null||v.signup_series!==null||
   typeof v.as_of!=="string"||!Number.isFinite(Date.parse(v.as_of)))throw Error("INVALID_OVERVIEW");
 const start=date(v.period_start),end=date(v.period_end);
 const first=Date.parse(start+"T00:00:00Z"),last=Date.parse(end+"T00:00:00Z");
 if(last-first!==(days-1)*86400000)throw Error("INVALID_DATE_RANGE");
 const shops={total:count(s.total),approved_active:count(s.approved_active),pending_review:count(s.pending_review)};
 if(shops.approved_active+shops.pending_review>shops.total)throw Error("INVALID_SHOP_COUNTS");
 const orders={total:count(o.total),pending:count(o.pending),preparing:count(o.preparing),ready:count(o.ready),
   collected_paid:count(o.collected_paid),cancelled:count(o.cancelled),other:count(o.other)};
 if(orders.pending+orders.preparing+orders.ready+orders.collected_paid+orders.cancelled+orders.other!==orders.total)
   throw Error("INVALID_ORDER_COUNTS");
 if(!Array.isArray(v.order_series)||v.order_series.length!==days)throw Error("INVALID_SERIES");
 const series=v.order_series.map((entry,i)=>{
   const row=object(entry),d=date(row.date);
   if(d!==new Date(first+i*86400000).toISOString().slice(0,10))throw Error("INVALID_SERIES_DATE");
   return {date:d,orders:count(row.orders)};
 });
 if(series.reduce((sum,row)=>sum+row.orders,0)!==orders.total)throw Error("INVALID_SERIES_TOTAL");
 return {as_of:new Date(v.as_of).toISOString(),days,timezone:"Africa/Johannesburg",period_start:start,period_end:end,
  profile_records:count(v.profile_records),registered_auth_accounts:null,signup_series:null,shops,orders,order_series:series};
};
export function createAdminOverviewRouter(provider:OverviewProvider=readOverview,
 authenticate:RequestHandler=authenticateAdminFirebase,authorize:RequestHandler=authorizeSuperAdmin,
 owner:()=>string|null=configuredOwner,
 cacheEnabled:()=>boolean=()=>process.env.ADMIN_OWNER_OVERVIEW_CACHE_ENABLED==="true",
 cache=ownerOverviewCache){
 const router=Router();
 router.use((_req,res,next)=>{res.set("Cache-Control","no-store");next()});
 const gate:RequestHandler=(req,res,next)=>{
   const r=req as SuperAdminRequest,uid=r.authUser?.uid;
   if(!uid||r.adminUser?.firebase_uid!==uid||r.adminUser.role!=="super_admin"){res.status(403).json({success:false,error:"Forbidden"});return}
   const expected=owner();
   if(!expected){cache.invalidate();res.status(503).json({success:false,code:"ADMIN_OVERVIEW_DISABLED",error:"Owner overview is not enabled."});return}
   if(uid!==expected){res.status(403).json({success:false,error:"Forbidden"});return}
   next();
 };
 router.head("/",authenticate,authorize,gate,(_req,res)=>{res.status(405).end()});
 router.get("/",authenticate,authorize,gate,async(req,res)=>{
   const days=req.query.days??"7";
   const refresh=req.query.refresh;
   if(Object.keys(req.query).some(x=>x!=="days"&&x!=="refresh")||(days!=="7"&&days!=="30")||(refresh!==undefined&&refresh!=="1")){
     res.status(400).json({success:false,error:"Select a 7 or 30 day period."});return;
   }
   const r=req as SuperAdminRequest,period=Number(days) as Period;
   const load=async()=>{const budget=createProviderBudget(5000);try{return safeOverview(await budget.run(()=>provider(r.authUser!.uid,period)),period)}finally{budget.close()}};
   try{
    // Auth and active role checks precede every cache read, even warm ones.
    const enabled=cacheEnabled();
    if(!enabled)cache.invalidate();
    const data=enabled?await cache.read(r.authUser!.uid,period,refresh==="1",load):await load();
    res.json({success:true,overview:data});
   }catch{res.status(503).json({success:false,error:"Overview unavailable. Try again."});}
 });
 return router;
}
