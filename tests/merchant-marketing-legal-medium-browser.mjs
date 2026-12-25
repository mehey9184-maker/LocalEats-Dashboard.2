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
  const url='http://127.0.0.1:'+server.httpServer.address().port+'/tests/merchant-marketing-legal-medium-fixture.html';
  for (const width of [320,390]) {
    const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
    let externalWrites=0;await context.route('**/*',r=>{
      const request=r.request();
      if(new URL(request.url()).hostname==='127.0.0.1')return r.continue();
      if(!['GET','HEAD'].includes(request.method()))externalWrites++;
      return r.abort();
    });
    const page=await context.newPage();
    await page.goto(url+'?fresh');
    await page.getByRole('button',{name:/More tools/}).click();
    await page.getByRole('button',{name:'Tool Library (8)'}).click();
    await page.getByRole('button',{name:'WhatsApp Promos'}).click();
    await page.getByRole('button',{name:/Menu Spotlight/}).click();
    const draft=page.locator('textarea').first();
    assert.match(await draft.inputValue(),/Browse the menu/);
    assert.doesNotMatch(await draft.inputValue(),/Bean stew|R27\.50|Kota|Township/);
    const select=page.getByLabel('Select Featured Menu Item');
    assert.deepEqual(await select.locator('option').allTextContents(),['No item selected','Bean stew — R27.5']);
    await select.selectOption('meal-1');
    assert.match(await draft.inputValue(),/Bean stew/);
    assert.match(await draft.inputValue(),/R27\.50/);
    await page.getByRole('button',{name:'Remove menu fixture'}).click();
    assert.doesNotMatch(await draft.inputValue(),/Bean stew|R27\.50|Kota|Township/);
    await page.getByRole('button',{name:'Legal information fixture'}).click();
    const dialog=page.getByRole('dialog');
    await dialog.waitFor();
    assert.match(await dialog.innerText(),/Draft.*Awaiting South African legal review/);
    assert.match(await dialog.innerText(),/Pickup only/);
    assert.match(await dialog.innerText(),/pay at the shop/);
    assert.doesNotMatch(await dialog.innerText(),/POPIA Compliant|I Understand & Accept|privacy@localeatssa|99\.9%/);
    await dialog.getByRole('button',{name:'Close',exact:true}).click();
    assert.equal(await dialog.count(),0);
    assert.equal(externalWrites,0);
    await context.close();console.log('PASS '+width+'px: More tools neutral/selected/removed menu item, excluded foreign and unavailable rows, draft disclosure and Close; no external writes');
  }
} finally{await browser?.close();await server.close();}
