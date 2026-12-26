import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
import {createServer} from "vite";
import path from "node:path";

const candidate=process.cwd(),baseline=process.env.MERCHANT_BASELINE_DIR;
const fixtures=[
 ...(baseline?[{root:baseline,name:"before",expectError:true}]:[]),
 {root:candidate,name:"after",expectError:false}
];
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
try{
 for(const fixture of fixtures){
  const server=await createServer({root:fixture.root,configFile:path.join(fixture.root,"vite.config.ts"),cacheDir:"/tmp/le-merchant-high-auth-vite-"+fixture.name,server:{host:"127.0.0.1",port:0}});
  try{
   await server.listen();
   const port=server.httpServer.address().port;
   const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
   await context.addInitScript(()=>Object.defineProperty(window,"localStorage",{configurable:true,get(){throw new DOMException("Storage unavailable","SecurityError");}}));
   await context.route("**/*",route=>{
    const u=new URL(route.request().url());
    return u.hostname==="127.0.0.1"&&u.port===String(port)&&route.request().method()==="GET"&&!u.pathname.startsWith("/api/")?route.continue():route.abort();
   });
   const page=await context.newPage(),errors=[];
   page.on("pageerror",error=>errors.push(error.message));
   await page.goto("http://127.0.0.1:"+port,{waitUntil:"domcontentloaded"});
   if(fixture.expectError)await page.getByText("Something went wrong",{exact:true}).waitFor({timeout:30000});
   else{
    await page.getByRole("heading",{name:/Welcome Back/i}).waitFor({timeout:30000});
    await page.getByRole("button",{name:"Sign In",exact:true}).waitFor();
    assert.equal(await page.getByText("Something went wrong",{exact:true}).count(),0);
    assert.equal(await page.getByText("My Account",{exact:true}).count(),0);
    assert.equal(errors.filter(message=>message.includes("Storage unavailable")).length,0);
   }
   await page.screenshot({path:"/tmp/le-merchant-high-auth-"+fixture.name+".png",fullPage:true});
   console.log("Actual Merchant",fixture.name,"blocked storage",fixture.expectError?"baseline error reproduced":"guest sign-in without false auth",errors);
   if(!fixture.expectError){
    await page.goto("http://127.0.0.1:"+port+"/tests/merchant-high-account-fixture.html",{waitUntil:"domcontentloaded"});
    await page.getByText(/Profile updates are unavailable/).waitFor({timeout:30000});
    assert.equal(await page.getByRole("textbox",{name:"Full name"}).getAttribute("readonly"),"");
    assert.equal(await page.locator('input[type="file"]').count(),0);
    assert.equal(await page.getByRole("button",{name:"Save Changes"}).count(),0);
    await page.screenshot({path:"/tmp/le-merchant-high-auth-account.png",fullPage:true});
    await page.getByRole("button",{name:"Continue to dashboard"}).click();
    await page.getByRole("heading",{name:"Returned to dashboard fixture"}).waitFor();
    console.log("Read-only profile fixture returned to dashboard; no account writes.");
   }
   await context.close();
  }finally{await server.close();}
 }
}finally{await browser.close();}
