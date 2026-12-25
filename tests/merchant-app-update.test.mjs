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
