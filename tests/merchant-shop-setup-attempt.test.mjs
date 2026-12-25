import test from "node:test";
import assert from "node:assert/strict";
import {createShopSetupAttempt} from "../src/utils/shopSetupAttempt.ts";
const photo=new Blob(["sample"]);
function fixture(){
 let mapped=null, verified=0, uploads=0, creates=0, rejectRead=false, lost=false, fail=false;
 const controller=createShopSetupAttempt();
 const api={
   current:()=>true,
   verify:async()=>{verified++;if(rejectRead)throw Error("not verified");return mapped;},
   upload:async()=>{uploads++;return "https://example.invalid/photo"+uploads;},
   create:async url=>{creates++;if(fail)throw Error("rejected");mapped={url};if(lost)throw Error("lost response");return mapped;},
 };
 return {controller,api,counts:()=>[verified,uploads,creates],setLost:()=>lost=true,setFail:v=>fail=v,setRead:v=>rejectRead=v};
}
test("a lost create reply must be reconciled by the next explicit attempt, without replay or reupload",async()=>{
 const f=fixture();f.setLost();
 await assert.rejects(()=>f.controller.run(photo,f.api),/lost response/);
 assert.deepEqual(f.counts(),[1,1,1]);
 assert.deepEqual(await f.controller.run(photo,f.api),{url:"https://example.invalid/photo1"});
 assert.deepEqual(f.counts(),[2,1,1]);
});
test("a verified missing mapping permits a manual retry using the confirmed unchanged upload",async()=>{
 const f=fixture();f.setFail(true);
 await assert.rejects(()=>f.controller.run(photo,f.api));
 f.setRead(true);await assert.rejects(()=>f.controller.run(photo,f.api));assert.deepEqual(f.counts(),[2,1,1]);
 f.setRead(false);f.setFail(false);
 await f.controller.run(photo,f.api);assert.deepEqual(f.counts(),[3,1,2]);
});
test("concurrent submit events do nothing, and stale session cannot continue after upload",async()=>{
 const f=fixture();let release;
 let current=true;
 const api={...f.api,current:()=>current,upload:()=>new Promise(resolve=>{release=resolve})};
 const first=f.controller.run(photo,api);
 await Promise.resolve();
 assert.equal(await f.controller.run(photo,api),null);
 current=false;release("https://example.invalid/photo");
 await assert.rejects(()=>first,/session changed/i);
 assert.deepEqual(f.counts(),[1,0,0]);
});
test("a different selected file does not reuse older URL",async()=>{
 const f=fixture();f.setFail(true);
 await assert.rejects(()=>f.controller.run(photo,f.api));
 f.setFail(false);await f.controller.run(new Blob(["other photo"]),f.api);
 assert.deepEqual(f.counts(),[2,2,2]);
});
