// L4-PG5 loopback-only security-preserving read accounting and all-active capacity.
// PG4 fixture setup copied verbatim except scoped PG5 test hooks; prior harness unchanged.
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
const revokedTokens=new Set();
const CHECKED_FEED='/api/v1/pg5-checked-feed';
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
authAdmin.verifyIdToken=async(token,revoked)=>{assert.equal(revoked,true);auth++;if(token==='revoked'||revokedTokens.has(token))throw new Error('fixture revoked');return {uid:token}};

const endpoints={history:'/api/v1/orders',inbox:'/api/v1/notifications',orders:'/api/v1/merchant/orders',shop:'/api/v1/merchant/shop',quote:'/api/v1/orders/quote',catalog:'/api/v1/catalog/shops'};
const quoteInput=(shop,uid)=>({contract_version:'pickup-v1',idempotency_key:'11111111-1111-4111-8111-'+String(Number(uid.slice(2))||0).padStart(12,'0'),shop_id:'shop-'+shop,items:[{menu_item_id:'item-'+shop,quantity:1}],delivery_type:'collection',delivery_schedule_mode:'standard',payment_method:'cash',customer_details:{name:'Fixture',phone:'+27712345678'},launch_location:{lat:-26,lng:28}});
async function lab(shopCount,run){
 let now=0;calls={};auth=0;mutations=0;listingRows=0;failTable='';heldTable='';heldPromise=null;revokedTokens.clear();let beforeSecond=async()=>{};
 const app=express();configureApiCacheSafety(app);app.use(createApiAdmission({...DEFAULT_LIMITS},()=>now));app.use(previewReadOnlyGate);app.use(legacyOrderGuard);app.use(pickupWriteGate);app.use(launchCapabilityGate);app.use(express.json({limit:'100kb',inflate:false}));
 app.use('/api/v1/orders',customerOrderRoutes);app.use('/api/v1',pickupNotificationRoutes);app.use('/api/v1/merchant/orders',merchantOrderRoutes);app.use('/api/v1/merchant',merchantRoutes);
 const catalog=makeCatalogRouter(new SupabaseCatalogRepository(supabaseAdmin),new Set(shops.slice(0,shopCount).map(x=>x.id)));
 // Mount only the known PG3 PUBLIC catalog fixture; deliberately do not mount its unsafe protected stream.
 mountPrototype({get(path,...handlers){if(path===MENU_STREAM)app.get(path,...handlers);else assert.equal(path,READ_STREAM)}},catalog,customerOrderRoutes,pickupNotificationRoutes);
 // Test-only envelope. Outer request pays the actual all budget. Each fixed logical
 // read is a real loopback HTTP GET to the original route and pays ALL, AUTH and
 // category independently. No manual admission override or fresh-auth shortcut.
 app.get(CHECKED_FEED,async(req,res)=>{
  if(process.env.VERCEL_ENV==='preview'||process.env.LOCALEATS_PREVIEW_READ_ONLY==='true'){res.status(503).set('Cache-Control','no-store').json({success:false,code:'PREVIEW_READ_ONLY'});return;}
  if(req.method!=='GET'){res.status(405).end();return;}
  if(Object.keys(req.query).length){res.status(400).json({success:false,code:'INVALID_QUERY'});return;}
  const controller=new AbortController();res.on('close',()=>controller.abort());
  res.status(200).set('Content-Type','application/x-ndjson; charset=utf-8').set('Cache-Control','no-store').flushHeaders();
  try{
   for(const kind of ['history','inbox']){
    if(kind==='inbox')await beforeSecond(); // controlled test barrier, NOT a client acknowledgement protocol
    if(controller.signal.aborted)break;
    const inner=await fetch(base+endpoints[kind],{method:'GET',headers:req.headers.authorization?{Authorization:req.headers.authorization}:{},cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])});
    const data=await inner.json();
    if(controller.signal.aborted)break;
    const frame=JSON.stringify({kind,ids:[],status:inner.status,body:data,retry:inner.headers.get('retry-after')})+'\n';
    assert.ok(Buffer.byteLength(frame)<=1024*1024);
    if(!res.write(frame))await new Promise(resolve=>{const done=()=>{res.off('drain',done);res.off('close',done);resolve()};res.once('drain',done);res.once('close',done)});
   }
  }catch(error){if(!controller.signal.aborted){res.destroy();return;}}
  finally{if(!res.destroyed&&!controller.signal.aborted)res.end();}
 });
 app.use('/api/v1/catalog',catalog);
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 const raw=async(path,uid,body,method='GET')=>{const t=performance.now(),res=await fetch(base+path,{method,headers:{...(uid?{Authorization:'Bearer fb-'+uid}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(5000)});return {status:res.status,body:await res.json(),retry:res.headers.get('retry-after'),cache:res.headers.get('cache-control'),ms:performance.now()-t};};
 const streamRequest=async(kind,ids,uid,opts={})=>{assert.ok(['checkedFeed','menuStream'].includes(kind));const path=kind==='checkedFeed'?CHECKED_FEED:MENU_STREAM+'?ids='+encodeURIComponent(ids.join(','));const r=await fetch(base+path,{headers:uid?{Authorization:'Bearer fb-'+uid}:{},signal:opts.signal??AbortSignal.timeout(5000),cache:'no-store'});return readFrames(r,kind==='checkedFeed'?expectedProtected():expectedMenus(ids),opts)};
 const request=async(e)=>{
  const kind=e.kind,uid=e.uid,shop=e.shop??0;
  if(kind==='checkedFeed'||kind==='menuStream'){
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
 try{await run(request,v=>now=v,()=>({calls:{...calls},auth,mutations,listingRows}),raw,streamRequest,{beforeSecond:fn=>beforeSecond=fn});assert.equal(mutations,0);}finally{heldTable='';heldPromise=null;server.closeAllConnections();server.close();await once(server,'close')}
}
const DURATION=300000;
function schedule(shopCount,foreground,active,mode='baseline',balanced=false){
 const rows=[],add=(kind,uid,period,offset,extra={})=>{for(let t=offset;t<DURATION;t+=period)rows.push({kind,uid,t,...extra})};
 const pair=mode==='checked-feed',stream=mode==='menu-only'||mode==='checked-feed';
 for(let i=0;i<foreground;i++){
  const period=i<active?30000:120000,offset=balanced?((i<active?Math.floor(i*period/Math.max(1,active)):Math.floor((i-active)*period/Math.max(1,foreground-active)))+10000)%period:Math.floor(i*period/foreground);
  add(pair?'checkedFeed':'history','u-'+i,period,offset);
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
 // Actual original route security and quote contract; no mounted unsafe PG3 protected stream.
 await lab(20,async(request,setNow,counts,raw,streamRequest,hooks)=>{
  const input=quoteInput(0,'u-0');
  const q=await raw(endpoints.quote,'u-0',input,'POST');assert.equal(q.status,200);assert.equal(q.body.quote.total_minor,2500);assert.equal(q.body.quote.service_fee_minor,0);assert.equal(q.body.quote.delivery_fee_minor,0);assert.equal(q.body.quote.can_submit,false);
  for(const [body,code] of [[{...input,launch_location:{lat:-27,lng:28}},'OUTSIDE_PICKUP_RADIUS'],[{...input,total_price:1},'UNSUPPORTED_INPUT']]){const r=await raw(endpoints.quote,'u-0',body,'POST');assert.equal(r.body.code,code);assert.equal(r.body.success,false)}
  missingViewAlias=true;try{const r=await raw(endpoints.quote,'u-0',input,'POST');assert.equal(r.status,503);assert.equal(r.body.quote,undefined)}finally{missingViewAlias=false}
  const first=await raw(endpoints.history,'u-1');assert.equal(first.status,200);assert.ok(first.body.orders.every(o=>o.user_id==='u-1'));
  revokedTokens.add('u-1');const before=JSON.stringify(counts().calls);
  assert.equal((await raw(endpoints.inbox,'u-1')).status,401);assert.equal(JSON.stringify(counts().calls),before);
  revokedTokens.clear();
  // Conditionally reading the same protected representation is not a free authenticated
  // request. Original cache safety and notification claim behavior are not altered.
  const beforePair=counts();const pair=await streamRequest('checkedFeed',[],'u-2');
  assert.equal(pair.status,200);assert.deepEqual(pair.frames.map(f=>f.status),[200,200]);assert.equal(counts().auth-beforePair.auth,2);
  assert.equal(counts().calls['rpc:pickup_claim_push']-(beforePair.calls['rpc:pickup_claim_push']??0),1);
  assert.ok(pair.frames[0].body.orders.every(o=>o.user_id==='u-2'));
  const beforeRev=counts();let release;const barrier=new Promise(ok=>release=ok);hooks.beforeSecond(()=>barrier);
  try{const r=await streamRequest('checkedFeed',[],'u-3',{onFrame:f=>{if(f.kind==='history'){revokedTokens.add('u-3');release()}}});
   assert.deepEqual(r.frames.map(f=>f.status),[200,401]);assert.equal(counts().auth-beforeRev.auth,2);
   assert.equal(counts().calls['rpc:pickup_claim_push'],beforeRev.calls['rpc:pickup_claim_push']);
  }finally{release();hooks.beforeSecond(async()=>{});revokedTokens.clear()}
  // Fresh verifications are required for each sub-read even if first one fails.
  failTable='orders';try{const r=await streamRequest('checkedFeed',[],'u-4');assert.deepEqual(r.frames.map(f=>f.status),[503,200])}finally{failTable=''}
  failTable='pickup_order_events';try{const r=await streamRequest('checkedFeed',[],'u-4');assert.deepEqual(r.frames.map(f=>f.status),[200,503])}finally{failTable=''}
  const beforeStrict=counts();for(const flag of ['LOCALEATS_PREVIEW_READ_ONLY','VERCEL_ENV']){
   process.env[flag]=flag==='VERCEL_ENV'?'preview':'true';
   try{
    const r=await streamRequest('checkedFeed',[],'u-5');assert.equal(r.status,503);
    assert.equal((await raw(endpoints.inbox,'u-5')).status,503);
    assert.equal((await raw(endpoints.quote,'u-5',input,'POST')).status,503);
    assert.equal((await raw('/api/v1/orders','u-5',input,'POST')).status,503);
   }finally{delete process.env[flag]}
  }
  assert.deepEqual(counts(),beforeStrict);assert.equal(counts().mutations,0);
  emit('PG5_SECURITY',{quote_minor:2500,zero_fees:true,can_submit:false,injection_and_radius_denied:true,missing_alias_503:true,original_second_read_revocation_denied:true,checked_feed_auth_per_success:2,checked_feed_revocation_between_frames_denied:true,checked_feed_no_claim_after_revocation:true,both_error_directions:true,strict_and_legacy_hard_off:true,client_ack_not_implemented:true,stream_not_approved:true,provider_sends:0});
 });
 // Actual fixed cap verified with distinct synthetic users, no global/actor bypass.
 await lab(20,async(request,setNow,counts,raw,streamRequest)=>{
  for(let i=0;i<300;i++){const r=await streamRequest('checkedFeed',[],'u-'+i);assert.equal(r.status,200);assert.deepEqual(r.frames.map(f=>f.status),[200,200]);}
  assert.equal(counts().auth,600);assert.equal(counts().calls['rpc:pickup_claim_push'],300);
  const limit=await streamRequest('checkedFeed',[],'u-301');assert.equal(limit.status,200);assert.deepEqual(limit.frames.map(f=>f.status),[429,429]);assert.equal(counts().auth,600);assert.equal(counts().calls['rpc:pickup_claim_push'],300);
  // 301 envelopes + 602 subrequests consume 903 all credits, including denied auth checks.
  for(let i=0;i<297;i++)assert.equal((await raw(endpoints.catalog)).status,200);
  const denied=await raw(endpoints.catalog);assert.equal(denied.status,429);assert.ok(+denied.retry>0);
  setNow(60000);assert.equal((await raw(endpoints.history,'u-301')).status,200);
  emit('PG5_ACCOUNTING',{auth_cap:600,all_cap:1200,complete_feeds:300,extra_feed_frame_status:[429,429],auth_before_reset:600,empty_claims:300,public_all_credits_after_301_feeds:297,after_window_reset:200});
 });
 await lab(20,async(request,setNow,counts,raw,streamRequest)=>{
  for(let i=0;i<30;i++)assert.equal((await raw(endpoints.inbox,'u-7')).status,200);
  let n=counts().calls['rpc:pickup_claim_push'];let r=await streamRequest('checkedFeed',[],'u-7');assert.deepEqual(r.frames.map(f=>f.status),[200,429]);assert.equal(counts().calls['rpc:pickup_claim_push'],n);
  for(let i=0;i<240;i++)assert.equal((await raw(endpoints.history,'u-8')).status,200);
  r=await streamRequest('checkedFeed',[],'u-8');assert.deepEqual(r.frames.map(f=>f.status),[429,200]);assert.equal(counts().calls['rpc:pickup_claim_push'],n+1);
  emit('PG5_ACTOR',{read_cap:240,notification_cap:30,opposite_category_preserved:true,no_denied_claim:true});
 });
 const scenarios=[];
 for(const shops of [10,20])for(const foreground of [225,275]){
  const auth=4*foreground+6*shops,all=auth+2*foreground;
  emit('PG5_BOUND',{shops,foreground,actual_separate_auth:auth,public_two_call_floor_all:all,auth_cap:DEFAULT_LIMITS.auth,all_cap:DEFAULT_LIMITS.all,auth_excess:auth-DEFAULT_LIMITS.auth,upper_all_active_users_before_quotes:Math.floor((DEFAULT_LIMITS.auth-6*shops)/4),one_start_auth_unsafe:true,checked_envelope_inner_all:auth+2*foreground+2*foreground});
  assert.ok(auth>DEFAULT_LIMITS.auth);
  scenarios.push({shops,foreground,active:foreground,mode:'menu-only',balanced:false,stress:'all-active-separate'});
  scenarios.push({shops,foreground,active:Math.ceil(foreground*.35),mode:'menu-only',balanced:false,stress:'mixed-separate'});
 }
 scenarios.push({shops:20,foreground:225,active:225,mode:'menu-only',balanced:'spread-quotes',stress:'all-active-distributed-quotes'});
 scenarios.push({shops:20,foreground:275,active:275,mode:'menu-only',balanced:true,stress:'all-active-protected-only',protectedOnly:true});
 scenarios.push({shops:20,foreground:275,active:275,mode:'checked-feed',balanced:false,stress:'all-active-checked-envelope'});
 for(const scenario of scenarios)await lab(scenario.shops,async(request,setNow,counts)=>{
  let offered=schedule(scenario.shops,scenario.foreground,scenario.active,scenario.mode,scenario.balanced);
  if(scenario.protectedOnly)offered=offered.filter(e=>e.uid&&e.kind!=='quote'); // optimistic: no quote or public demand at all
  const rows=[],windows=Array.from({length:DURATION/60000},()=>[]),catalogResult=new Map(),skipped={priority:0,menu:0,menuStream:0};
  for(const e of offered){if((e.kind==='menu'||e.kind==='priority'||e.kind==='menuStream')&&catalogResult.get(e.cycle)!==200){skipped[e.kind]++;continue;}
   setNow(e.t);const row=await request(e);if(e.kind==='catalog')catalogResult.set(e.cycle,row.status);rows.push(row);windows[Math.floor(e.t/60000)].push(row);
  }
  assert.equal(rows.length+skipped.priority+skipped.menu+skipped.menuStream,offered.length);assert.ok(counts().auth<=DEFAULT_LIMITS.auth*5);assert.equal(counts().mutations,0);
  const frames=rows.flatMap(r=>r.frames??[]),stats=summary(rows);
  const result={...scenario,virtual_ms:DURATION,offered:offered.length,offered_auth_by_minute:Array.from({length:5},(_,i)=>offered.filter(e=>e.uid&&Math.floor(e.t/60000)===i).reduce((n,e)=>n+(e.kind==='checkedFeed'?2:1),0)),skipped,...stats,protected_frames_ok:frames.filter(f=>['history','inbox'].includes(f.kind)&&f.status===200).length,protected_frames_limited:frames.filter(f=>['history','inbox'].includes(f.kind)&&f.status===429).length,protected_frames_not_attempted:2*rows.filter(r=>r.kind==='checkedFeed'&&r.status===429).length,menu_pairs_delivered:rows.reduce((n,r)=>n+(r.menuPairs??0)+(r.frames??[]).reduce((m,f)=>m+f.items,0),0),windows:windows.map(summary),...counts(),provider_sends:0,hosted_requests:0};
  if(scenario.stress.startsWith('all-active'))assert.ok(result.limited+result.protected_frames_limited>0,'all-active unsupported must remain visibly limited');
  emit('PG5_CAPACITY',result);
 });
 emit('PG5_FINAL',{no_runtime_transport:true,security_accounting_rehearsed:true,public_orders:false,hosted_requests:0});
}finally{supabaseAdmin.from=original.from;supabaseAdmin.rpc=original.rpc;authAdmin.verifyIdToken=original.verify;await deleteApp(fixtureApp)}
