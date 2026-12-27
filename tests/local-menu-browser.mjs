import {menuServer} from "../localeats-api/local-menu.mjs";
import {once} from "node:events";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve("playwright",{paths:[process.cwd(),process.cwd()+"/../client"]}));
const server=menuServer(":memory:").listen(0,"127.0.0.1");
await once(server,"listening");
const origin="http://127.0.0.1:"+server.address().port;
const errors=[];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:["--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
  ctx.setDefaultTimeout(5000);
  let loseReply=true;
  await ctx.route("**/*",async r=>{
    if(new URL(r.request().url()).origin!==origin){errors.push(r.request().url());return r.abort()}
    if(r.request().method()==="PUT" && loseReply){
      loseReply=false;
      const res=await r.fetch();
      if(res.status()!==200) errors.push(await res.text());
      return r.abort();
    }
    return r.continue();
  });
  const page=await ctx.newPage();
  const price=p=>p.getByLabel("Price (R)");
  const click=(p,name)=>p.getByRole("button",{name,exact:true}).first().click();
  const read=async()=> (await (await fetch(origin+"/api/local/menu")).json()).menu_items;
  ctx.on("page",p=>p.on("pageerror",e=>errors.push(e.message)));
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(origin);
  await click(page,"Add New Item");
  await page.getByLabel("Item name").fill("Local Kota");
  await price(page).fill("30.50");
  await page.getByLabel("Stock quantity").fill("4");
  await click(page,"Spicy");
  await click(page,"Save Item");
  await page.getByText(/Save unconfirmed/).waitFor();
  assert.equal((await read()).length,1);
  await click(page,"Save Item");
  await page.getByText("R 30.50").waitFor();
  await page.reload();
  await page.getByText("Local Kota").waitFor();
  const [saved]=await read();
  assert.equal(saved.revision,1);
  assert.deepEqual(saved.dietary_tags,["Spicy"]);
  await click(page,"Edit Item");
  const other=await ctx.newPage();
  await other.setViewportSize({width:1280,height:880});
  await other.goto(origin);
  await click(other,"Edit Item");
  await price(other).fill("32");
  await other.getByLabel("Stock quantity").fill("0");
  await click(other,"Update Item");
  await other.getByText("R 32.00").waitFor();
  await price(page).fill("31");
  await click(page,"Update Item");
  await page.getByText(/Item changed/).waitFor();
  await click(page,"Cancel");
  await page.getByText("R 32.00").waitFor();
  const [current]=await read();
  assert.equal(current.price,32);
  assert.equal(current.is_available,false);
  assert.equal(current.revision,2);
  for(let n=0;n<21;n++){
    const response=await fetch(origin+"/api/local/menu/"+crypto.randomUUID(),{method:"PUT",
      headers:{origin,"x-local-menu":"1","content-type":"application/json"},
      body:JSON.stringify({expected_revision:0,name:"Snack "+n,price:10,category:"Sides",description:"",
        dietary_tags:[],stock_quantity:null,is_available:true})});
    assert.equal(response.status,200);
  }
  await click(page,"Refresh menu");
  await page.getByText("Snack 20",{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log("PASS 390 + 1280 create, lost reply, retry without duplicate, reload, edit, stock zero, conflict and 22-item list");
}finally{await browser.close();server.close()}
