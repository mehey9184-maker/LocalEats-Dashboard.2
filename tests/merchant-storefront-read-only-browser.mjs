import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'vite';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0}});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
  for (const width of [320,1440]) {
    const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
    let writes=0,geocoding=0;
    await context.route('**/*',r=>{
      const request=r.request(),url=new URL(request.url());
      if(!['GET','HEAD'].includes(request.method()))writes++;
      if(url.hostname.includes('nominatim'))geocoding++;
      return url.hostname==='127.0.0.1'?r.continue():r.abort();
    });
    const page=await context.newPage();
    const base='http://127.0.0.1:'+server.httpServer.address().port+'/tests/merchant-storefront-read-only-fixture.html';
    await page.goto(base);
    await page.getByText('Read-only.',{exact:false}).waitFor();
    assert.equal(await page.getByRole('textbox',{name:'Shop Name',exact:true}).inputValue(),'Sample Kitchen');
    assert.equal(await page.getByLabel('Opening Time').inputValue(),'09:00');
    assert.equal(await page.getByLabel('Closing Time').inputValue(),'17:30');
    assert.equal(await page.getByRole('button',{name:'Save Changes'}).isDisabled(),true);
    assert.equal(await page.getByRole('button',{name:'Update Map Pin'}).isDisabled(),true);
    assert.equal(await page.getByRole('button',{name:'Logo upload unavailable'}).isDisabled(),true);
    assert.equal(await page.locator('input:not([readonly]),textarea:not([readonly]),select:not([disabled])').count(),0);
    await page.locator('.leaflet-container').waitFor();
    assert.equal(await page.locator('.leaflet-marker-draggable').count(),0);
    await page.getByRole('textbox',{name:'Shop Name',exact:true}).press('Enter');
    await page.goto(base+'?missing');
    await page.getByText('No valid shop coordinates recorded.').waitFor();
    assert.equal(await page.getByLabel('Opening Time').inputValue(),'');
    assert.equal(await page.locator('.leaflet-container').count(),0);
    assert.equal(writes,0);assert.equal(geocoding,0);
    await context.close();
    console.log('PASS '+width+'px: stored fields, disabled writes, non-draggable recorded pin; missing data remains unknown; no provider writes');
  }
} finally {await browser?.close();await server.close();}
