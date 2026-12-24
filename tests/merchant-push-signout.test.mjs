import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
import {
  beginPushRegistration, confirmPushRegistration, installationKey, reconcileMerchantPush,
  retryPushRevocations, signOutWithMerchantPush,
} from "../src/lib/merchantPushState.ts";

const worker=readFileSync("public/firebase-messaging-sw.js","utf8");
const origin="https://dashboard.example";
const cover="https://res.cloudinary.com/qar6mljr/image/upload/w_400,q_auto,f_auto/v123/shop-cover.jpg";
const deferred=()=>Promise.withResolvers();

function fixture({dataSaver,richDisplay=()=>{}}={}) {
  const store=new Map(), local={}, locksByName=new Map(), alerts=[];
  let handler, closed=0;
  const storage=Object.assign(local,{
    getItem:key=>local[key] ?? null,
    setItem:(key,value)=>{local[key]=value;},
    removeItem:key=>{delete local[key];},
  });
  const caches={
    match:async(path,{cacheName})=>{
      if(cacheName==="localeats-notification-settings-v1")return dataSaver?.();
      return store.get(cacheName+new URL(path,origin).pathname)?.clone();
    },
    open:async name=>({put:async(path,response)=>store.set(name+new URL(path,origin).pathname,response.clone())}),
    delete:async name=>{
      for(const key of store.keys())if(key.startsWith(name+"/"))store.delete(key);
    },
  };
  const locks={request(name,options,work){
    if(typeof options==="function"){work=options;options={};}
    const prior=locksByName.get(name);
    if(prior && options.ifAvailable)return Promise.resolve(work(null));
    const next=Promise.resolve(prior).catch(()=>{}).then(()=>work({name}));
    locksByName.set(name,next);
    const release=()=>{if(locksByName.get(name)===next)locksByName.delete(name);};
    next.then(release,release);
    return next;
  }};
  const registration={
    showNotification:async(title,options)=>{
      if(options.image) await richDisplay();
      alerts.push({title,options});
    },
    getNotifications:async()=>alerts.filter(a=>!a.closed).map(a=>({
      ...a.options,close:()=>{a.closed=true;closed++;},
    })),
  };
  const navigator={locks,onLine:false,serviceWorker:{getRegistration:async()=>registration}};
  for(const [key,value] of Object.entries({localStorage:storage,caches,navigator}))
    Object.defineProperty(globalThis,key,{configurable:true,value});
  function restartWorker(){
    const self={navigator,caches,registration,location:{origin},addEventListener:(name,fn)=>{if(name==="push")handler=fn;}};
    vm.runInNewContext(worker,{self,URL,importScripts:()=>{},firebase:{initializeApp:()=>{},messaging:()=>{}},clients:{matchAll:async()=>[]}});
  }
  restartWorker();
  return {navigator,storage,caches,alerts,restartWorker,closed:()=>closed,async push(installation,options={}){
    const pending=[];
    handler({data:{json:()=>({from:"281496568360",data:{type:"pickup_new_order",
      order_id:"synthetic-order",shop_name:"Synthetic shop",installation_id:installation,...options}})},
      waitUntil:p=>pending.push(p)});
    await Promise.all(pending);
  }};
}

async function enable(uid) {
  const attempt=await beginPushRegistration(uid,true,()=>true);
  assert.equal(await confirmPushRegistration(attempt,()=>true,async canSend=>canSend()),true);
  return attempt;
}

test("offline sign-out clears alerts before auth, survives worker restart and fences an old account or login",async()=>{
  const f=fixture();
  const old=await enable("merchant-a");
  await f.push(old.installation,{shop_cover_url:cover});
  await f.push(old.installation,{type:"merchant_push_test",test_id:"synthetic-test"});
  assert.equal(f.alerts.length,2);
  await signOutWithMerchantPush("merchant-a",async()=>{
    assert.equal(f.closed(),2);
    assert.equal(f.storage.getItem(installationKey("merchant-a")),null);
  },async()=>assert.fail("offline must not reach server"));
  f.restartWorker();
  await f.push(old.installation);
  await f.push(old.installation,{type:"merchant_push_test",test_id:"late-test"});
  await f.push(undefined);
  const other=await enable("merchant-b");
  const restored=await enable("merchant-a");
  assert.notEqual(restored.installation,old.installation);
  await f.push(old.installation,{shop_cover_url:cover});
  await f.push(other.installation);
  assert.equal(f.alerts.length,2);
  await f.push(restored.installation);
  assert.equal(f.alerts.length,3);
});

test("a pending server PUT cannot restore display; failed cleanup is retried for the original installation",async()=>{
  const f=fixture();
  const attempt=await beginPushRegistration("merchant-a",true,()=>true);
  const started=deferred(), response=deferred();
  const operation=confirmPushRegistration(attempt,()=>true,async canSend=>{
    assert.equal(await canSend(),true);
    started.resolve();return response.promise;
  });
  await started.promise;
  await f.push(attempt.installation);
  f.navigator.onLine=true;
  await signOutWithMerchantPush("merchant-a",async()=>{},
    async()=>assert.fail("DELETE must not overtake the in-flight PUT"));
  response.resolve(true);
  assert.equal(await operation,false);
  await f.push(attempt.installation);
  assert.equal(f.alerts.length,0);
  const calls=[];
  await retryPushRevocations("merchant-b",async()=>assert.fail("wrong account"));
  await retryPushRevocations("merchant-a",async id=>{calls.push(id);return false;});
  await retryPushRevocations("merchant-a",async id=>{calls.push(id);return true;});
  await retryPushRevocations("merchant-a",async()=>assert.fail("acknowledged deletion should not retry"));
  assert.deepEqual(calls,[attempt.installation,attempt.installation]);
});

test("sign-out during image settings lookup prevents both image and text display",async()=>{
  const entered=deferred(), settings=deferred();
  const f=fixture({dataSaver:()=>{entered.resolve();return settings.promise;}});
  const current=await enable("merchant-a");
  const display=f.push(current.installation,{shop_cover_url:cover});
  await entered.promise;
  await signOutWithMerchantPush("merchant-a",async()=>{},async()=>false);
  settings.resolve();
  await display;
  assert.equal(f.alerts.length,0);
});

test("auth account change clears the prior permission even if the next account never enables push",async()=>{
  const f=fixture();
  const current=await enable("merchant-a");
  await reconcileMerchantPush("merchant-b",()=>true);
  await f.push(current.installation);
  assert.equal(f.alerts.length,0);
});

test("an opt-in queued by another tab during sign-out cannot create a new installation",async()=>{
  fixture();
  const authClearing=deferred(), authCleared=deferred();
  const logout=signOutWithMerchantPush("merchant-a",async()=>{
    authClearing.resolve();await authCleared.promise;
  },async()=>false);
  await authClearing.promise;
  const queued=beginPushRegistration("merchant-a",true,()=>true);
  authCleared.resolve();
  await logout;
  assert.equal(await queued,undefined);
});
