import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {merchantConnectionHealth} from "../src/services/merchantConnectionHealth.ts";

test("connection status follows authoritative scoped facts rather than browser or legacy socket",()=>{
 const ready={online:true,shopVerified:true,shopVerifiedAt:1000,orderReadNeeded:true,orderReadState:"fresh",lastSuccessAt:1000,now:1000};
 assert.equal(merchantConnectionHealth(ready),"connected");
 assert.equal(merchantConnectionHealth({...ready,online:false}),"offline");
 assert.equal(merchantConnectionHealth({...ready,shopVerified:false}),"connecting");
 assert.equal(merchantConnectionHealth({...ready,orderReadState:"unverified"}),"connecting");
 assert.equal(merchantConnectionHealth({...ready,orderReadState:"failed"}),"degraded");
 assert.equal(merchantConnectionHealth({...ready,orderReadNeeded:false,orderReadState:"unverified"}),"shop-verified");
 assert.equal(merchantConnectionHealth({...ready,orderReadNeeded:false,orderReadState:"failed"}),"degraded");
 assert.equal(merchantConnectionHealth({...ready,now:31001}),"connecting");
 assert.equal(merchantConnectionHealth({...ready,now:999}),"connecting");
 assert.equal(merchantConnectionHealth({...ready,now:61001,orderReadNeeded:false}),"connecting");
 assert.equal(merchantConnectionHealth({...ready,shopVerifiedAt:null}),"connecting");
});
test("no second legacy connectivity probe or fabricated socket acknowledgement",()=>{
 const app=readFileSync("src/App.tsx","utf8");
 const monitor=readFileSync("src/components/ConnectivityMonitor.tsx","utf8");
 assert.doesNotMatch(monitor,/getFreshChannel|\.from\("shops"\)|SUBSCRIBED|Realtime WS/);
 assert.doesNotMatch(app,/supabase\.from\("shops"\)\.select\("id"\)\.limit\(1\)/);
 assert.doesNotMatch(app,/Connection to relay nodes is optimal/);
 assert.match(app,/merchantConnectionHealth\(/);
 const diagnostics=readFileSync("src/components/DiagnosticUtilityModal.tsx","utf8");
 assert.doesNotMatch(diagnostics,/validateFirestoreConnection|supabaseClient\.from\("shops"\)/);
 assert.match(diagnostics,/await verifyShopConnection\(\)/);
});
