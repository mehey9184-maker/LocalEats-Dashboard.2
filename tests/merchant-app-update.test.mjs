import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app = readFileSync(new URL('../src/App.tsx', import.meta.url),'utf8');
const sw = readFileSync(new URL('../src/sw.ts', import.meta.url),'utf8');

test('online navigation checks the current deployment before cached shell, offline shell retained', async () => {
  assert.match(sw,/registerRoute\(/);
  const {freshAppShell} = await import('../src/utils/appUpdate.ts');
  const cached = new Response('old dashboard');
  const latest = new Response('new dashboard');
  let gotCache = 0;
  const request = new Request('https://dashboard.example/');
  assert.equal(await freshAppShell(request, async (req,init) => {
    assert.equal(req,request); assert.equal(init.cache,'no-cache'); return latest;
  }, async()=>{gotCache++;return cached}),latest);
  assert.equal(gotCache,0);
  assert.equal(await freshAppShell(request,async()=>{throw Error('offline')},async()=>cached),cached);
  const forbidden = new Response('Forbidden',{status:403});
  assert.equal(await freshAppShell(request,async()=>forbidden,async()=>cached),forbidden);
  assert.ok(sw.indexOf('registerRoute(') < sw.indexOf('precacheAndRoute(self.'));
  assert.match(sw,/freshAppShell\(request,/);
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
