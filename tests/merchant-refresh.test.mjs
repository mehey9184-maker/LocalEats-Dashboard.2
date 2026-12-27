import test from "node:test";
import assert from "node:assert/strict";
import {stripTypeScriptTypes} from "node:module";
import {readFileSync} from "node:fs";
import {createMerchantOrderReadCoordinator} from "../src/services/merchantOrderRecovery.ts";
import {validateMerchantMenu,menuWritesUnavailable} from "../src/services/merchantMenuPolicy.ts";

test("a stuck request releases all waiters and a late result cannot replace the retry",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const reader=createMerchantOrderReadCoordinator();
  reader.activate("A");
  let finish,signal;
  const first=reader.refresh("A",s=>{signal=s;return new Promise(resolve=>finish=resolve)});
  assert.equal(reader.refresh("A",()=>assert.fail()),first);
  await Promise.resolve();
  t.mock.timers.tick(10000);
  assert.equal((await first).kind,"failed");
  assert.ok(signal.aborted);
  assert.deepEqual(await reader.refresh("A",async()=>[2]),{kind:"fresh",rows:[2]});
  finish([1]);
  assert.equal((await first).kind,"failed");
});

test("confirmation supersedes a poll but a different shop cannot cancel it",async()=>{
  const reader=createMerchantOrderReadCoordinator();
  reader.activate("A");
  let signal;
  const poll=reader.refresh("A",s=>{signal=s;return new Promise(()=>{})});
  await Promise.resolve();
  reader.invalidate("B");
  assert.equal(signal.aborted,false);
  reader.invalidate("A");
  const after=reader.refresh("A",async()=>["ready"]);
  assert.equal((await poll).kind,"stale");
  assert.ok(signal.aborted);
  assert.deepEqual((await after).rows,["ready"]);
});

test("menu updates must be complete, unique, priced and scoped",()=>{
  const row={id:1,shop_id:"A",name:"Kota",price:20,is_available:true};
  for(const change of [{shop_id:"B"},{name:" "},{id:""},{id:{}},{price:-1},{price:NaN},{is_available:"false"}]){
    assert.throws(()=>validateMerchantMenu([{...row,...change}],"A"));
  }
  assert.throws(()=>validateMerchantMenu([row,{...row,price:22}],"A"));
  assert.deepEqual(validateMerchantMenu([row,row],"A"),[row]);
  assert.equal(menuWritesUnavailable(),true);
});

// Inject only in-memory transports and a synthetic identity. No SDK starts.
function fixture(fetch,headers=async()=>({})){
  const read=name=>readFileSync(new URL("../src/services/"+name+".ts",import.meta.url),"utf8");
  const code=stripTypeScriptTypes(["merchantPickupPolicy","merchantMenuPolicy","MerchantApi"].map(read).join("\n")
    .replace(/^import .*$/gm,"").replace(/^export /gm,"").replaceAll("import.meta.env","env"));
  const store=new Map();
  const session={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  const auth={currentUser:{uid:"merchant"}};
  const api=Function("env","auth","sessionStorage","getApiAuthHeaders","fetch",code+"\nreturn MerchantApi;")(
    {VITE_PICKUP_ORDERING_ENABLED:"true",VITE_LOCALEATS_API_URL:"http://127.0.0.1"},auth,session,headers,fetch);
  return {api,auth,store};
}
const order={id:"bag",shop_id:"A",status:"pending",revision:0,delivery_type:"collection",
  payment_status:"unpaid",total_price:20,items:[{name:"Kota",quantity:1,unit_price:20,line_total:20}]};

test("lost write response keeps the original command and never auto-replays",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const sent=[];
  const {api,store}=fixture(async(_,options)=>{
    sent.push(options);
    if(sent.length===1)return new Promise(()=>{});
    return Response.json({success:true,replayed:true,order:{...order,status:"preparing",revision:1}});
  });
  const first=api.transitionPickupOrder(order,"accept");
  await Promise.resolve();
  t.mock.timers.tick(15000);
  await assert.rejects(first,/unconfirmed/);
  assert.ok(sent[0].signal.aborted);
  assert.equal(store.size,1);
  await assert.rejects(api.transitionPickupOrder(order,"accept"),/previous action/);
  assert.equal(sent.length,1);
  await api.retryPendingPickupOrder(order);
  assert.equal(sent[1].body,sent[0].body);
  assert.equal(store.size,0);
});

test("headers arriving after deadline cannot start a late write",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  let finish,calls=0;
  const {api}=fixture(()=>calls++,()=>new Promise(resolve=>finish=resolve));
  const pending=api.transitionPickupOrder(order,"accept");
  t.mock.timers.tick(15000);
  await assert.rejects(pending,/unconfirmed/);
  finish({});
  await Promise.resolve();
  assert.equal(calls,0);
});

test("duplicate inbox rows and account changes fail closed",async()=>{
  const {api,auth}=fixture(async()=>Response.json({success:true,orders:[order,order]}));
  await assert.rejects(api.getOrders(),/Duplicate/);
  const read=api.getOrders();
  auth.currentUser=null;
  await assert.rejects(read,/session changed/);
});
