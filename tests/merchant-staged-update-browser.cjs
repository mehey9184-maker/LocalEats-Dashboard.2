/** Actual Chromium, isolated loopback, fictional static releases only. */
const {createServer}=require('node:http');
const {chromium}=require('playwright');
const {build}=require('esbuild');
const assert=require('node:assert/strict');
const ids=['A','B','C'];
const manifest=id=>[{url:'index.html',revision:id.toLowerCase().repeat(32)},{url:'assets/app-'+id.repeat(8)+'.js',revision:null},{url:'assets/lazy-'+id.repeat(8)+'.js',revision:null},{url:'assets/app-'+id.repeat(8)+'.css',revision:null}];
const html=id=>'<!doctype html><html><head><title>'+id+'</title><script type="module" src="/assets/app-'+id.repeat(8)+'.js"></script><link rel="stylesheet" href="/assets/app-'+id.repeat(8)+'.css"></head><body><main>shell '+id+'</main></body></html>';
(async()=>{
 const workers={};
 const helper=await build({entryPoints:['src/utils/appUpdate.ts'],bundle:true,write:false,platform:'browser',format:'iife',globalName:'MerchantUpdateFixture'});
 const helperScript=helper.outputFiles[0].text;
 for(const id of ids){const {outputFiles}=await build({entryPoints:['src/sw.ts'],bundle:true,write:false,platform:'browser',format:'iife',define:{'self.__WB_MANIFEST':JSON.stringify(manifest(id)),'__MERCHANT_APP_BUILD_ID__':JSON.stringify('build-'+id),'process.env.NODE_ENV':'"production"','import.meta.env':'{}'}});workers[id]=outputFiles[0].text;}
 let release='A',broken=false,unavailable=false,invalidShell=false,oldAssetHits=0,writes=0,hostShellHits=0;
 const server=createServer((req,res)=>{
  const p=new URL(req.url,'http://127.0.0.1').pathname;
  res.setHeader('Cache-Control','no-store');
  if(p==='/harness'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html>Worker harness');}
  if(p==='/sw.js'){res.setHeader('Content-Type','text/javascript');return res.end(workers[release]);}
  if(p==='/update-helper.js'){res.setHeader('Content-Type','text/javascript');return res.end(helperScript);}
  if(p==='/api/v1/merchant/orders'){if(req.method!=='GET')writes++;res.setHeader('Content-Type','application/json');return res.end('{"success":true,"orders":[]}');}
  if(p==='/'||p==='/index.html'){hostShellHits++;if(invalidShell){res.setHeader('Content-Type','text/html');return res.end('<html>host maintenance</html>');}if(unavailable){res.statusCode=503;return res.end('unavailable');}res.setHeader('Content-Type','text/html');return res.end(html(release));}
  const m=p.match(/^\/assets\/(app|lazy)-([ABC])\2{7}\.(js|css)$/);
  if(m){const [,kind,id,ext]=m;if(id!==release){oldAssetHits++;res.statusCode=404;return res.end('missing old asset');}
   if(broken&&ext==='css'){res.setHeader('Content-Type','text/html');return res.end('<html>wrong type</html>');}
   res.setHeader('Content-Type',ext==='js'?'application/javascript':'text/css');
   return res.end(ext==='css'?'main { color: red }':kind==='lazy'?'export default "'+id+'";':'import value from "/assets/lazy-'+id.repeat(8)+'.js"; document.body.dataset.release=value;');
  }
  res.statusCode=404;res.end('not found');
 });
 let browser;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});const ctx=await browser.newContext(),page=await ctx.newPage();
  await page.goto(origin+'/harness');await page.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;});await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const open=async id=>{await page.goto(origin+'/');await page.waitForFunction(id=>document.body.dataset.release===id,id,{timeout:6000});assert.equal(await page.locator('main').textContent(),'shell '+id)};
  const update=()=>page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();const w=r.installing||r.waiting;if(!w)return 'none';return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('install timeout')),25000);const on=()=>{if(['installed','redundant','activated'].includes(w.state)){clearTimeout(timer);resolve(w.state);}};w.addEventListener('statechange',on);on()});});
  const send=(type,build,waiting=true)=>page.evaluate(async({type,build,waiting})=>{const reg=await navigator.serviceWorker.getRegistration(),w=waiting?reg.waiting:navigator.serviceWorker.controller;if(!w)throw Error('worker unavailable');return new Promise((resolve,reject)=>{const channel=new MessageChannel();const t=setTimeout(()=>reject(Error('message timeout')),15000);channel.port1.onmessage=e=>{if(e.data.status==='progress')return;clearTimeout(t);channel.port1.close();resolve(e.data);};w.postMessage({type,build},[channel.port2]);});},{type,build,waiting});
  const eraseShell=id=>page.evaluate(async id=>{let removed=0;for(const n of await caches.keys()){const c=await caches.open(n);for(const k of await c.keys()){if(new URL(k.url).pathname!=='/index.html')continue;const response=await c.match(k);if(response&&(await response.text()).includes('shell '+id)){await c.delete(k);removed++;}}}return removed;},id);
  await open('A');const beforeOutage=hostShellHits;unavailable=true;await open('A');unavailable=false;invalidShell=true;await open('A');assert.equal(hostShellHits,beforeOutage,'verified cached shell bypasses 503 and invalid host HTML');invalidShell=false;console.log('PASS intact release A remains exact during HTTP 503 and invalid HTML outages');release='B';broken=true;assert.equal(await update(),'redundant');await open('A');
  broken=false;workers.B+='\n// repaired';assert.equal(await update(),'installed');await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting);await open('A');
  assert.equal((await send('merchant-app-build','',false)).build,'build-A');assert.equal((await send('merchant-app-stage','build-B')).build,'build-B');
  const other=await ctx.newPage();await other.goto(origin+'/');await other.waitForFunction(()=>document.body.dataset.release==='A');
  assert.equal((await send('merchant-verify-candidate','build-B')).status,'verified');
  assert.equal((await send('merchant-activate-build','build-B')).status,'tabs-open');await other.close();
  await page.addScriptTag({url:origin+'/update-helper.js'});
  const guarded=await page.evaluate(async()=>{let safe=true;try{await MerchantUpdateFixture.applyMerchantUpdate(navigator.serviceWorker,location.origin,'build-B',()=>safe,()=>{safe=false});return false;}catch(error){return String(error).includes('Finish the current work')}});
  assert.equal(guarded,true);assert.equal((await send('merchant-app-build','',false)).build,'build-A');
  const applied=await page.evaluate(async()=>{const progress=[];await MerchantUpdateFixture.applyMerchantUpdate(navigator.serviceWorker,location.origin,'build-B',()=>true,p=>progress.push(p));return progress;});
  assert.ok(applied.length>=2);assert.equal(applied.at(-1).checked,applied.at(-1).total);
  await page.waitForFunction(async()=>!(await navigator.serviceWorker.getRegistration()).waiting);await open('B');
  assert.equal((await send('merchant-app-build','',false)).build,'build-B');
  assert.equal(await eraseShell('B'),1);unavailable=true;
  const recovery=await page.goto(origin+'/');assert.equal(recovery.status(),503);await page.getByRole('link',{name:'Open previous version'}).click();await page.waitForFunction(()=>document.body.dataset.release==='A');
  assert.equal((await send('merchant-app-build','',false)).build,'build-A');assert.equal(oldAssetHits,0);
  assert.equal(await eraseShell('A'),1);const failure=await page.goto(origin+'/');assert.equal(failure.status(),503);assert.equal(await page.getByRole('link',{name:'Open previous version'}).count(),0);
  assert.equal(writes,0);const apiCached=await page.evaluate(async()=>{for(const n of await caches.keys())for(const k of await(await caches.open(n)).keys())if(new URL(k.url).pathname.startsWith('/api/'))return true;return false;});assert.equal(apiCached,false);
  console.log('PASS staged A→B, failed candidate retained A, guarded real client verification + explicit activation, additional tab refused, exact previous recovery, both missing fails closed; no API cache/writes');
  // A later candidate can activate naturally only once all old clients close.
  unavailable=false;release='C';assert.equal(await update(),'installed');
  await page.close();const reopened=await ctx.newPage();
  await reopened.goto(origin+'/harness');await reopened.waitForFunction(async()=>{const reg=await navigator.serviceWorker.getRegistration();return !!reg?.active&&!reg.waiting});
  await reopened.goto(origin+'/');await reopened.waitForFunction(()=>document.body.dataset.release==='C',null,{timeout:6000});
  const retained=await reopened.evaluate(async()=> (await caches.keys()).filter(n=>n.startsWith('localeats-merchant-static-release-v1-')).length);
  assert.equal(retained,1,'no corrupt predecessor promised or retained');
  console.log('PASS candidate waits while page open, natural C activation after all pages close, no corrupt predecessor retained');
  await ctx.close();
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
