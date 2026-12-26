import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {mkdtemp,rm} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {realpathSync} from 'node:fs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const cacheDir=await mkdtemp('/tmp/merchant-location-vite-');
const stub=path.join(process.cwd(),'tests/merchant-shop-location-api-stub.ts');
const server=await createServer({cacheDir,optimizeDeps:{entries:['tests/merchant-shop-location-fixture.html']},server:{host:'127.0.0.1',port:0,fs:{allow:[process.cwd(),realpathSync('node_modules')]}},resolve:{alias:[
 {find:/^\.\.\/services\/MerchantApi$/,replacement:stub},
 {find:/^\.\.\/lib\/cloudinary$/,replacement:stub},
]}});
let browser;
try {
 await server.listen();
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
 const fixture='http://127.0.0.1:'+server.httpServer.address().port+'/tests/merchant-shop-location-fixture.html';
 for(const [width,height] of [[320,568],[390,844]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[],writes=[];let geocodes=0,releaseLookup;
  await context.addInitScript(()=>{
   let mode='poor';
   window.__gpsMode=next=>{mode=next};
   navigator.geolocation.getCurrentPosition=(ok,bad)=>{
    if(mode==='denied'){bad({code:1,message:'Fake denial'});return;}
    if(mode==='late'){window.__lateGps=()=>ok({coords:{latitude:-33,longitude:18,accuracy:10},timestamp:Date.now()});return;}
    ok({coords:{latitude:-26.01,longitude:28.18,accuracy:mode==='poor'?500:20},timestamp:mode==='stale'?Date.now()-180000:Date.now()});
   };
  });
  await context.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(!['GET','HEAD'].includes(req.method())){writes.push(u.pathname);return route.abort();}
   if(u.hostname==='nominatim.openstreetmap.org'){
    geocodes++;await new Promise(res=>{releaseLookup=res});
    try{await route.fulfill({json:{display_name:'Fictional lookup, not the merchant address'}})}catch{}
    return;
   }
   if(u.hostname==='127.0.0.1')return route.continue();return route.abort();
  });
  const page=await context.newPage();page.setDefaultTimeout(16000);page.on('pageerror',e=>errors.push(e.message));
  const begin=async()=>{
   await page.goto(fixture,{waitUntil:'domcontentloaded'});
   await page.getByLabel('Shop name').fill('Fictional merchant');
   await page.getByRole('button',{name:'Kota / Street Food',exact:true}).click();
   await page.getByRole('textbox',{name:/Business phone number/}).fill('0821234567');
   await page.getByRole('button',{name:'Continue',exact:true}).click();
   await page.getByRole('heading',{name:'Where can customers find you?'}).waitFor();
  };
  const gps=page.getByRole('button',{name:'Use my current location',exact:true});
  const confirm=page.getByRole('button',{name:'Confirm this pin',exact:true});
  const address=page.getByRole('textbox',{name:/Shop address/});
  const pin=page.locator('.leaflet-marker-icon');
  const map=page.locator('.leaflet-container');
  const selectPin=()=>map.click({position:{x:120,y:100}});
  try{
   await begin();await address.fill('Merchant entered fictional address');
   await gps.click();await page.getByText(/GPS is not precise enough/).waitFor();
   assert.equal(await pin.count(),0);assert.equal(await confirm.count(),0);
   assert.equal(await page.getByText(/Location confirmed/).count(),0);
   await page.getByRole('button',{name:'Continue',exact:true}).click();
   await page.getByText('Confirm your shop location using GPS or the map.').waitFor();
   await selectPin();await confirm.waitFor();
   assert.equal(await page.getByText(/Location confirmed/).count(),0);
   await confirm.click();await page.getByText('Location confirmed ✓').waitFor();
   assert.equal(await address.inputValue(),'Merchant entered fictional address');assert.equal(geocodes,0);
   await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('heading',{name:'Finish your shop profile'}).waitFor();
   await page.getByText('Merchant entered fictional address',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Back',exact:true}).click();
   await page.evaluate(()=>window.__gpsMode('denied'));await gps.click();
   await page.getByText(/Location permission denied/).waitFor();assert.equal(await pin.count(),0);assert.equal(await confirm.count(),0);
   await page.evaluate(()=>window.__gpsMode('stale'));await gps.click();
   await page.getByText(/device location could not be verified/).waitFor();assert.equal(await confirm.count(),0);
   await page.evaluate(()=>window.__gpsMode('late'));await gps.click();await selectPin();await confirm.waitFor();
   await page.evaluate(()=>window.__lateGps());await page.getByText(/Check the pin is on your shop/).waitFor();
   await confirm.click();await page.getByText('Location confirmed ✓').waitFor();assert.equal(await address.inputValue(),'Merchant entered fictional address');
   await page.evaluate(()=>window.__gpsMode('good'));await gps.click();
   await page.getByText(/GPS found/).waitFor();await confirm.waitFor();assert.equal(await page.getByText(/Location confirmed/).count(),0);
   await confirm.click();await page.getByText('Location confirmed ✓').waitFor();
   assert.equal(await address.inputValue(),'Merchant entered fictional address');assert.equal(geocodes,0);
   // In-flight reverse lookup cannot overwrite an address typed after confirmation.
   await begin();await page.evaluate(()=>window.__gpsMode('good'));await gps.click();await confirm.click();
   await page.getByText('Finding a nearby address...').waitFor();
   for(let tick=0;!releaseLookup&&tick<50;tick++)await new Promise(res=>setTimeout(res,20));
   assert.equal(geocodes,1,"Only confirmed GPS without a merchant address requests a lookup");
   assert.ok(releaseLookup,"Fixture intercepted the lookup");
   await address.fill('Replacement typed by merchant');
   if(releaseLookup)releaseLookup();
   await page.getByText('Finding a nearby address...').waitFor({state:'hidden'});
   await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('heading',{name:'Finish your shop profile'}).waitFor();
   await page.getByText('Replacement typed by merchant',{exact:true}).waitFor();
   if(width===390){
    // M05: a genuinely stalled synthetic lookup releases controls at the deadline.
    await begin();await page.evaluate(()=>window.__gpsMode('good'));await gps.click();await confirm.click();
    await page.getByText('Finding a nearby address...').waitFor();
    await page.getByText(/Pin confirmed. Add the shop address/).waitFor({timeout:9000});
    await address.fill('Manual after timeout');
    await page.getByRole('button',{name:'Continue',exact:true}).click();
    await page.getByRole('heading',{name:'Finish your shop profile'}).waitFor();
    await page.getByText('Manual after timeout',{exact:true}).waitFor();
    releaseLookup?.();
    // M04: duplicate synchronous submit events; lost response then explicit retry.
    await page.evaluate(()=>{window.__shopSetup={reads:0,uploads:0,creates:0,mapped:null,completed:null};});
    await page.locator('input[type=file]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jW8kAAAAASUVORK5CYII=','base64')});
    await page.evaluate(()=>{const form=document.querySelector('form');form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
    await page.getByRole('alert').waitFor();
    let state=await page.evaluate(()=>window.__shopSetup);
    assert.deepEqual([state.reads,state.uploads,state.creates,state.completed],[1,1,1,null]);
    await page.getByRole('button',{name:'Submit shop for approval'}).click();
    await page.waitForFunction(()=>window.__shopSetup.completed==='fictional-shop');
    state=await page.evaluate(()=>window.__shopSetup);
    assert.deepEqual([state.reads,state.uploads,state.creates],[2,1,1]);
    console.log('PASS M04 lost reply and duplicate submit reconciled; M05 stalled lookup manual address after deadline');
   }
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
   console.log('PASS',width,'poor/denied/stale GPS, manual candidate confirmation, late GPS ignored, precise GPS review, merchant address retained, lookup cancellation, no writes');
  }catch(error){console.log('BODY',(await page.locator('body').innerText()).slice(0,1800),'ERRORS',errors);throw error;}
  finally{releaseLookup?.();await context.close();}
 }
}finally{await browser?.close();await server.close();await rm(cacheDir,{recursive:true,force:true});}
