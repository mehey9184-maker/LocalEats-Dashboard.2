import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {menuServer} from "../localeats-api/local-menu.mjs";

const id=crypto.randomUUID();
const item={expected_revision:0,name:"Kota",price:20.5,category:"Mains",stock_quantity:5,
  description:"Fresh",dietary_tags:["Spicy"],is_available:true};
async function start(t,file=":memory:"){
  const server=menuServer(file).listen(0,"127.0.0.1");
  await once(server,"listening");
  const origin="http://127.0.0.1:"+server.address().port;
  const url=origin+"/api/local/menu";
  const close=async()=>{if(server.listening)await new Promise(resolve=>server.close(resolve))};
  t.after(close);
  const put=(data,headers={},key=id)=>fetch(url+"/"+key,{method:"PUT",
    headers:{origin,"content-type":"application/json","x-local-menu":"1",...headers},
    body:JSON.stringify(data)});
  const list=async()=> (await (await fetch(url)).json()).menu_items;
  return {put,list,close,origin};
}

test("save persists across local server restarts and duplicate retries",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"local-menu-"));
  const file=join(dir,"test.sqlite");
  const a=await start(t,file);
  const saved=await (await a.put(item)).json();
  assert.equal(saved.item.revision,1);
  await a.close();
  const b=await start(t,file);
  const again=await (await b.put(item)).json();
  assert.equal(again.replayed,true);
  assert.deepEqual(await b.list(),[saved.item]);
  const update={...item,expected_revision:1,price:22.15,stock_quantity:0};
  const updated=await (await b.put(update)).json();
  assert.equal(updated.item.is_available,false);
  assert.equal(updated.item.price,22.15);
  assert.equal(updated.item.revision,2);
  assert.equal((await b.put(item)).status,409);
  assert.equal((await (await b.put(update)).json()).replayed,true);
  await b.close();
  rmSync(dir,{recursive:true});
});
test("two editors cannot overwrite each other",async t=>{
  const {put,list}=await start(t);
  await put(item);
  const results=await Promise.all([21,23].map(price=>put({...item,expected_revision:1,price})));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal((await list())[0].revision,2);
});
test("reject invalid fields, spoofed ownership and invalid stock or money",async t=>{
  const {put,list}=await start(t);
  for(const change of [{name:" "},{shop_id:"other"},{price:-1},{price:2.013},{price:"30"},
    {stock_quantity:-1},{stock_quantity:1.5},{expected_revision:null},{dietary_tags:[null]},
    {is_available:"yes"},{category:""},{image_url:"file"}]){
    assert.equal((await put({...item,...change})).status,422);
  }
  assert.equal((await put({...item,name:"x".repeat(17000)})).status,413);
  assert.equal((await put(item,{},"bad-id")).status,400);
  assert.deepEqual(await list(),[]);
});
test("API is loopback only, protects writes and never serves database files",async t=>{
  const {put,list,origin}=await start(t);
  assert.equal((await put(item,{origin:"http://127.0.0.1:9999"})).status,403);
  assert.equal((await put(item,{"x-local-menu":"0"})).status,403);
  assert.equal((await put(item,{"content-type":"text/plain"})).status,415);
  assert.equal((await fetch(origin+"/.local-menu/menu.sqlite")).status,404);
  assert.deepEqual(await list(),[]);
});
