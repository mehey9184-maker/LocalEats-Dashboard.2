// SYNTHETIC ONLY. Never deploy this entrypoint or its Wrangler config.
// Import the exact candidate; mock only external Firebase/Supabase provider calls.
import handler from "../../cloudflare/api-preview.mjs";
import {authAdmin} from "../../dist/lib/firebaseAdmin.js";
import {supabaseAdmin} from "../../dist/lib/supabaseAdmin.js";
if(process.env.CI_FIXTURE_ONLY!=="true"||process.env.FIREBASE_PRIVATE_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY)throw Error("FIXTURE_ISOLATION_REQUIRED");
authAdmin.verifyIdToken=async(token,revoked)=>{
 if(revoked!==true)throw Error("revocation check required");
 if(token==="merchant"||token==="alias")return {uid:"merchant",firebase:{sign_in_provider:"password"}};
 if(token==="other")return {uid:"other",firebase:{sign_in_provider:"password"}};
 throw Error("revoked fixture");
};
supabaseAdmin.from=(table)=>{
 const filters=[];
 const result=()=>{
  if(table==="shops")return {data:filters.some(([k,v])=>k==="owner_id"&&v==="merchant")?[{id:"shop-A",owner_id:"merchant",archived_at:null,approval_status:"approved",availability_revision:1,is_active:false}]:[],error:null};
  if(table!=="shops_with_availability")throw Error("unexpected fixture table");
  return {data:{id:"shop-A",name:"Shop A",archived_at:null,approval_status:"approved",is_active:false,effective_is_active:false,availability_revision:1},error:null};
 };
 const q={select:()=>q,eq:(k,v)=>{filters.push([k,v]);return q;},is:(k,v)=>{filters.push([k,v]);return q;},limit:()=>q,maybeSingle:async()=>result(),then:resolve=>Promise.resolve(result()).then(resolve)};
 return q;
};
export default handler;
