// SYNTHETIC ONLY. Two named local Worker scripts share one DO per test scenario.
// Fake authentication is deliberate, never mount or deploy this code.
let keyPromise;
async function actorKey(uid){const key=await (keyPromise??=crypto.subtle.importKey("raw",new TextEncoder().encode("PG8-SYNTHETIC-KEY-NOT-A-SECRET"),{name:"HMAC",hash:"SHA-256"},false,["sign"]));return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(uid))),x=>x.toString(16).padStart(2,"0")).join("");}
const category=(url,method)=>{
 const path=new URL(url).pathname.toLowerCase().replace(/\/+$/,"");
 if(path==="/api/v1/notifications")return "notifications";
 if(/^\/api\/v1\/push-subscriptions\/[^/]+\/test$/.test(path))return "pushTest";
 if(path==="/api/v1/orders/quote"&&method==="POST")return "quote";
 return ["GET","HEAD"].includes(method)?"read":"write";
};
function json(status,body,retry){const h={"Cache-Control":"no-store"};if(retry)h["Retry-After"]=String(retry);return Response.json(body,{status,headers:h});}
export default {async fetch(req,env){
 const scenario=req.headers.get("x-pg8-fixture");
 if(!scenario||!/^[a-z0-9-]{1,40}$/.test(scenario))return json(400,{code:"FIXTURE_ONLY"});
 if(req.headers.has("Origin")&&req.headers.get("Origin")!=="https://pg8.fixture.invalid")return json(403,{code:"CORS"});
 if(req.method==="OPTIONS")return json(200,{fixture:true});
 const stub=env.BUDGET.get(env.BUDGET.idFromName(scenario));
 const path=new URL(req.url).pathname;
 let calls=0,rowsWritten=0,rowsRead=0;
 async function debit(kind,actor=""){
   calls++;
   if(req.headers.get("x-pg8-fault")==="before-debit")throw Error("FIXTURE_UNAVAILABLE");
   const d=await stub.takeAt(kind,actor,Date.now());
   rowsWritten+=d.rowsWritten;rowsRead+=d.rowsRead;
   if(req.headers.get("x-pg8-fault")==="lost-response")throw Error("FIXTURE_LOST_RESPONSE");
   return d.allowed?null:json(429,{code:"RATE_LIMITED",calls,rowsWritten,rowsRead},d.retryAfter);
 }
 try{
   let deny=await debit("all");if(deny)return deny;
   if(path==="/health")return json(200,{fixture:true,calls,rowsWritten,rowsRead});
   const token=req.headers.get("Authorization")||"";
   if(!token.startsWith("Bearer fb-")||token.length<=10)return json(401,{code:"UNAUTHORIZED",calls,rowsWritten,rowsRead});
   deny=await debit("auth");if(deny)return deny;
   // No caching; fixture revocation is checked afresh on every protected request.
   const uid=token==="Bearer fb-fixture-a"?"fixture-actor-a":token==="Bearer fb-fixture-b"?"fixture-actor-b":token==="Bearer fb-fixture-merchant"?"fixture-merchant":null;
   if(!uid)return json(401,{code:"UNAUTHORIZED",calls,rowsWritten,rowsRead});
   deny=await debit(category(req.url,req.method),await actorKey(uid));if(deny)return deny;
   if(path.startsWith("/api/v1/merchant/")&&uid!=="fixture-merchant")return json(403,{code:"FORBIDDEN",calls,rowsWritten,rowsRead});
   return json(200,{fixture:true,calls,rowsWritten,rowsRead});
 }catch{return json(503,{code:"ADMISSION_UNAVAILABLE",calls,rowsWritten,rowsRead},30);}
}};
