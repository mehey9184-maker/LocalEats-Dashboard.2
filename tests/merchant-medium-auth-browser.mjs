import assert from "node:assert/strict";
import path from "node:path";
import {createServer} from "vite";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=process.cwd();
const server=await createServer({root,configFile:path.join(root,"vite.config.ts"),
 cacheDir:"/tmp/le-merchant-medium-auth-vite",
 optimizeDeps:{entries:["tests/merchant-medium-auth-fixture.html"]},
 resolve:{alias:[
  {find:/^\.\.\/lib\/firebase$/,replacement:path.join(root,"tests/merchant-medium-auth-provider-stub.ts")},
  {find:/^\.\.\/lib\/supabase$/,replacement:path.join(root,"tests/merchant-medium-auth-provider-stub.ts")},
 ]},
 server:{host:"127.0.0.1",port:0}});
await server.listen();
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
try{
 const port=server.httpServer.address().port;
 for(const width of [320,390]){
  const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:"block"});
  await context.route("**/*",route=>{const url=new URL(route.request().url());return url.hostname==="127.0.0.1"&&url.port===String(port)&&route.request().method()==="GET"&&!url.pathname.startsWith("/api/")?route.continue():route.abort();});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:"+port+"/tests/merchant-medium-auth-fixture.html",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Welcome Back"}).waitFor();
  const calls=()=>page.evaluate(()=>window.fixtureAuth.calls());
  const settle=code=>page.evaluate(code=>window.fixtureAuth.settle(code),code);
  await page.getByLabel("Email",{exact:true}).fill("fixture@example.invalid");
  await page.getByLabel("Password",{exact:true}).fill("fixture-pw");
  // Same JS turn: synthetic duplicate submit plus competing reset and Google
  // clicks before React can commit disabled controls. Only one provider call.
  await page.evaluate(()=>{
   const form=document.querySelector("form");
   form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
   form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
   [...document.querySelectorAll("button")].filter(b=>/Forgot Password|Continue with Google/.test(b.textContent)).forEach(b=>b.click());
  });
  assert.deepEqual(await calls(),["signin"]);
  assert.equal(await page.getByRole("button",{name:"Forgot Password?"}).isDisabled(),true);
  assert.equal(await page.getByRole("button",{name:"Continue with Google"}).isDisabled(),true);
  assert.equal(await page.getByRole("button",{name:"Sign Up"}).isDisabled(),true);
  await settle("auth/invalid-credential");
  await page.getByText("Invalid email or password.",{exact:false}).waitFor();
  assert.equal(await page.getByLabel("Email",{exact:true}).inputValue(),"fixture@example.invalid");
  assert.equal(await page.getByLabel("Password",{exact:true}).inputValue(),"fixture-pw");
  await page.getByRole("button",{name:"Forgot Password?"}).click();
  assert.deepEqual(await calls(),["signin","reset"]);
  assert.equal(await page.getByRole("button",{name:"Continue with Google"}).isDisabled(),true);
  assert.equal(await page.getByRole("button",{name:"Sign In",exact:true}).isDisabled(),true);
  await settle();await page.getByText("Password reset link sent!",{exact:false}).first().waitFor();
  await page.getByRole("button",{name:"Continue with Google"}).click();
  assert.deepEqual(await calls(),["signin","reset","google"]);
  assert.equal(await page.getByRole("button",{name:"Forgot Password?"}).isDisabled(),true);
  await settle("auth/popup-closed-by-user");
  await page.getByRole("button",{name:"Sign Up"}).click();
  await page.getByRole("heading",{name:"Create Account"}).waitFor();
  const submit=page.getByRole("button",{name:"Create Account",exact:true});
  await submit.click();await page.getByText("Enter your full name.",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.activeElement.id),"name");
  await page.getByLabel("Full Name").fill("Fixture Owner");
  await submit.click();assert.equal(await page.evaluate(()=>document.activeElement.id),"phone");
  await page.getByLabel("Phone Number").fill("+27 82 123 45678");
  await submit.click();assert.equal(await page.evaluate(()=>document.activeElement.id),"phone");
  await page.getByLabel("Phone Number").fill("0821234567");
  await submit.click();assert.equal(await page.evaluate(()=>document.activeElement.id),"email");
  await page.getByLabel("Email Address").fill("fixture@example.invalid");
  await page.getByLabel("Password",{exact:true}).fill("abc");
  await submit.click();assert.equal(await page.evaluate(()=>document.activeElement.id),"password");
  await page.getByText("Use at least 6 characters.",{exact:true}).waitFor();
  assert.deepEqual(await calls(),["signin","reset","google"]);
  await page.screenshot({path:"/tmp/le-merchant-medium-auth-invalid-"+width+".png",fullPage:true});
  await page.getByLabel("Password",{exact:true}).fill("abcdef");
  await page.evaluate(()=>{
   const form=document.querySelector("form");
   form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
   form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
   [...document.querySelectorAll("button")].filter(b=>/Continue with Google/.test(b.textContent)).forEach(b=>b.click());
  });
  assert.deepEqual(await calls(),["signin","reset","google","signup"]);
  assert.equal(await page.getByRole("button",{name:"Continue with Google"}).isDisabled(),true);
  assert.equal(await page.getByRole("button",{name:"Back"}).isDisabled(),true);
  await settle("auth/weak-password");await page.getByText(/Your password does not meet the account requirements/).waitFor();
  assert.equal(await page.getByLabel("Password",{exact:true}).inputValue(),"abcdef");
  await page.waitForFunction(()=>document.activeElement?.id==="password");
  await page.getByRole("button",{name:"Continue with Google"}).click();
  assert.deepEqual(await calls(),["signin","reset","google","signup","google"]);
  await settle("auth/popup-closed-by-user");
  assert.equal(await page.getByTestId("fake-success").innerText(),"0");
  assert.equal(errors.length,0,errors.join("; "));
  console.log("Merchant auth fixture PASS width="+width+"; competing actions fenced, field focus, no provider calls.");
  await context.close();
 }
}finally{await browser.close();await server.close();}
