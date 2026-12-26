import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app = readFileSync(new URL('../src/App.tsx', import.meta.url),'utf8');
const sw = readFileSync(new URL('../src/sw.ts', import.meta.url),'utf8');

test('navigation selects a verified static release; no API route or premature takeover',()=>{
 assert.match(sw,/request.method!=="GET"\|\|url.origin!==self.location.origin/);
 assert.match(sw,/request.mode==="navigate"&&\(url.pathname==="\/"\|\|url.pathname==="\/index.html"\)/);
 assert.match(sw,/event.respondWith\(releases.navigate\(request\)\)/);
 assert.match(sw,/merchantStaticAssetPath\(url.pathname\)/);
 assert.match(sw,/addEventListener\("install",event=>event.waitUntil\(releases.install\(\)\)\)/);
 assert.match(sw,/await releases.verifyStaged/);
 assert.match(sw,/clients.length!==1/);
 const storage=readFileSync(new URL('../src/utils/merchantStaticRelease.ts',import.meta.url),'utf8');
 assert.match(storage,/await healthy\(selected\)/);assert.match(storage,/byteDigest\(bytes\)===file.digest/);
});
test('subsequent root worker activation prompts rather than erasing notification registration or data', async () => {
  assert.doesNotMatch(app,/registration\.unregister\(\)|caches\.delete\(key\)/);
  const {observeRootUpdate} = await import('../src/utils/appUpdate.ts');
  const worker=()=>({scriptURL:'https://dashboard.example/sw.js'});
  const container=Object.assign(new EventTarget(),{controller:worker()});
  let prompts=0;
  const stop=observeRootUpdate(container,'https://dashboard.example',()=>prompts++);
  container.dispatchEvent(new Event('controllerchange'));
  assert.equal(prompts,0);
  container.controller=worker();
  container.dispatchEvent(new Event('controllerchange'));
  assert.equal(prompts,1);
  container.controller={scriptURL:'https://dashboard.example/firebase-messaging-sw.js'};
  container.dispatchEvent(new Event('controllerchange'));
  assert.equal(prompts,1);
  stop();
  assert.doesNotMatch(app,/registration\.unregister\(\)|caches\.delete\(key\)/);
  assert.match(app,/window\.location\.reload\(\)/);
});

import {createMerchantStaticRelease} from "../src/utils/merchantStaticRelease.ts";
const origin="https://merchant.test", release={build:"test-build",version:"1.0.4"};
const entry={url:"index.html",revision:"html"};
const script={url:"assets/index-D0FDYo2H.js",revision:null};
const icon={url:"pwa-icon-192.png",revision:"0b958b0f23d3bc5341888a7154581def"};
const secondIcon={url:"pwa-icon-512.png",revision:"2c7982ad184e04691ea8d46be0ea4aaf"};
function fixture(manifest) {
 const stores=new Map(), calls=[];
 const storage={async open(name){if(!stores.has(name))stores.set(name,new Map());const m=stores.get(name);return {async put(k,v){m.set(k,v.clone())},async match(k){return m.get(k)?.clone()}}},async keys(){return [...stores.keys()]},async delete(k){return stores.delete(k)}};
 const network=async request=>{const path=new URL(request.url).pathname;calls.push(path);return path.endsWith(".html")?new Response('<html><head><script type="module" src="/assets/index-D0FDYo2H.js"></script></head></html>',{headers:{"content-type":"text/html"}}):path.endsWith(".js")?new Response("console.log(1)",{headers:{"content-type":"application/javascript"}}):new Response(new Uint8Array([1,2,3]),{headers:{"content-type":"image/png"}})};
 return { create:()=>createMerchantStaticRelease({origin,storage,network,manifest,release}),calls };
}
test("identical Vite manifest icon duplicates install once and activate",async()=>{
 const f=fixture([entry,script,icon,secondIcon,{...icon},{...secondIcon}]);
 const worker=f.create(); await worker.install(); await worker.verifyStaged(); await worker.activate();
 assert.equal((await worker.status()).selected.release.build,release.build);
 assert.equal(f.calls.length,4);
 assert.equal((await worker.navigate(new Request(origin))).status,200);
});
test("conflicting revisions for the same path fail closed",()=>{
 const f=fixture([entry,script,icon,{...icon,revision:"different"}]);
 assert.throws(()=>f.create(),/manifest|revision/i); assert.equal(f.calls.length,0);
});
test("normal complete manifest still verifies and operates",async()=>{
 const f=fixture([entry,script,icon]); const worker=f.create(); await worker.install(); await worker.verifyStaged(); await worker.activate(); assert.equal(f.calls.length,3); assert.equal((await worker.status()).selected.release.build,release.build);
});
test("missing HTML or script remains invalid",()=>{
 for(const manifest of [[entry,icon],[script,icon]])assert.throws(()=>fixture(manifest).create(),/manifest/i);
});
