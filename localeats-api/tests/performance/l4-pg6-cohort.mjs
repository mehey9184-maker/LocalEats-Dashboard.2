// PG6 original mounted routes only; fixture derived from PG5, not a runtime router.
// All requests synthetic, credential-free, loopback only. Fresh per-request auth.
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import {performance,monitorEventLoopDelay} from 'node:perf_hooks';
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
 let now=0;calls={};auth=0;mutations=0;listingRows=0;failTable='';heldTable='';heldPromise=null;revokedTokens.clear();
 const app=express();configureApiCacheSafety(app);app.use(createApiAdmission({...DEFAULT_LIMITS},()=>now));app.use(previewReadOnlyGate);app.use(legacyOrderGuard);app.use(pickupWriteGate);app.use(launchCapabilityGate);app.use(express.json({limit:'100kb',inflate:false}));
 app.use('/api/v1/orders',customerOrderRoutes);app.use('/api/v1',pickupNotificationRoutes);app.use('/api/v1/merchant/orders',merchantOrderRoutes);app.use('/api/v1/merchant',merchantRoutes);
 const catalog=makeCatalogRouter(new SupabaseCatalogRepository(supabaseAdmin),new Set(shops.slice(0,shopCount).map(x=>x.id)));
 app.use('/api/v1/catalog',catalog);
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 const raw=async(path,uid,body,method='GET')=>{const t=performance.now(),res=await fetch(base+path,{method,headers:{...(uid?{Authorization:'Bearer fb-'+uid}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(5000)});return {status:res.status,body:await res.json(),retry:res.headers.get('retry-after'),cache:res.headers.get('cache-control'),ms:performance.now()-t};};
 const request=async(e)=>{
  const kind=e.kind,uid=e.uid,shop=e.shop??0;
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
 try{await run(request,v=>now=v,()=>({calls:{...calls},auth,mutations,listingRows}),raw);assert.equal(mutations,0);}finally{heldTable='';heldPromise=null;server.closeAllConnections();server.close();await once(server,'close')}
}

const DURATION=360000;
// Conservative operations model, NOT a client throttle or a reserved server bucket.
// Signed-in foreground includes active and verified-idle users; enrolled offline do not generate API reads.
// Original client sends priority GET + independently batched remaining menus. Smaller/single
// groups stress partial coalescing/large batch fallback; no prototype route. Each merchant
// shop refresh may replace currentShop and trigger menu ownership recheck plus public menu.
function schedule(sc){
 const {shops,active,idle,menuWidth,phase,wave}=sc,foreground=active+idle;
 const rows=[];
 const add=(kind,t,extra={})=>{if(t<DURATION)rows.push({kind,t,...extra})};
 const repeat=(kind,period,offset,extra={})=>{for(let t=offset;t<DURATION;t+=period)add(kind,t,extra)};
 const offset=(i,n,period)=>phase==='sync'?0:Math.floor(i*period/Math.max(n,1));
 const catalog=(i,t,tag)=>{
   const cycle=tag+'-'+i+'-'+t;
   add('catalog',t,{cycle,tag});
   const ids=Array.from({length:shops},(_,j)=>(i+j)%shops);
   add('priority',t+100,{shop:ids[0],cycle,tag});
   for(let j=1;j<ids.length;j+=menuWidth){
    const group=ids.slice(j,j+menuWidth);
    if(group.length===1)add('priority',t+100+j,{shop:group[0],cycle,tag});
    else add('menu',t+100+j,{ids:group.map(k=>'shop-'+k),cycle,tag});
   }
 };
 const feed=(i,t,tag)=>{add('history',t,{uid:'u-'+i,tag});add('inbox',t+5,{uid:'u-'+i,tag});};
 for(let i=0;i<foreground;i++){
   const period=i<active?30000:120000;
   for(let t=offset(i,i<active?active:foreground,period);t<DURATION;t+=period)feed(i,t,'regular');
   for(let t=offset(i,foreground,60000);t<DURATION;t+=60000)catalog(i,t,'regular');
   // quote-only: one quote/minute for 1 in 3 active people, no mutation, no replay.
   if(i<active && i%3===0)repeat('quote',60000,Math.min(59900,offset(i,active,59000)+500),{uid:'u-'+i,shop:i%shops,tag:'regular'});
 }
 for(let i=0;i<shops;i++){
   const uid='m-'+i,t0=offset(i,shops,15000),t1=offset(i,shops,30000);
   repeat('orders',15000,t0,{uid,tag:'regular'});
   for(let t=t1;t<DURATION;t+=30000){
     add('shop',t,{uid,tag:'regular'});
     add('shop',t+50,{uid,tag:'merchant-menu-owner'});
     add('priority',t+100,{shop:i,tag:'merchant-menu'});
   }
 }
 if(wave){
  const t=130000;
  // Bounded missed push/reconnect wake in same minute while normal traffic continues.
  // Every merchant recovers orders and shop/menu ownership; 25% foreground customers
  // refresh their two independent protected GETs and catalog; every fourth active
  // customer adds an explicit quote. Extra scripted reads are not automatic mutations.
  for(let i=0;i<shops;i++){
    const uid='m-'+i;
    add('orders',t,{uid,tag:'recovery'});add('shop',t+10,{uid,tag:'recovery'});
    add('shop',t+50,{uid,tag:'recovery'});add('priority',t+100,{shop:i,tag:'recovery'});
  }
  for(let i=0;i<Math.ceil(foreground/4);i++){feed(i,t+200,'recovery');catalog(i,t+250,'recovery');}
  for(let i=0;i<active;i+=4)add('quote',t+500,{uid:'u-'+i,shop:i%shops,tag:'recovery'});
 }
 return rows.sort((a,b)=>a.t-b.t);
}
const scenarios=[
 {name:'10-bounded',shops:10,enrolled:225,active:35,idle:5,menuWidth:6,phase:'spread',wave:false},
 {name:'10-bounded-wave',shops:10,enrolled:225,active:35,idle:5,menuWidth:6,phase:'sync',wave:true},
 {name:'10-bounded-single-wave',shops:10,enrolled:225,active:35,idle:5,menuWidth:1,phase:'sync',wave:true},
 {name:'10-growth-wave',shops:10,enrolled:275,active:50,idle:10,menuWidth:6,phase:'sync',wave:true},
 {name:'10-growth-single-wave',shops:10,enrolled:275,active:50,idle:10,menuWidth:1,phase:'sync',wave:true},
 {name:'20-bounded',shops:20,enrolled:225,active:20,idle:5,menuWidth:6,phase:'spread',wave:false},
 {name:'20-bounded-wave',shops:20,enrolled:225,active:20,idle:5,menuWidth:6,phase:'sync',wave:true},
 {name:'20-bounded-small-batches-wave',shops:20,enrolled:225,active:20,idle:5,menuWidth:3,phase:'sync',wave:true},
 {name:'20-bounded-single-wave',shops:20,enrolled:225,active:20,idle:5,menuWidth:1,phase:'sync',wave:true},
 {name:'20-growth-wave',shops:20,enrolled:275,active:30,idle:10,menuWidth:6,phase:'sync',wave:true},
 {name:'20-growth-single-wave',shops:20,enrolled:275,active:30,idle:10,menuWidth:1,phase:'sync',wave:true},
 {name:'20-expanded-wave',shops:20,enrolled:275,active:45,idle:15,menuWidth:6,phase:'sync',wave:true},
 {name:'20-foreground-enrollment',shops:20,enrolled:225,active:0,idle:225,menuWidth:6,phase:'sync',wave:true}
];
try{
 for(const sc of scenarios)await lab(sc.shops,async(request,setNow,counts,raw)=>{
  const tasks=schedule(sc),rows=[],catalogResult=new Map(),windows=Array.from({length:6},(_,i)=>({minute:i+1,offered:0,offeredAuth:0,attempted:0,ok:0,limited:0,skipped:0,recoveryOffered:0,recoveryOK:0}));let peakParallel=0;
  // Fixed virtual clock; at each time run at most 16 actual concurrent loopback requests.
  for(let i=0;i<tasks.length;){
   const t=tasks[i].t;let j=i;while(j<tasks.length&&tasks[j].t===t)j++;
   setNow(t);const w=windows[Math.floor(t/60000)],due=tasks.slice(i,j),eligible=[];
   for(const e of due){
    w.offered++;if(e.uid)w.offeredAuth++;if(e.tag==='recovery')w.recoveryOffered++;
    if(e.cycle&&e.kind!=='catalog'&&catalogResult.get(e.cycle)!==200){w.skipped++;continue;}
    eligible.push(e);
   }
   for(let k=0;k<eligible.length;k+=16){
    const batch=eligible.slice(k,k+16);peakParallel=Math.max(peakParallel,batch.length);
    const result=await Promise.all(batch.map(e=>request(e)));
    for(let b=0;b<batch.length;b++){
     const e=batch[b],r=result[b];w.attempted++;if(r.status===200){w.ok++;if(e.tag==='recovery')w.recoveryOK++;}else w.limited++;
     if(e.kind==='catalog')catalogResult.set(e.cycle,r.status);
     rows.push({...r,tag:e.tag,minute:w.minute});
    }
   }
   i=j;
  }
  assert.equal(windows.reduce((n,w)=>n+w.attempted+w.skipped,0),tasks.length);
  assert.equal(counts().mutations,0);assert.ok(counts().auth<=DEFAULT_LIMITS.auth*6);
  const skipped=windows.reduce((n,w)=>n+w.skipped,0),limited=rows.filter(r=>r.status===429).length;
  const peakAuth=Math.max(...windows.map(w=>w.offeredAuth)),peakAll=Math.max(...windows.map(w=>w.offered));
  const regularPeakAuth=Math.max(...windows.filter(w=>w.recoveryOffered===0).map(w=>w.offeredAuth));
  const regularPeakAll=Math.max(...windows.filter(w=>w.recoveryOffered===0).map(w=>w.offered));
  const normalHeadroom=regularPeakAuth<=480&&regularPeakAll<=960; // 20% policy hypothesis, not enforced reservation
  const waveHeadroom=peakAuth<=540&&peakAll<=1080; // >=10% residual after modelled wake
  const byRoute=Object.fromEntries([...new Set(rows.map(r=>r.kind))].map(kind=>{const a=rows.filter(r=>r.kind===kind);return [kind,{attempts:a.length,ok:a.filter(r=>r.status===200).length,limited:a.filter(r=>r.status===429).length}]}));
  const result={...sc,virtual_ms:DURATION,foreground:sc.active+sc.idle,offline:sc.enrolled-sc.active-sc.idle,offered:tasks.length,attempted:rows.length,ok:rows.length-limited,limited,skipped,peakAuth,peakAll,regularPeakAuth,regularPeakAll,authReserve:600-peakAuth,allReserve:1200-peakAll,normalHeadroom,waveHeadroom,modelGate:limited===0&&skipped===0&&normalHeadroom&&waveHeadroom,peakParallel,byRoute,windows,actualAuth:counts().auth,provider_sends:0,hosted_requests:0};
  if(sc.name==='20-foreground-enrollment')assert.ok(limited+skipped>0,'all foreground cannot be treated as enrolled offline');
  emit('PG6_COHORT',result);
 });
 // Independently verify revocation/new auth, strict Preview hard-off and pricing on actual routes.
 await lab(20,async(request,setNow,counts,raw)=>{
  const q=await raw(endpoints.quote,'u-0',quoteInput(0,'u-0'),'POST');
  assert.equal(q.status,200);assert.equal(q.body.quote.total_minor,2500);assert.equal(q.body.quote.service_fee_minor,0);assert.equal(q.body.quote.can_submit,false);
  const history=await raw(endpoints.history,'u-1');assert.equal(history.status,200);assert.ok(history.body.orders.every(o=>o.user_id==='u-1'));
  revokedTokens.add('u-1');const callsBefore=JSON.stringify(counts().calls);
  assert.equal((await raw(endpoints.inbox,'u-1')).status,401);assert.equal(JSON.stringify(counts().calls),callsBefore);revokedTokens.clear();
  for(const flag of ['LOCALEATS_PREVIEW_READ_ONLY','VERCEL_ENV']){
   process.env[flag]=flag==='VERCEL_ENV'?'preview':'true';
   try{assert.equal((await raw(endpoints.inbox,'u-2')).status,503);assert.equal((await raw(endpoints.quote,'u-2',quoteInput(0,'u-2'),'POST')).status,503)}finally{delete process.env[flag]}
  }
  assert.equal(counts().mutations,0);emit('PG6_FINAL',{quote_minor:2500,can_submit:false,revocation_before_claim:true,strict_and_legacy_hard_off:true,unmodified_admission:true,hosted_requests:0,provider_sends:0,public_orders:false});
 });
}finally{supabaseAdmin.from=original.from;supabaseAdmin.rpc=original.rpc;authAdmin.verifyIdToken=original.verify;await deleteApp(fixtureApp)}
