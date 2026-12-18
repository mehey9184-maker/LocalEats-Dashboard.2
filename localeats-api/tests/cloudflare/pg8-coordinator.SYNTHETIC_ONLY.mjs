// SYNTHETIC ONLY. Not mounted in the LocalEats API, never deploy.
import { DurableObject } from "cloudflare:workers";
const limits=Object.freeze({all:1200,auth:600,read:240,write:60,quote:60,notifications:30,pushTest:5});
const windowMs=60000, maxActors=4096;
export class SharedBudget extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    ctx.blockConcurrencyWhile(async()=>{
      ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS buckets (scope TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL, until_ms INTEGER NOT NULL, PRIMARY KEY(scope,k))");
    });
  }
  // Sandbox-only RPC: time supplied exclusively by the synthetic driver. Production must use trusted coordinator time.
  takeAt(kind,actor,t){
    if(!Number.isSafeInteger(t)||t<0||!Object.hasOwn(limits,kind)) throw Error("INVALID_FIXTURE_INPUT");
    const shared=kind==="all"||kind==="auth";
    if(shared ? actor!=="" : typeof actor!=="string"||!/^[a-f0-9]{64}$/.test(actor)) throw Error("INVALID_FIXTURE_KEY");
    const scope=shared?"global":"actor", key=shared?kind:kind+":"+actor, cap=limits[kind];
    let rowsRead=0,rowsWritten=0;
    const exec=(q,...args)=>{const c=this.ctx.storage.sql.exec(q,...args);const rows=c.toArray();rowsRead+=c.rowsRead;rowsWritten+=c.rowsWritten;return rows;};
    const d=this.ctx.storage.transactionSync(()=>{
      let b=exec("SELECT n,until_ms FROM buckets WHERE scope=? AND k=?",scope,key)[0];
      if(b&&b.until_ms<=t){
        exec("DELETE FROM buckets WHERE scope=? AND k=?",scope,key);b=undefined;
      }
      if(!b){
        if(!shared){
          exec("DELETE FROM buckets WHERE scope='actor' AND until_ms<=?",t);
          if(exec("SELECT count(*) AS n FROM buckets WHERE scope='actor'")[0].n>=maxActors)
            return {allowed:false,retryAfter:60};
        }
        exec("INSERT INTO buckets(scope,k,n,until_ms) VALUES(?,?,1,?)",scope,key,t+windowMs);
        return {allowed:true,retryAfter:0};
      }
      if(b.n>=cap)return {allowed:false,retryAfter:Math.max(1,Math.ceil((b.until_ms-t)/1000))};
      exec("UPDATE buckets SET n=n+1 WHERE scope=? AND k=?",scope,key);
      return {allowed:true,retryAfter:0};
    });
    return {...d,rowsRead,rowsWritten};
  }
}
export default {fetch(){return new Response("not a public service",{status:404});}};
