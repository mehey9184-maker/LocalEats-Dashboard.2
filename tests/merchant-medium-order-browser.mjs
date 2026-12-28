import {createServer} from 'vite';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import path from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const root=process.cwd();const server=await createServer({root,optimizeDeps:{entries:["tests/merchant-medium-order-fixture.html"]},server:{host:'127.0.0.1',port:0},resolve:{alias:[{find:/^\.\.\/services\/MerchantApi$/,replacement:path.join(root,'tests/queue-stress-api-stub.ts')},{find:/^\.\.\/lib\/supabase$/,replacement:path.join(root,'tests/queue-stress-db-stub.ts')}]}});
let browser;try{await server.listen();const origin='http://127.0.0.1:'+server.httpServer.address().port;browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}:{})});
 for(const width of [320,390]){
  const context=await browser.newContext({viewport:{width,height:844},timezoneId:'America/Los_Angeles',reducedMotion:'reduce',serviceWorkers:'block'}),outbound=[];await context.route('**/*',r=>{if(new URL(r.request().url()).origin===origin||r.request().url().startsWith('data:'))return r.continue();outbound.push(r.request().url());return r.abort();});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/tests/merchant-medium-order-fixture.html');
  const record=name=>page.locator('article').filter({hasText:name});
  await record('Synthetic guest').getByText('2026-12-25 · Pickup',{exact:true}).waitFor();
  assert.match(await record('Synthetic guest').innerText(),/Payment not confirmed/);
  assert.match(await record('Paid guest').innerText(),/Marked paid in Orders/);
  assert.doesNotMatch(await record('Paid guest').innerText(),/Pay at shop|Payment not confirmed/i);
  assert.match(await record('Cancelled guest').innerText(),/2026-12-25 · Cancelled pickup/);
  assert.match(await record('Cancelled guest').innerText(),/No payment recorded/);
  assert.doesNotMatch(await record('Cancelled guest').innerText(),/Pay at shop|Payment not confirmed/i);
  assert.match(await page.locator('main').innerText(),/up to 250 recent orders/);
  await page.getByRole('button',{name:'Stall fixture'}).click();await page.getByRole('button',{name:'Summary fixture'}).click();await page.getByText('Notification summary not verified').waitFor();assert.equal(await page.getByText('Last confirmed',{exact:true}).count(),1);assert.equal(await page.getByText("You're all caught up!").count(),0);await page.getByRole('button',{name:'Retry summary'}).click();await page.getByText('Current',{exact:true}).waitFor();assert.equal(await page.getByText('Notification summary not verified').count(),0);
  await page.reload();await page.getByRole('button',{name:'Empty fixture'}).click();await page.getByRole('button',{name:'Stall fixture'}).click();await page.getByRole('button',{name:'Summary fixture'}).click();await page.getByText('Notification summary not verified').waitFor();assert.equal(await page.getByText("You're all caught up!").count(),0);await page.getByRole('button',{name:'Retry summary'}).click();await page.getByText("You're all caught up!").waitFor();
  await page.reload();await page.getByRole('button',{name:'Orders fixture'}).click();const print=page.getByRole('button',{name:'Print orders',exact:true});await print.waitFor();assert.equal(await print.isEnabled(),true);await print.click();const checkbox=page.getByRole('checkbox',{name:/Select order/}).first();await checkbox.check();const selected=page.getByRole('button',{name:'Print selected (1)'});assert.equal(await selected.isEnabled(),true);await page.getByRole('button',{name:'Stall fixture'}).click();await page.getByText('Last confirmed orders shown. Refresh to verify before printing.').waitFor();assert.equal(await selected.isDisabled(),true);await page.getByRole('button',{name:'Restore fixture'}).click();assert.equal(await selected.isEnabled(),true);
  assert.deepEqual(errors,[]);assert.deepEqual(outbound,[]);console.log('PASS',width,'SAST date and distinct unpaid, paid and cancelled records, summary stale/Retry, print selection stale disabled; no printer or external requests');await context.close();
 }
}finally{await browser?.close();await server.close();}
