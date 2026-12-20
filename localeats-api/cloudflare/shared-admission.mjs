// SQLite coordination for one API release namespace. No public route or caller-supplied clock.
import { DurableObject } from "cloudflare:workers";
import {DEFAULT_LIMITS} from "../dist/middleware/apiAdmission.js";
const limits=Object.freeze(Object.fromEntries(Object.entries(DEFAULT_LIMITS).filter(([k])=>k!=="maxKeys"&&k!=="windowMs")));
const {windowMs,maxKeys:maxActors}=DEFAULT_LIMITS;
export class SharedPickupAdmission extends DurableObject {
 constructor(ctx,env){
  super(ctx,env);
  ctx.blockConcurrencyWhile(async()=>{
   ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS buckets (scope TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL, until_ms INTEGER NOT NULL, PRIMARY KEY(scope,k))");
  });
 }
 take(kind,actor){
  if(!Object.hasOwn(limits,kind))throw Error("INVALID_ADMISSION_KIND");
  const shared=kind==="all"||kind==="auth";
  if(shared?actor!=="":typeof actor!=="string"||!/^[a-f0-9]{64}$/.test(actor))throw Error("INVALID_ADMISSION_KEY");
  const scope=shared?"global":"actor",key=shared?kind:kind+":"+actor,cap=limits[kind],t=Date.now();
  const sql=this.ctx.storage.sql;
  return this.ctx.storage.transactionSync(()=>{
   let b=sql.exec("SELECT n,until_ms FROM buckets WHERE scope=? AND k=?",scope,key).toArray()[0];
   if(b&&b.until_ms<=t){sql.exec("DELETE FROM buckets WHERE scope=? AND k=?",scope,key);b=undefined;}
   if(!b){
    if(!shared){
     sql.exec("DELETE FROM buckets WHERE scope='actor' AND until_ms<=?",t);
     if(sql.exec("SELECT count(*) AS n FROM buckets WHERE scope='actor'").toArray()[0].n>=maxActors)return {allowed:false,retryAfter:60};
    }
    sql.exec("INSERT INTO buckets(scope,k,n,until_ms) VALUES(?,?,1,?)",scope,key,t+windowMs);
    return {allowed:true,retryAfter:0};
   }
   if(b.n>=cap)return {allowed:false,retryAfter:Math.max(1,Math.min(60,Math.ceil((b.until_ms-t)/1000)))};
   sql.exec("UPDATE buckets SET n=n+1 WHERE scope=? AND k=?",scope,key);
   return {allowed:true,retryAfter:0};
  });
 }
}
export default {fetch(){return new Response(null,{status:404});}};
