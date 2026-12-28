import test from "node:test";
import assert from "node:assert/strict";
import {build} from "esbuild";
import {createRequire} from "node:module";
import {merchantRequestDeadline} from "../src/services/merchantRequestDeadline.ts";
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
test("deadline releases stalled auth and prevents an obsolete continuation from dispatching",async()=>{
 const auth=deferred();let dispatched=false;
 await assert.rejects(merchantRequestDeadline(async(_signal,check)=>{await auth.promise;check();dispatched=true;},()=>true,2),/timed out/i);
 auth.resolve();await new Promise(r=>setImmediate(r));assert.equal(dispatched,false);
});
const compiled=await build({entryPoints:["src/services/MerchantApi.ts"],bundle:true,write:false,platform:"node",format:"cjs",define:{"import.meta.env.VITE_LOCALEATS_API_URL":"\"https://fixture.invalid\"","import.meta.env.VITE_PICKUP_ORDERING_ENABLED":"\"false\""},plugins:[{name:"offline-auth",setup(b){b.onResolve({filter:/\.\.\/lib\/(firebase|apiAuth)$/},args=>({path:args.path,namespace:"fake"}));b.onLoad({filter:/.*/,namespace:"fake"},args=>({contents:args.path.endsWith("firebase")?"export const auth = globalThis.__merchantDeadlineAuth;":"export const getApiAuthHeaders=()=>globalThis.__merchantDeadlineHeaders();",loader:"js"}));}}]});
function fixture(){
 // Give the mock auth/hash preparation time to dispatch under the parallel full suite.
 // An explicitly unresolved transport still must time out; the production 12s deadline is unchanged.
 const originalTimer=globalThis.setTimeout;
 globalThis.setTimeout=(callback,delay,...args)=>originalTimer(callback,delay===12000?150:delay===600?5:delay,...args);
 const old={fetch:globalThis.fetch,window:globalThis.window,storage:globalThis.localStorage,sessionStorage:globalThis.sessionStorage};
 const events=[],calls=[],shop={id:"shop",owner_id:"A",approval_status:"approved",menu_editing_enabled:true,menu_photos_enabled:true,is_active:true,availability_revision:1};
 const controls={headers:async()=>({Authorization:"fixture"}),read:async()=>response({shop}),menu:async()=>response({success:true,menu_items:[]}),write:async()=>new Promise(()=>{})};
 const storage=new Map(),auth={currentUser:{uid:"A"}};
 globalThis.__merchantDeadlineAuth=auth;globalThis.__merchantDeadlineHeaders=()=>controls.headers();
 globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 globalThis.sessionStorage=globalThis.localStorage;
 globalThis.window={dispatchEvent:e=>{events.push(e.type);return true;}};
 function response(data,status=200){return {ok:status===200,status,headers:{get:name=>name.toLowerCase()==="content-type"?"application/json":null},json:async()=>data};}
 globalThis.fetch=(url,options)=>{calls.push([url,options]);return url.endsWith("/merchant/shop")?controls.read():url.endsWith("/menu")?controls.menu():controls.write();};
 const reload=()=>{const mod={exports:{}};new Function("require","module","exports",compiled.outputFiles[0].text)(createRequire(import.meta.url),mod,mod.exports);return mod.exports.MerchantApi;};
 return {api:reload(),reload,storage,shop,controls,response,calls,events,auth,restore(){globalThis.setTimeout=originalTimer;globalThis.fetch=old.fetch;globalThis.window=old.window;globalThis.localStorage=old.storage;globalThis.sessionStorage=old.sessionStorage;delete globalThis.__merchantDeadlineAuth;delete globalThis.__merchantDeadlineHeaders;}};
}
test("shared shop lookup times out during body parsing; retry is a new read and late result is ignored",async()=>{
 const f=fixture();try{
 const body=deferred();f.controls.read=async()=>({...f.response({shop:f.shop}),json:()=>body.promise});
 const one=f.api.getMerchantShop(),two=f.api.getMerchantShop();
 const results=await Promise.allSettled([one,two]);assert.ok(results.every(x=>x.status==="rejected"));assert.equal(f.calls.length,1);
 assert.equal(f.calls[0][1].signal.aborted,true);
 f.controls.read=async()=>f.response({shop:{...f.shop,name:"New"}});
 assert.equal((await f.api.getMerchantShop()).name,"New");assert.equal(f.calls.length,2);
 body.resolve({shop:{...f.shop,name:"Obsolete"}});await new Promise(r=>setImmediate(r));
 }finally{f.restore();}
});
test("unknown menu mutation unlocks request but no second write is dispatched until verified item appears",async()=>{
 const f=fixture();try{
 await assert.rejects(f.api.writeMenuItem("shop","new","create",{name:"Meal",price:25,is_available:true}),/unconfirmed/i);
 assert.equal(f.calls.filter(([url])=>url.endsWith("/menu/item")).length,1);assert.ok(f.events.includes("merchant-menu-uncertain"));
 await f.api.getMenuItems("shop",true);
 await assert.rejects(f.api.writeMenuItem("shop","other","create",{name:"Meal",price:25,is_available:true}),/unconfirmed/i);
 assert.equal(f.calls.filter(([url])=>url.endsWith("/menu/item")).length,1);
 const row={id:"new",shop_id:"shop",name:"Meal",price:25,is_available:true};
 f.controls.menu=async()=>f.response({success:true,menu_items:[row]});
 await f.api.getMenuItems("shop",true);
 f.controls.write=async()=>f.response({success:true,item:{...row,price:26}});
 assert.equal((await f.api.writeMenuItem("shop","new","update",{price:26},{price:25})).price,26);
 assert.equal(f.calls.filter(([url])=>url.endsWith("/menu/item")).length,2);
 }finally{f.restore();}
});
test("unknown availability mutation requires a fresh revision and explicit new action; no automatic replay",async()=>{
 const f=fixture();try{
 await assert.rejects(f.api.setAvailability("shop",false),/unconfirmed/i);
 await assert.rejects(f.api.setAvailability("shop",false),/previous availability/i);
 assert.equal(f.calls.filter(([url])=>url.endsWith("/availability")).length,1);
 f.shop.availability_revision=2;f.shop.is_active=false;
 await assert.rejects(f.api.setAvailability("shop",true),/previous availability/i);
 f.controls.write=async()=>f.response({success:true,shop:{...f.shop,is_active:true,availability_revision:3}});
 assert.equal((await f.api.setAvailability("shop",true)).is_active,true);
 assert.equal(f.calls.filter(([url])=>url.endsWith("/availability")).length,2);
 }finally{f.restore();}
});

