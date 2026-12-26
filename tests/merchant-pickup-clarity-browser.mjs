import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import path from "node:path";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||"playwright");
const root=path.resolve("../merchant-pickup-clarity-preview");
const server=createServer(async(req,res)=>{
 const filepath=path.resolve(root,"."+new URL(req.url,"http://localhost").pathname);
 if(!filepath.startsWith(root+"/")||!["GET","HEAD"].includes(req.method)){res.statusCode=403;res.end();return}
 try {
  const body=await readFile(filepath);
  res.setHeader("Content-Type",filepath.endsWith(".html")?"text/html":filepath.endsWith(".js")?"application/javascript":filepath.endsWith(".css")?"text/css":"application/octet-stream");
  res.end(body);
 }catch{res.statusCode=404;res.end()}
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const origin="http://127.0.0.1:"+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 for(const width of [320,390,1440]){
  const context=await browser.newContext({viewport:{width,height:960},timezoneId:"America/Los_Angeles",reducedMotion:"reduce",serviceWorkers:"block"});
  let writes=0,external=0;await context.route("**/*",r=>{if(!["GET","HEAD"].includes(r.request().method()))writes++;if(new URL(r.request().url()).origin!==origin){external++;return r.abort()}return r.continue()});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(origin+"/tests/merchant-pickup-clarity-preview.html");
  await page.getByText("TEST SHOP · saved test orders, not food sales").waitFor();
  const pending=page.getByTestId("lane-pending");
  assert.deepEqual(await pending.locator("[data-order-ticket]").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("data-order-ticket"))),["aaa10001-fixture","aaa10002-fixture"]);
  await page.getByRole("button",{name:/^Ready\s*2$/}).click();
  const ready=page.getByTestId("lane-ready");
  assert.deepEqual(await ready.locator("[data-order-ticket]").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("data-order-ticket"))),["bbb20002-fixture","bbb20001-fixture"]);
  assert.match(await ready.innerText(),/2 × Cheese and polony kota/);assert.match(await ready.innerText(),/Earlier order/);assert.match(await ready.innerText(),/SAST/);
  assert.equal(await ready.getByRole("button",{name:"Confirm cash received"}).first().isDisabled(),true);
  assert.equal(await ready.getByRole("button",{name:"Confirm handover"}).first().isDisabled(),true);
  assert.doesNotMatch(await ready.innerText(),/\b[0-9]+ real\b/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Horizontal overflow in ready lane "+width);
  await page.screenshot({path:`../merchant-pickup-clarity-${width}-ready.png`,fullPage:true});
  await page.getByRole("button",{name:"History",exact:true}).click();
  await page.getByTestId("style-history-list").waitFor();
  assert.match(await page.getByTestId("style-history-list").innerText(),/Simulated payment confirmed/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Horizontal overflow in history "+width);
  await page.screenshot({path:`../merchant-pickup-clarity-${width}-history.png`,fullPage:true});
  assert.deepEqual(errors,[]);assert.equal(writes,0);console.log("PASS "+width+"px: newest Ready first, oldest Pending first, two items, older date, SAST, simulation labels, writes off. "+external+" external attempts blocked.");
  await context.close();
 }
}finally{await browser?.close();server.close()}
