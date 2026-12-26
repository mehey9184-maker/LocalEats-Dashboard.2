import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {createServer} from "vite";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||"playwright");
const server=await createServer({configFile:"tests/backender-merchant-preview.config.ts",cacheDir:"/tmp/localeats-medium-dashboard-browser-cache",server:{host:"127.0.0.1",port:0}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 const base="http://127.0.0.1:"+server.httpServer.address().port+"/tests/merchant-refinement-fixture.html";
 for(const width of [320,390]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"});
  let networkWrites=0;
  await context.route("**/*",route=>{const request=route.request();if(!["GET","HEAD"].includes(request.method()))networkWrites++;return new URL(request.url()).hostname==="127.0.0.1"?route.continue():route.abort();});
  const page=await context.newPage();
  await page.goto(base);
  await page.getByText("Order counts and values use loaded inbox records only, not complete sales history.").waitFor();
  await page.getByTitle("Refresh Dashboard").click();
  await page.getByText("Shop verification was not confirmed. Refresh and try again.").waitFor();
  assert.equal(await page.getByText("Shop ownership verified.",{exact:true}).count(),0);
  await page.goto(base+"?verify=success");
  await page.getByTitle("Refresh Dashboard").click();
  await page.getByText("Shop ownership verified.",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Menu",exact:true}).click();
  const search=page.getByRole("textbox",{name:"Search by name, description or category"});
  await search.fill("nothing matches any menu here");
  await page.getByRole("button",{name:"Clear search"}).press("Enter");
  assert.equal(await search.evaluate(el=>document.activeElement===el),true);
  await page.getByRole("button",{name:"Braai",exact:true}).click();
  assert.equal(await page.getByRole("button",{name:"Braai",exact:true}).getAttribute("aria-pressed"),"true");
  await page.getByRole("button",{name:"All",exact:true}).click();
  const price=page.getByRole("button",{name:/Edit price for Extra cheese/});
  await price.click();
  await page.getByRole("button",{name:"Cancel price edit"}).click();
  assert.equal(await price.evaluate(el=>document.activeElement===el),true);
  await price.click();await page.getByRole("spinbutton",{name:/New price for Extra cheese/}).press("Escape");
  assert.equal(await price.evaluate(el=>document.activeElement===el),true);
  await price.click();await page.getByRole("spinbutton",{name:/New price for Extra cheese/}).fill("29.50");
  await page.getByRole("button",{name:"Save price"}).click();
  await page.getByText("Price updated. Menu list sync follows.",{exact:true}).waitFor();
  await page.getByRole("button",{name:/Edit price for Extra cheese.*29\.50/}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  assert.equal(networkWrites,0);
  await context.close();
  console.log("PASS "+width+"px: failed/successful verified sync, bounded inbox label, keyboard clear search, category selection, price focus and mocked save; zero network writes");
 }
}finally{await browser?.close();await server.close();}
