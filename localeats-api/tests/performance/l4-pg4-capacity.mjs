// L4-PG3 loopback-only actual route streaming and capacity prototype, with PG2 fixtures.
// The original PG0 harness stays immutable. Model repeated public catalog and minimum menu-batch floor.
// Run only in a credential-free, loopback-only network namespace; never target hosted endpoints.
import assert from 'node:assert/strict';
import {mountPrototype,readFrames,expectedMenus,expectedProtected,MENU_STREAM,READ_STREAM} from './l4-pg3-prototype.mjs';
import express from 'express';
import {once} from 'node:events';
import {performance,monitorEventLoopDelay} from 'node:perf_hooks';
import {setTimeout as sleep} from 'node:timers/promises';
import {createApiAdmission,DEFAULT_LIMITS} from '../../dist/middleware/apiAdmission.js';
import {authAdmin} from '../../dist/lib/firebaseAdmin.js';
import {initializeApp,getApps,deleteApp} from 'firebase-admin/app';
import {supabaseAdmin} from '../../dist/lib/supabaseAdmin.js';
import {customerOrderRoutes,merchantOrderRoutes} from '../../dist/routes/orders.js';
import {pickupNotificationRoutes} from '../../dist/routes/pickupNotifications.js';
import merchantRoutes from '../../dist/routes/merchant.js';
import {makeCatalogRouter,SupabaseCatalogRepository} from '../../dist/routes/catalog.js';
import {previewReadOnlyGate} from '../../dist/middleware/previewReadOnlyGate.js';
import {pickupWriteGate} from '../../dist/middleware/pickupWriteGate.js';
import {launchCapabilityGate} from '../../dist/middleware/launchCapabilityGate.js';
import {legacyOrderGuard} from '../../dist/legacyOrderGuard.js';
import {configureApiCacheSafety} from '../../dist/middleware/apiCacheSafety.js';
const emit=(kind,x)=>console.log('PILOT_'+kind+' '+JSON.stringify(x));
const stat=a=>{const v=[...a].sort((a,b)=>a-b);const q=p=>+v[Math.ceil(v.length*p)-1].toFixed(3);return {p50:q(.5),p95:q(.95),p99:q(.99),max:q(1)}};
let calls={},auth=0,missingViewAlias=false,mutations=0,failTable='',heldTable='',heldPromise=null,listingRows=0;
assert.equal(process.env.PILOT_LOOPBACK_ONLY,'true');
for(const key of ['PICKUP_WRITES_ENABLED','DELIVERY_WRITES_ENABLED','VITE_PICKUP_ORDERING_ENABLED'])assert.equal(process.env[key],'false');
for(const key of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','FIREBASE_PRIVATE_KEY','GOOGLE_APPLICATION_CREDENTIALS','VERCEL_ENV','LOCALEATS_PREVIEW_READ_ONLY'])assert.equal(process.env[key],undefined,key+' must not be configured');
assert.equal(getApps().length,0,'fixture must have no configured provider app');
const fixtureApp=initializeApp({projectId:'demo-h6b-synthetic-only'},'h6b-no-network');
const original={from:supabaseAdmin.from,rpc:supabaseAdmin.rpc,verify:authAdmin.verifyIdToken};
const shops=Array.from({length:100},(_,i)=>({id:'shop-'+i,name:'Fixture '+i,location:'Fixture outside town labels',owner_id:'m-'+i,approval_status:'approved',is_active:true,effective_is_active:true,availability_revision:0,archived_at:null,lat:-26,lng:28}));
const menu=shops.map((s,i)=>({id:'item-'+i,shop_id:s.id,name:'Fixture lunch',price:25,is_available:true}));
const orders=Array.from({length:2500},(_,i)=>({id:'order-'+i,user_id:'u-'+i,shop_id:'shop-'+i%100,delivery_type:'collection',status:i%5===0?'pending':'collected',payment_status:i%5===0?'unpaid':'paid',delivery_status:'none',revision:i%5===0?0:4,total_price:25,items:[]}));
const events=orders.filter(o=>o.status==='collected').map(o=>({id:'event-'+o.id,order_id:o.id,recipient_uid:o.user_id,kind:'ready',occurred_at:'2026-11-25T00:00:00Z'}));
const inc=k=>calls[k]=(calls[k]||0)+1;
supabaseAdmin.from=function(table){
 let rows=table==='menu_items'?menu:table==='orders'?orders:table==='pickup_order_events'?events:table==='shops'||table==='shops_with_availability'?shops:null;
 assert.ok(rows,'unexpected table '+table);
 let range=false,filtered=false,multi=false,columns='',countRequested=false,exactCount=null;
 const result=(single=false)=>{if(table==='shops_with_availability'&&!single)listingRows+=rows.length;inc(table+(range?':unfinished':filtered?':filter':''));if(missingViewAlias&&table==='shops_with_availability'&&columns.split(',').includes('lat'))return {data:null,error:{message:'synthetic missing column',code:'42703'}};if(failTable===table||(failTable==='menu_items:batch'&&table==='menu_items'&&multi))return {data:null,error:{message:'fixture error'}};return {data:single?(rows[0]??null):rows,error:null,...(countRequested?{count:exactCount??rows.length}:{})};};
 const q={select(cols,opts){columns=cols??'';countRequested=opts?.count==='exact';return q},eq(k,v){rows=rows.filter(x=>x[k]===v);return q},is(k,v){rows=rows.filter(x=>x[k]===v);return q},in(k,v){multi=true;rows=rows.filter(x=>v.includes(x[k]));return q},or(){filtered=true;rows=rows.filter(x=>x.status==='pending');return q},order(){return q},limit(n){exactCount=rows.length;rows=rows.slice(0,n);return q},range(a,b){range=true;rows=rows.slice(a,b+1);return q},maybeSingle(){assert.ok(rows.length<=1,'ambiguous single row');return Promise.resolve(result(true))},then(resolve,reject){return ((table===heldTable||(heldTable==='menu_items:batch'&&table==='menu_items'&&multi))&&heldPromise?heldPromise.then(()=>result()):Promise.resolve(result())).then(resolve,reject)},insert(){mutations++;throw new Error('unexpected insert')},update(){mutations++;throw new Error('unexpected update')},delete(){mutations++;throw new Error('unexpected delete')},upsert(){mutations++;throw new Error('unexpected upsert')}};
 return q;
};
supabaseAdmin.rpc=async(name,args)=>{if(name!=='pickup_claim_push'){mutations++;throw new Error('unexpected RPC '+name);}assert.match(args.p_uid,/^u-/);inc('rpc:'+name);return {data:null,error:null}};
authAdmin.verifyIdToken=async(token,revoked)=>{assert.equal(revoked,true);auth++;if(token==='revoked')throw new Error('fixture revoked');return {uid:token}};

const endpoints={history:'/api/v1/orders',inbox:'/api/v1/notifications',orders:'/api/v1/merchant/orders',shop:'/api/v1/merchant/shop',quote:'/api/v1/orders/quote',catalog:'/api/v1/catalog/shops'};
const quoteInput=(shop,uid)=>({contract_version:'pickup-v1',idempotency_key:'11111111-1111-4111-8111-'+String(Number(uid.slice(2))||0).padStart(12,'0'),shop_id:'shop-'+shop,items:[{menu_item_id:'item-'+shop,quantity:1}],delivery_type:'collection',delivery_schedule_mode:'standard',payment_method:'cash',customer_details:{name:'Fixture',phone:'+27712345678'},launch_location:{lat:-26,lng:28}});
async function lab(shopCount,run){
 let now=0;calls={};auth=0;mutations=0;listingRows=0;failTable='';heldTable='';heldPromise=null;
 const app=express();configureApiCacheSafety(app);app.use(createApiAdmission({...DEFAULT_LIMITS},()=>now));app.use(previewReadOnlyGate);app.use(legacyOrderGuard);app.use(pickupWriteGate);app.use(launchCapabilityGate);app.use(express.json({limit:'100kb',inflate:false}));
 app.use('/api/v1/orders',customerOrderRoutes);app.use('/api/v1',pickupNotificationRoutes);app.use('/api/v1/merchant/orders',merchantOrderRoutes);app.use('/api/v1/merchant',merchantRoutes);
 const catalog=makeCatalogRouter(new SupabaseCatalogRepository(supabaseAdmin),new Set(shops.slice(0,shopCount).map(x=>x.id)));
 mountPrototype(app,catalog,customerOrderRoutes,pickupNotificationRoutes);
 app.use('/api/v1/catalog',catalog);
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 const raw=async(path,uid,body,method='GET')=>{const t=performance.now(),res=await fetch(base+path,{method,headers:{...(uid?{Authorization:'Bearer fb-'+uid}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(5000)});return {status:res.status,body:await res.json(),retry:res.headers.get('retry-after'),cache:res.headers.get('cache-control'),ms:performance.now()-t};};
 const streamRequest=async(kind,ids,uid,opts={})=>{const path=kind==='pair'?READ_STREAM:MENU_STREAM+'?ids='+encodeURIComponent(ids.join(','));const r=await fetch(base+path,{headers:uid?{Authorization:'Bearer fb-'+uid}:{},signal:opts.signal??AbortSignal.timeout(5000),cache:'no-store'});return readFrames(r,kind==='pair'?expectedProtected():expectedMenus(ids),opts)};
 const request=async(e)=>{
  const kind=e.kind,uid=e.uid,shop=e.shop??0;
  if(kind==='pair'||kind==='menuStream'){
   const t=performance.now(),r=await streamRequest(kind,e.ids??[],uid);
   if(r.status===429){assert.equal(r.body.code,'RATE_LIMITED');assert.ok(+r.retry>0);return {kind,status:429,ms:performance.now()-t,frames:[]}}
   assert.equal(r.status,200);assert.ok(r.frames.every(f=>[200,429].includes(f.status)));
   for(const f of r.frames)if(f.status===200){if(f.kind==='history')assert.ok(f.body.orders.every(o=>o.user_id===uid));if(f.kind==='inbox')assert.ok(f.body.notifications.every(n=>n.order_id==='order-'+uid.slice(2)));if(f.kind==='priority')assert.ok(f.body.menu_items.length===1&&f.body.menu_items.every(i=>i.shop_id===f.ids[0]&&i.price===25));if(f.kind==='menu'){assert.deepEqual(f.body.menus.map(m=>m.shop_id),f.ids);assert.ok(f.body.menus.every(m=>m.menu_items.length===1&&m.menu_items.every(i=>i.shop_id===m.shop_id&&i.price===25)))}}
   return {kind,status:200,ms:performance.now()-t,frames:r.frames.map(f=>({kind:f.kind,status:f.status,items:f.kind==='menu'?f.body.menus?.length??0:f.kind==='priority'?(f.body.menu_items?.length?1:0):0}))};
  }
  const path=kind==='menu'?'/api/v1/catalog/menus?ids='+e.ids.join(','):kind==='priority'?'/api/v1/catalog/shops/shop-'+shop+'/menu':endpoints[kind];
  const r=await raw(path,uid,kind==='quote'?quoteInput(shop,uid):undefined,kind==='quote'?'POST':'GET'),body=r.body;
  assert.ok([200,429].includes(r.status),'unexpected '+r.status+' '+kind+' '+JSON.stringify(body));
  if(r.status===429){assert.equal(body.code,'RATE_LIMITED');assert.ok(+r.retry>0);}
  else{assert.equal(body.success,true);
   if(kind==='history')assert.ok(body.orders.every(o=>o.user_id===uid));
   if(kind==='orders')assert.ok(body.orders.every(o=>o.shop_id==='shop-'+uid.slice(2)));
   if(kind==='shop')assert.equal(body.shop.owner_id,uid);
   if(kind==='inbox')assert.ok(body.notifications.every(n=>n.order_id==='order-'+uid.slice(2)));
   if(kind==='quote'){assert.equal(body.quote.total_minor,2500);assert.equal(body.quote.service_fee_minor,0);assert.equal(body.quote.delivery_fee_minor,0);assert.equal(body.quote.can_submit,false);assert.match(body.quote.pricing_fingerprint,/^[0-9a-f]{64}$/);}
   if(kind==='catalog'){assert.equal(body.shops.length,shopCount);assert.ok(body.shops.every(x=>Number(x.id.slice(5))<shopCount));}
   if(kind==='priority'){assert.equal(body.menu_items.length,1);assert.equal(body.menu_items[0].shop_id,'shop-'+shop);assert.equal(body.menu_items[0].price,25);}
   if(kind==='menu'){assert.deepEqual(body.menus.map(m=>m.shop_id),e.ids);assert.ok(body.menus.every(m=>m.menu_items.length===1&&m.menu_items.every(i=>i.shop_id===m.shop_id&&i.price===25)));}
  }
  return {kind,status:r.status,ms:r.ms,menuPairs:r.status===200?(kind==='priority'?1:kind==='menu'?e.ids.length:0):0};
 };
 try{await run(request,v=>now=v,()=>({calls:{...calls},auth,mutations,listingRows}),raw,streamRequest);assert.equal(mutations,0);}finally{heldTable='';heldPromise=null;server.closeAllConnections();server.close();await once(server,'close')}
}
const DURATION=300000;
function schedule(shopCount,foreground,active,mode='baseline',balanced=false){
 const rows=[],add=(kind,uid,period,offset,extra={})=>{for(let t=offset;t<DURATION;t+=period)rows.push({kind,uid,t,...extra})};
 const pair=mode==='pair-only'||mode==='both',stream=mode==='menu-only'||mode==='both';
 for(let i=0;i<foreground;i++){
  const period=i<active?30000:120000,offset=balanced?((i<active?Math.floor(i*period/Math.max(1,active)):Math.floor((i-active)*period/Math.max(1,foreground-active)))+10000)%period:Math.floor(i*period/foreground);
  add(pair?'pair':'history','u-'+i,period,offset);
  if(!pair)add('inbox','u-'+i,period,offset+1);
  const initial=Math.floor(i*58000/foreground),shop=i%shopCount;
  const ordered=Array.from({length:shopCount},(_,j)=>'shop-'+((shop+j)%shopCount));
  for(let t=initial;t<DURATION;t+=60000){
   const cycle='c-'+i+'-'+t;rows.push({kind:'catalog',t,cycle});
   if(t+1000<DURATION){
    if(stream)rows.push({kind:'menuStream',ids:ordered,t:t+1000,cycle});
    else{rows.push({kind:'priority',shop,t:t+1000,cycle});let batch=0;for(let b=1;b<ordered.length;b+=6)if(t+1001+batch<DURATION){rows.push({kind:'menu',ids:ordered.slice(b,b+6),t:t+1001+batch,cycle});batch++}}
   }
  }
  const quoteTime=balanced==='spread-quotes'?Math.floor(i*(DURATION-5000)/foreground)+5000:initial+5000;
  if(i%3===0&&quoteTime<DURATION)rows.push({kind:'quote',uid:'u-'+i,shop,t:quoteTime});
 }
 for(let i=0;i<shopCount;i++){add('orders','m-'+i,15000,(Math.floor(i*15000/shopCount)+(balanced?7000:0))%15000);add('shop','m-'+i,30000,(Math.floor(i*30000/shopCount)+(balanced?11000:0))%30000);}
 return rows.sort((a,b)=>a.t-b.t);
}
function summary(rows){return {attempts:rows.length,ok:rows.filter(r=>r.status===200).length,limited:rows.filter(r=>r.status===429).length,by_route:Object.fromEntries([...new Set(rows.map(r=>r.kind))].map(k=>{const a=rows.filter(r=>r.kind===k),ok=a.filter(r=>r.status===200);return [k,{attempts:a.length,ok:ok.length,limited:a.length-ok.length,p95_ok_ms:ok.length?stat(ok.map(r=>r.ms)).p95:null}]}))};}
try{
 await lab(20,async(request,setNow,counts,raw)=>{
  const input=quoteInput(0,'u-0');
  const quote=await raw(endpoints.quote,'u-0',input,'POST');assert.equal(quote.status,200);assert.equal(quote.body.quote.total_minor,2500);assert.equal(quote.body.quote.can_submit,false);assert.equal(quote.cache,'no-store');
  for(const [body,code] of [[{...input,launch_location:{lat:-27,lng:28}},'OUTSIDE_PICKUP_RADIUS'],[{...input,total_price:1},'UNSUPPORTED_INPUT']]){
   const r=await raw(endpoints.quote,'u-0',body,'POST');assert.equal(r.body.code,code);assert.equal(r.body.success,false);
  }
  const before=JSON.stringify(counts().calls);assert.equal((await raw(endpoints.quote,'revoked',input,'POST')).status,401);assert.equal(JSON.stringify(counts().calls),before);
  const denied=await raw('/api/v1/orders','u-0',input,'POST');assert.equal(denied.status,503);assert.equal(denied.body.code,'PICKUP_WRITES_DISABLED');assert.equal(JSON.stringify(counts().calls),before);
  missingViewAlias=true;try{const r=await raw(endpoints.quote,'u-0',input,'POST');assert.equal(r.status,503);assert.equal(r.body.code,'DATABASE_UNAVAILABLE');assert.equal(r.body.quote,undefined);}finally{missingViewAlias=false}
  process.env.LOCALEATS_PREVIEW_READ_ONLY='true';
  try{const beforeStrict=JSON.stringify(counts().calls);for(const [path,body,method] of [[endpoints.quote,input,'POST'],[endpoints.inbox,undefined,'GET'],['/api/v1/orders',input,'POST']]){const r=await raw(path,'u-0',body,method);assert.equal(r.status,503);assert.equal(r.body.code,'PREVIEW_READ_ONLY');}assert.equal(JSON.stringify(counts().calls),beforeStrict);}finally{delete process.env.LOCALEATS_PREVIEW_READ_ONLY;}
  emit('CONTRACT',{in_range_minor:2500,submission:false,legacy_price_injection:'denied',out_of_radius:'denied',revoked:'denied_before_db',missing_view_alias:'503_no_quote',strict_preview_quote_inbox_create:'denied_before_db',mutations:counts().mutations});
 });
 // Hold exact runtime and all security caps; compare protected-only demand with repeated public catalog.
 // Cross-check the exact same public projection against a bounded prefiltered repository request.
 await lab(20,async(request,setNow,counts,raw,streamRequest)=>{
  const repo=new SupabaseCatalogRepository(supabaseAdmin),ids=shops.slice(0,20).map(x=>x.id);
  const start=counts().listingRows,full=(await repo.getApprovedShops()).filter(x=>ids.includes(x.id)),mid=counts().listingRows;
  const filtered=await repo.getApprovedShopsByIds(ids),end=counts().listingRows;
  assert.deepEqual(filtered,full);assert.equal(mid-start,100);assert.equal(end-mid,20);
  // Real source listing includes closed & distant approved shops, not hidden/archived rows.
  const saved=[...shops.slice(0,4)].map(x=>({...x}));
  try{
   Object.assign(shops[0],{lat:-27,effective_is_active:false,is_active:false});
   Object.assign(shops[2],{approval_status:'pending'});
   Object.assign(shops[3],{archived_at:'fixture'});
   const normal=(await repo.getApprovedShops()).filter(x=>ids.includes(x.id));
   assert.deepEqual(await repo.getApprovedShopsByIds(ids),normal);
   const listStart=counts().listingRows;const listing=await raw(endpoints.catalog);assert.equal(listing.status,200);assert.equal(counts().listingRows-listStart,18,'actual promoted route fetches only approved, nonarchived pilot rows');
   assert.ok(listing.body.shops.some(x=>x.id==='shop-0'&&x.is_active===false&&x.lat===-27));
   assert.ok(!listing.body.shops.some(x=>['shop-2','shop-3','shop-20'].includes(x.id)));
   const partial=await streamRequest('menuStream',['shop-2','shop-1','shop-3','shop-20']);
   assert.equal(partial.frames.find(f=>f.kind==='priority').status,404);
   const menuFrame=partial.frames.find(f=>f.kind==='menu');
   assert.deepEqual(menuFrame.body.menus.map(m=>m.shop_id),['shop-1']);
  }finally{for(let i=0;i<saved.length;i++)Object.assign(shops[i],saved[i])}
  emit('PREFILTER',{normal_rows:100,filtered_rows:20,equal:true,closed_distant:true,pending_archived_excluded:true,unpublished_menu_excluded:true});
  // Catalog independent first card plus separate batch failure / delayed batch.
  failTable='menu_items:batch';let r=await streamRequest('menuStream',ids);
  assert.equal(r.frames.find(f=>f.kind==='priority').status,200);
  assert.ok(r.frames.filter(f=>f.kind==='menu').every(f=>f.status===503));failTable='';
  let release;heldTable='menu_items:batch';heldPromise=new Promise(ok=>release=ok);let firstSeen=false;
  try{r=await streamRequest('menuStream',ids,undefined,{onFrame:f=>{if(f.kind==='priority'){firstSeen=true;release()}}});assert.ok(firstSeen);assert.equal(r.frames.length,5);assert.ok(r.frames.every(f=>f.status===200))}finally{release();heldTable='';heldPromise=null}
  const before=JSON.stringify(counts());assert.equal((await raw(MENU_STREAM+'?ids=shop-0,shop-0')).status,400);assert.equal(JSON.stringify(counts()),before);
  // Exact-count oversized batch must return a real 413; no incomplete menu as truth.
  const originalLength=menu.length;
  try{
   for(let i=0;i<501;i++)menu.push({id:'oversize-'+i,shop_id:'shop-1',name:'Fixture',price:25,is_available:true});
   const oversized=await streamRequest('menuStream',['shop-0','shop-1','shop-2','shop-3','shop-4','shop-5','shop-6','shop-7']);
   assert.equal(oversized.frames.find(f=>f.kind==='priority').status,200);
   assert.equal(oversized.frames.find(f=>f.ids.includes('shop-1')).status,413);
   assert.equal(oversized.frames.find(f=>f.ids.includes('shop-7')).status,200);
  }finally{menu.splice(originalLength)}
  emit('CATALOG_PROGRESS',{priority_before_held_batch:true,batch_error_independent:true,ownership_and_public_gate:true,duplicate_denied_before_db:true,oversize_independent_413:true});
 });
 // Protected parts: both error directions, actual fresh token revocation and per-category caps.
 await lab(20,async(request,setNow,counts,raw,streamRequest)=>{
  let r=await streamRequest('pair',[],'u-1');assert.equal(r.frames.length,2);assert.ok(r.frames.every(f=>f.status===200));
  assert.equal(counts().auth,1);assert.equal(counts().calls['rpc:pickup_claim_push'],1);
  failTable='pickup_order_events';r=await streamRequest('pair',[],'u-1');assert.equal(r.frames.find(f=>f.kind==='history').status,200);assert.equal(r.frames.find(f=>f.kind==='inbox').status,503);
  failTable='orders';r=await streamRequest('pair',[],'u-1');assert.equal(r.frames.find(f=>f.kind==='history').status,503);assert.equal(r.frames.find(f=>f.kind==='inbox').status,200);failTable='';
  for(const [table,fast] of [['pickup_order_events','history'],['orders','inbox']]){
   let release;heldTable=table;heldPromise=new Promise(ok=>release=ok);let first=null;
   try{r=await streamRequest('pair',[],'u-1',{onFrame:f=>{if(first===null){first=f.kind;release()}}});assert.equal(first,fast);assert.ok(r.frames.every(f=>f.status===200))}
   finally{release();heldTable='';heldPromise=null}
  }
  const start=JSON.stringify(counts().calls);assert.equal((await streamRequest('pair',[],'revoked')).status,401);assert.equal(JSON.stringify(counts().calls),start);
  for(const flag of ['LOCALEATS_PREVIEW_READ_ONLY','VERCEL_ENV']){
   process.env[flag]=flag==='VERCEL_ENV'?'preview':'true';
   try{const before=JSON.stringify(counts());assert.equal((await streamRequest('pair',[],'u-1')).status,503);assert.equal(JSON.stringify(counts()),before)}
   finally{delete process.env[flag]}
  }
  emit('PROTECTED_PROGRESS',{both_held_directions_independent:true,both_failure_directions_independent:true,revoked_before_db:true,strict_and_legacy_preview_denied:true,empty_claim_not_suppressed:true});
 });
 await lab(20,async(request,setNow,counts,raw,streamRequest)=>{
  for(let i=0;i<30;i++)assert.equal((await raw(endpoints.inbox,'u-2')).status,200);
  let before=counts().calls['rpc:pickup_claim_push'];let r=await streamRequest('pair',[],'u-2');assert.equal(r.frames.find(f=>f.kind==='history').status,200);assert.equal(r.frames.find(f=>f.kind==='inbox').status,429);assert.equal(counts().calls['rpc:pickup_claim_push'],before);
  for(let i=0;i<240;i++)assert.equal((await raw(endpoints.history,'u-3')).status,200);
  r=await streamRequest('pair',[],'u-3');assert.equal(r.frames.find(f=>f.kind==='history').status,429);assert.equal(r.frames.find(f=>f.kind==='inbox').status,200);
  emit('ACTOR',{notification_cap30:true,read_cap240:true,opposite_category_delivered:true,denied_claim_not_executed:true,actual_admission:true});
 });
 // A stream receiving a later frame after local A→B→A generation invalidation fails closed.
 await lab(20,async(request,setNow,counts,raw,streamRequest)=>{
  let release;heldTable='pickup_order_events';heldPromise=new Promise(ok=>release=ok);let gen=1;const captured=gen;const applied=[];
  try{
   await assert.rejects(streamRequest('pair',[],'u-1',{current:()=>gen===captured,onFrame:f=>{applied.push(f.kind);gen++;release()}}),/SESSION_CHANGED/);
   assert.deepEqual(applied,['history']);
  }finally{release();heldTable='';heldPromise=null}
  emit('SESSION',{late_frame_after_generation_change_rejected:true,not_mounted_app_proof:true});
 });
 // Optimistic steady demand before checkout, reconnect or retries. Each merchant has
 // four order ticks and two shop ticks/min; merging only their two coincident ticks
 // saves at most two admitted authenticated transports per merchant per minute.
 for(const shops of [10,20])for(const foreground of [225,275]){
  const auth=2*foreground+6*shops,all=auth+2*foreground;
  const optimisticAuth=2*foreground+4*shops,optimisticAll=optimisticAuth+2*foreground;
  emit('PG4_BOUND',{shops,foreground,auth,all,auth_cap:DEFAULT_LIMITS.auth,all_cap:DEFAULT_LIMITS.all,optimistic_merchant_pair_auth:optimisticAuth,optimistic_merchant_pair_all:optimisticAll,quote_extra:true,merchant_pair_not_implemented:true});
  if(shops===20&&foreground===275){assert.ok(auth>DEFAULT_LIMITS.auth);assert.ok(optimisticAuth>DEFAULT_LIMITS.auth);}
 }
 const scenarios=[];
 for(const shops of [10,20])for(const foreground of [225,275])scenarios.push({shops,foreground,active:foreground,mode:'both',balanced:false,stress:'all-active'});
 for(const shops of [10,20])for(const foreground of [225,275])scenarios.push({shops,foreground,active:foreground,mode:'both',balanced:true,stress:'all-active-balanced'});
 scenarios.push({shops:20,foreground:225,active:225,mode:'both',balanced:'spread-quotes',stress:'all-active-distributed-quote-arrivals'});
 for(const scenario of scenarios)await lab(scenario.shops,async(request,setNow,counts)=>{
  const offered=schedule(scenario.shops,scenario.foreground,scenario.active,scenario.mode,scenario.balanced);
  const rows=[],windows=Array.from({length:DURATION/60000},()=>[]),catalogResult=new Map(),skipped={priority:0,menu:0,menuStream:0},started=performance.now(),cpu=process.cpuUsage();let peak=process.memoryUsage().rss;
  for(const e of offered){
   // A listing rejection prevents the client from starting its dependent menu reads.
   // Never silently treat skipped menu requests as successful. No retry or fake success.
   if((e.kind==='menu'||e.kind==='priority'||e.kind==='menuStream')&&catalogResult.get(e.cycle)!==200){skipped[e.kind]++;continue;}
   setNow(e.t);const row=await request(e);
   if(e.kind==='catalog')catalogResult.set(e.cycle,row.status);
   rows.push(row);windows[Math.floor(e.t/60000)].push(row);peak=Math.max(peak,process.memoryUsage().rss);
  }
  assert.equal(rows.length+skipped.priority+skipped.menu+skipped.menuStream,offered.length);
  // Each budget starts when the first request enters that key, not an absolute clock.
  // Preserve the actual middleware and per-route Retry-After assertions; totals bounded.
  assert.ok(counts().auth<=DEFAULT_LIMITS.auth*5);assert.equal(counts().mutations,0);
  const used=process.cpuUsage(cpu);
  emit('PG3_CAPACITY',{...scenario,menu_requests_modeled:true,prototype_only:scenario.mode!=='baseline',frames_ok:rows.flatMap(r=>r.frames??[]).filter(f=>f.status===200).length,frames_limited:rows.flatMap(r=>r.frames??[]).filter(f=>f.status===429).length,menu_pairs_delivered:rows.reduce((n,r)=>n+(r.menuPairs??0)+(r.frames??[]).reduce((m,f)=>m+f.items,0),0),logical_ok:rows.reduce((n,r)=>n+(r.status===200?(r.frames?r.frames.filter(f=>f.status===200).length:1):0),0),registered_accounts:scenario.foreground,virtual_ms:DURATION,offered:offered.length,offered_auth_by_minute:Array.from({length:5},(_,i)=>offered.filter(e=>e.uid&&Math.floor(e.t/60000)===i).length),skipped,windows:windows.map(summary),...summary(rows),...counts(),provider_sends:0,elapsed_ms:Math.round(performance.now()-started),cpu_ms:(used.user+used.system)/1000,rss_peak_bytes:peak});
 });
 // Bounded concurrent reconnect burst against actual loopback routes; no claims of hosted throughput.
 await lab(20,async(request,setNow,counts)=>{
  setNow(0);const tasks=[];let attempted=0,limited=0,pairs=0;
  const doReq=async e=>{const row=await request(e);attempted++;if(row.status===429)limited++;for(const f of row.frames??[]){if(f.status===429)limited++;pairs+=f.items}return row};
  for(let i=0;i<275;i++)tasks.push(async()=>{
   await doReq({kind:'pair',uid:'u-'+i});
   const r=await doReq({kind:'catalog'});
   if(r.status===200)await doReq({kind:'menuStream',ids:Array.from({length:20},(_,j)=>'shop-'+((i+j)%20))});
   if(i%3===0)await doReq({kind:'quote',uid:'u-'+i,shop:i%20});
  });
  for(let i=0;i<20;i++)tasks.push(async()=>{await doReq({kind:'orders',uid:'m-'+i});await doReq({kind:'shop',uid:'m-'+i})});
  let next=0;await Promise.all(Array.from({length:12},async()=>{while(next<tasks.length){const i=next++;await tasks[i]()}}));
  assert.equal(attempted,957);assert.equal(limited,0);assert.equal(pairs,5500);assert.equal(counts().auth,407);
  emit('RECONNECT',{shops:20,customers:275,workers:12,attempted,limited,menu_pairs:pairs,...counts(),hosted_requests:0});
 });
 emit('FINAL',{status:'pg3_prototype_only_complete',public_orders:false,hosted_requests:0});
}finally{supabaseAdmin.from=original.from;supabaseAdmin.rpc=original.rpc;authAdmin.verifyIdToken=original.verify;await deleteApp(fixtureApp)}
