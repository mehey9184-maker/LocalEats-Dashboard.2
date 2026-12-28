import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {createServer} from "vite";
import path from "node:path";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||"playwright");
const server=await createServer({
  configFile:"tests/backender-merchant-preview.config.ts",
  cacheDir:"/tmp/localeats-m01-browser-cache",
  server:{host:"127.0.0.1",port:0},
  resolve:{alias:[{find:/^\.\.\/services\/merchantPreviewSimulator$/,replacement:path.resolve("tests/merchant-clarity-view-stub.ts")}]}
});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
  const origin="http://127.0.0.1:"+server.httpServer.address().port;
  for(const width of [320,390,1440]){
    const context=await browser.newContext({viewport:{width,height:900},timezoneId:"America/Los_Angeles",reducedMotion:"reduce",serviceWorkers:"block"});
    let writes=0,requests=0;
    await context.route("**/*",r=>{
      const req=r.request(),url=new URL(req.url());
      if(!["GET","HEAD"].includes(req.method()))writes++;
      if(url.origin===origin)return r.continue();
      // No external traffic can be transmitted.
      requests++;return r.abort();
    });
    const page=await context.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Horizontal overflow at "+width+"px");
    const tab=async name=>{
      if(width<768 && ["Payments","Settings"].includes(name))await page.getByRole("button",{name:"More",exact:true}).click();
      await page.getByRole("button",{name,exact:true}).click();
    };
    await page.goto(origin+"/tests/merchant-refinement-fixture.html?menuFailed");
    await page.getByText("Summary of loaded orders, not full sales history.").waitFor();
    await page.getByRole("button",{name:"Detailed",exact:true}).click();
    assert.equal(await page.getByRole("button",{name:"Detailed",exact:true}).getAttribute("aria-pressed"),"true");
    await page.getByRole("button",{name:"Simple",exact:true}).click();
    assert.equal(await page.getByText("Unlock Full Analytics").count(),0);
    await noOverflow();
    await tab("Orders");
    await page.getByRole("button",{name:/A · Original/}).waitFor();
    const accept=page.getByRole("button",{name:"Accept order (starts preparing)"}).first();
    await accept.waitFor();
    assert.equal(await accept.isDisabled(),true,"Real writes off in isolated fixture");
    await noOverflow();
    await page.getByRole("button",{name:/B · Compact/}).click();
    await page.locator('[data-testid="dual-style-kanban"]').waitFor();
    assert.equal(await page.getByRole("button",{name:/B · Compact/}).getAttribute("aria-pressed"),"true");
    assert.equal(await page.getByRole("button",{name:"Accept order (starts preparing)"}).first().isDisabled(),true);
    await noOverflow();
    await page.getByRole("button",{name:/A · Original/}).click();
    await tab("Menu");
    const retry=page.getByRole("button",{name:"Retry menu",exact:true});
    await retry.waitFor();
    assert.equal(await page.getByText(/Menu could not be verified/).count(),1);
    assert.equal(await page.getByText(/No menu items found/).count(),0);
    assert.equal(await page.getByRole("button",{name:"Add item",exact:true}).isDisabled(),true);
    assert.equal(await page.getByText(/Extra cheese, polony/).count(),0);
    assert.ok((await retry.boundingBox()).height>=44);
    await noOverflow();
    await retry.click();
    await retry.waitFor({state:"detached"});
    // Opening the editor is not enough: the producer's ready snapshot must actually render.
    await page.getByRole("heading",{name:"Extra cheese, polony and Russian with crispy chips",exact:true}).waitFor();
    assert.equal(await page.getByText("Loading menu…",{exact:true}).count(),0);
    assert.equal(await page.getByText("Checking menu…",{exact:true}).count(),0);
    await page.getByRole("button",{name:"Add item",exact:true}).click();
    await page.getByRole("textbox",{name:"Item name"}).waitFor();
    await page.getByRole("button",{name:"Cancel",exact:true}).click();
    await noOverflow();
    await tab("Payments");
    await page.getByText("Payment not confirmed",{exact:true}).first().waitFor();
    await page.getByText("Marked paid in Orders",{exact:true}).waitFor();
    await page.getByText("Not proof of payment",{exact:true}).first().waitFor();
    await page.getByRole("button",{name:"Subscription & billing",exact:true}).click();
    await page.getByText(/followed by one monthly subscription/).waitFor();
    assert.doesNotMatch(await page.locator("main").innerText(),/R199|R399|R499|Premium/);
    assert.equal(await page.getByText("Expiry date awaiting confirmation").count(),1);
    await noOverflow();
    await tab("Settings");
    await page.getByText("Editing unavailable",{exact:true}).waitFor();
    assert.equal(await page.getByRole("button",{name:/Save hours/i}).count(),0);
    await noOverflow();
    assert.deepEqual(errors,[]);assert.equal(writes,0);
    console.log("PASS "+width+"px: Home, both Orders layouts, failed menu, retry, menu editor, payment facts, single proposed subscription and read-only hours. Zero network writes; "+requests+" external resource attempts blocked.");
    await context.close();
  }
} finally{await browser?.close();await server.close();}