test("reload recovers prior menu marker without saving raw form contents; blocked storage prevents dispatch",async()=>{
 const f=fixture();try{
 const sensitiveText="Example private unsent text";
 await assert.rejects(f.api.writeMenuItem("shop","new","create",{name:sensitiveText,price:25,is_available:true}),/unconfirmed/i);
 assert.ok([...f.storage.keys()].some(key=>key.startsWith("localeats_merchant_uncertain_v1:menu:")));
 assert.ok([...f.storage.values()].every(value=>!value.includes(sensitiveText)));
 const reloaded=f.reload();
 await assert.rejects(reloaded.writeMenuItem("shop","other","create",{name:"Meal",price:25,is_available:true}),/unconfirmed/i);
 assert.equal(f.calls.filter(([url])=>url.endsWith("/menu/item")).length,1);
 globalThis.sessionStorage={getItem(){throw Error("denied");},setItem(){throw Error("denied");},removeItem(){throw Error("denied");}};
 const storageBlocked=f.reload();assert.equal((await storageBlocked.getMerchantShop()).id,"shop");
 await assert.rejects(storageBlocked.writeMenuItem("shop","other","create",{name:"Meal",price:25,is_available:true}),/storage/i);
 assert.equal(f.calls.filter(([url])=>url.endsWith("/menu/item")).length,1);
 }finally{f.restore();}
});


test("a transient shop response retries once, shares the read, and still needs authoritative ownership",async()=>{
 const f=fixture();try{
  let reads=0;f.controls.read=async()=>++reads===1?f.response({error:"Shop temporarily unavailable"},503):f.response({shop:f.shop});
  const [a,b]=await Promise.all([f.api.getMerchantShop(),f.api.getMerchantShop()]);
  assert.equal(a.id,"shop");assert.equal(b.owner_id,"A");assert.equal(f.calls.length,2);
  f.controls.read=async()=>f.response({error:"Forbidden"},403);
  await assert.rejects(f.api.getMerchantShop(),/Forbidden/);assert.equal(f.calls.length,3);
 }finally{f.restore();}
});

test("persistent shop failure remains closed and rate-limited responses do not retry",async()=>{
 const f=fixture();try{
  f.controls.read=async()=>f.response({error:"Unavailable"},503);
  await assert.rejects(f.api.getMerchantShop());assert.equal(f.calls.length,2);
  f.controls.read=async()=>f.response({error:"Slow down"},429);
  await assert.rejects(f.api.getMerchantShop());assert.equal(f.calls.length,3);
 }finally{f.restore();}
});


test("shop Retry-After and authentication changes prevent another request",async()=>{
 const f=fixture();try{
  f.controls.read=async()=>({...f.response({error:"Unavailable"},503),headers:{get:name=>name.toLowerCase()==="content-type"?"application/json":name.toLowerCase()==="retry-after"?"60":null}});
  await assert.rejects(f.api.getMerchantShop());assert.equal(f.calls.length,1);
 }finally{f.restore();}
});
test("an account change during the failed read prevents any retry",async()=>{
 const f=fixture();try{
  f.controls.read=async()=>{f.auth.currentUser={uid:"B"};return f.response({error:"Unavailable"},503);};
  await assert.rejects(f.api.getMerchantShop());assert.equal(f.calls.length,1);
 }finally{f.restore();}
});
