import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import path from "node:path";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||"playwright");
const root=path.resolve("../preview");
const server=createServer(async(req,res)=>{
 if(!["GET","HEAD"].includes(req.method)){res.statusCode=403;res.end();return;}
 const pathname=new URL(req.url,"http://localhost").pathname;
 const file=path.resolve(root,"."+pathname+(pathname.endsWith("/")?"index.html":""));
 if(!file.startsWith(root+"/")){res.statusCode=403;res.end();return;}
 try{const data=await readFile(file);res.setHeader("Content-Type",file.endsWith(".html")?"text/html":file.endsWith(".js")?"application/javascript":file.endsWith(".css")?"text/css":"application/octet-stream");res.end(data);}catch{res.statusCode=404;res.end();}
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const origin="http://127.0.0.1:"+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 for(const width of [320,390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:850},reducedMotion:width===390?"reduce":"no-preference",serviceWorkers:"block"});
  let external=0,writes=0;
  await ctx.route("**/*",r=>{if(!["GET","HEAD"].includes(r.request().method()))writes++;if(new URL(r.request().url()).origin!==origin){external++;return r.abort();}return r.continue()});
  const page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  const scenario=page.getByRole("combobox",{name:"Test situation"});
  const show=()=>page.getByRole("button",{name:"Update available",exact:true}).click();
  const dialog=page.getByRole("dialog");
  const shot=async name=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"page overflow "+width);if(await dialog.isVisible()){const b=await dialog.boundingBox();assert.ok(b.x>=0&&b.x+b.width<=width+1,"dialog overflow "+width);}await page.screenshot({path:`../evidence/${name}-${width}.png`,fullPage:false});};
  await page.goto(origin+"/before/");
  const beforeButton=page.getByRole("button",{name:/Update available.*Finish current work/});
  await beforeButton.waitFor();assert.equal(await beforeButton.isDisabled(),true);
  assert.equal(await dialog.count(),0);await shot("before-blocked");
  await page.goto(origin+"/after/");await show();
  await dialog.getByText("Finish editing, close open panels and return to Overview.").waitFor();
  assert.equal(await dialog.getByRole("button",{name:"Update now"}).isDisabled(),true);
  assert.equal(await dialog.getByText("What’s new").count(),0);await shot("after-blocked");
  await dialog.getByRole("button",{name:"Later"}).click();await page.getByRole("button",{name:"Update available",exact:true}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Update available",exact:true}).evaluate(el=>el===document.activeElement),true,"Later restores trigger focus");
  await show();await page.keyboard.press("Escape");await page.getByRole("button",{name:"Update available",exact:true}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Update available",exact:true}).evaluate(el=>el===document.activeElement),true,"Escape restores trigger focus");
  for(const [value,message] of [["offline","Reconnect to update the dashboard."],["recovering","Resolve any previous pickup action before updating."],["kitchen","Leave kitchen mode before reopening the dashboard."]]){
   await scenario.selectOption(value);await show();await dialog.getByText(message).waitFor();assert.equal(await dialog.getByRole("button",{name:"Update now"}).isDisabled(),true);await dialog.getByRole("button",{name:"Later"}).click();
  }
  await scenario.selectOption("safe");await show();assert.equal(await dialog.getByRole("button",{name:"Update now"}).isEnabled(),true);await shot("after-safe");
  await dialog.getByRole("button",{name:"Update now"}).click();
  await dialog.getByText("Waiting for file verification to start…").waitFor();assert.equal(await dialog.locator("progress").count(),0);
  await page.keyboard.press("Escape");assert.equal(await dialog.isVisible(),true);
  // Atomic DOM observation avoids racing the next simulated verified-file callback between separate locator reads.
  await page.locator('dialog:has(progress[value="1"][max="4"]):has-text("25%")').waitFor();await shot("after-verifying");
  await page.locator('dialog:has(progress[value="4"][max="4"]):has-text("100%"):has-text("Checking update"):not(:has-text("Update complete"))').waitFor();
  await dialog.getByText("Waiting for the dashboard to confirm the new build…").waitFor();assert.equal(await dialog.locator("progress").count(),0);
  await dialog.getByRole("heading",{name:"Update complete"}).waitFor();assert.match(await dialog.innerText(),/version 1\.0\.9/);assert.match(await dialog.innerText(),/What’s new/);assert.match(await dialog.innerText(),/More reliable Orders filtering/);await shot("after-success");await dialog.getByRole("button",{name:"Done"}).click();assert.equal(await dialog.count(),0);
  await scenario.selectOption("timeout");await show();await dialog.getByRole("button",{name:"Update now"}).click();
  await dialog.getByRole("alert").waitFor();assert.match(await dialog.getByRole("alert").innerText(),/Update check timed out/);assert.equal(await dialog.getByRole("button",{name:"Retry update"}).isEnabled(),true);assert.equal(await dialog.locator("progress").count(),0);await shot("after-timeout");
  await dialog.getByRole("button",{name:"Retry update"}).click();await dialog.getByRole("alert").waitFor();await dialog.getByRole("button",{name:"Close",exact:true}).click();
  assert.equal(await dialog.count(),0);assert.equal(external,0);assert.equal(writes,0);assert.deepEqual(errors,[]);
  console.log(`PASS ${width}px (motion ${width===390?"reduced":"normal"}): before disabled, blocked reasons, Later/Escape, unknown then verified counts, 100% not completion, reopening, verified-version notes, timeout/retry/close; zero external requests or writes.`);
  await ctx.close();
 }
}finally{await browser?.close();server.close();}
