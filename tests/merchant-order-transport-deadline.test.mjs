import test from 'node:test';import assert from 'node:assert/strict';import {build} from 'esbuild';import {createRequire} from 'node:module';
import {createMerchantOrderReadCoordinator} from '../src/services/merchantOrderRecovery.ts';
const fixture={auth:{currentUser:{uid:'merchant'}},headers:async()=>({Authorization:'Bearer fb-fixture'})};
globalThis.__merchantOrderReadFixture=fixture;
const es=await build({entryPoints:['src/services/MerchantApi.ts'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',define:{'import.meta.env.VITE_LOCALEATS_API_URL':'"https://fixture.invalid"'},plugins:[{name:'isolated-order-transport',setup(build){
 build.onResolve({filter:/^\.\.\/lib\/(firebase|apiAuth)$/},args=>({path:args.path,namespace:'fixture'}));
 build.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:args.path.endsWith('firebase')?'export const auth=globalThis.__merchantOrderReadFixture.auth;':'export const getApiAuthHeaders=()=>globalThis.__merchantOrderReadFixture.headers();',loader:'js'}));
}}]});
const mod={exports:{}};new Function('require','module','exports',es.outputFiles[0].text)(createRequire(import.meta.url),mod,mod.exports);
const {MerchantApi}=mod.exports;
const scope='merchant:shop';const defer=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});return {resolve,reject,promise}};
const order=(id)=>({id,shop_id:'shop',delivery_type:'collection',status:'pending',payment_status:'unpaid',revision:0,total_price:25,items:[{name:'Fixture meal',quantity:1,unit_price:25,line_total:25}]});
const response=(id)=>new Response(JSON.stringify({success:true,orders:[order(id)]}),{headers:{'content-type':'application/json'}});
const read=(reader,scope)=>reader.refresh(scope,(signal,current)=>MerchantApi.getOrders(signal,current));
const withFetch=async(fn)=>{const previous=globalThis.fetch;try{await fn();}finally{globalThis.fetch=previous;fixture.auth.currentUser={uid:'merchant'};fixture.headers=async()=>({Authorization:'Bearer fb-fixture'});}};

test('deadline covers hung token retrieval and late token never starts fetch', {timeout:1000},()=>withFetch(async()=>{
 const reader=createMerchantOrderReadCoordinator({timeoutMs:30});reader.activate(scope);const token=defer();fixture.headers=()=>token.promise;let calls=0;
 globalThis.fetch=async()=>{calls++;return response('recovered');};
 const failed=await read(reader,scope);assert.equal(failed.kind,'failed');assert.equal(calls,0);token.resolve({Authorization:'Bearer fb-stale'});await new Promise(r=>setTimeout(r,0));assert.equal(calls,0);
 fixture.headers=async()=>({Authorization:'Bearer fb-fresh'});const fresh=await read(reader,scope);assert.equal(fresh.kind,'fresh');assert.equal(fresh.rows[0].id,'recovered');assert.equal(calls,1);
}));
test('hung fetch is aborted; late HTTP 429 does not parse or arm retry backoff for recovered reader', {timeout:1000},()=>withFetch(async()=>{
 const reader=createMerchantOrderReadCoordinator({timeoutMs:30});reader.activate(scope);const held=defer();let signal,parsed=false,calls=0;
 globalThis.fetch=async(url,init)=>{assert.equal(url,'https://fixture.invalid/api/v1/merchant/orders');assert.equal(init.cache,'no-store');calls++;if(calls===1){signal=init.signal;return held.promise;}return response('fresh');};
 const failed=await read(reader,scope);assert.equal(failed.kind,'failed');assert.ok(signal.aborted);
 held.resolve({status:429,headers:new Headers({'content-type':'application/json','retry-after':'60'}),json:async()=>{parsed=true;return {success:false}}});await new Promise(r=>setTimeout(r,0));assert.equal(parsed,false);
 const fresh=await read(reader,scope);assert.equal(fresh.kind,'fresh');assert.equal(fresh.rows[0].id,'fresh');assert.equal(calls,2);
}));
test('deadline covers hung body decode and late authoritative-looking response cannot overwrite Retry', {timeout:1000},()=>withFetch(async()=>{
 const reader=createMerchantOrderReadCoordinator({timeoutMs:30});reader.activate(scope);const body=defer();let signal,calls=0;
 globalThis.fetch=async(_url,init)=>{calls++;if(calls===1){signal=init.signal;return {ok:true,status:200,headers:new Headers({'content-type':'application/json'}),json:()=>body.promise};}return response('newer');};
 const failed=await read(reader,scope);assert.equal(failed.kind,'failed');assert.ok(signal.aborted);const fresh=await read(reader,scope);assert.equal(fresh.kind,'fresh');
 body.resolve({success:true,orders:[order('late-old')]});await new Promise(r=>setTimeout(r,0));assert.equal(fresh.rows[0].id,'newer');assert.equal(reader.isCurrent(scope,fresh),true);assert.equal(reader.isCurrent(scope,failed),false);
}));
test('account/shop transition during deferred token immediately aborts old scope and never starts old-account transport', {timeout:1000},()=>withFetch(async()=>{
 const reader=createMerchantOrderReadCoordinator({timeoutMs:200});reader.activate(scope);const token=defer();fixture.headers=()=>token.promise;let calls=0;
 globalThis.fetch=async(_url,init)=>{calls++;assert.equal(init.headers.Authorization,'Bearer fb-other');return response('other');};
 const old=read(reader,scope);await Promise.resolve();fixture.auth.currentUser={uid:'other'};reader.activate('other:shop');assert.equal((await old).kind,'stale');
 token.resolve({Authorization:'Bearer fb-old'});fixture.headers=async()=>({Authorization:'Bearer fb-other'});const fresh=await read(reader,'other:shop');assert.equal(fresh.kind,'fresh');assert.equal(fresh.rows[0].id,'other');assert.equal(calls,1);
}));

test('duplicate authoritative order IDs fail the complete inbox read, not silently deduplicated', {timeout:1000},()=>withFetch(async()=>{
 const reader=createMerchantOrderReadCoordinator();reader.activate(scope);
 globalThis.fetch=async()=>new Response(JSON.stringify({success:true,orders:[order('duplicate'),order('duplicate')]}),{headers:{'content-type':'application/json'}});
 const failed=await read(reader,scope);assert.equal(failed.kind,'failed');assert.match(String(failed.error),/Duplicate orders/);
 globalThis.fetch=async()=>response('recovered');const fresh=await read(reader,scope);assert.equal(fresh.kind,'fresh');assert.equal(fresh.rows[0].id,'recovered');
}));
