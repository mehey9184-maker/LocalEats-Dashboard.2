// PG4: exact original Customer effect and bounded test-only candidate, real Chromium.
import {chromium} from 'playwright';
import {build} from 'esbuild';
import ts from 'typescript';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const ast=ts.createSourceFile('App.tsx',readFileSync('src/App.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
let original;
function visit(n){if(ts.isCallExpression(n)&&n.expression.getText(ast)==='useEffect'&&n.arguments[0]?.getText(ast).includes('let readyInboxErrorShown')){assert.equal(original,undefined);original=n.arguments[0].getText(ast);}ts.forEachChild(n,visit)}
visit(ast);assert.ok(original);
let candidate=original;
function change(from,to){assert.equal(candidate.split(from).length,2,'exact seam: '+from);candidate=candidate.replace(from,to);}
change('      setPickupHistory(previous => ({','      const ticket=capturePickupSession();\n      const current=()=>active && ticket.current();\n      const shared=startProtectedFeed(controller.signal,ticket);\n      let historyOK=false,inboxOK=false,completeRows:PickupOrder[]|null=null;\n      setPickupHistory(previous => ({');
change('      try {\n        const { orders: rows } = await readPickupWithDeadline(signal => customerPickupApi.orders(false,signal),{signal:controller.signal});','      const historyTask=(async()=>{\n      try {\n        const { orders: rows } = await readPickupWithDeadline(signal => shared.history(signal),{signal:controller.signal});');
change('verifiedRows=ownedOrders.length===rows.length?ownedOrders:null;','completeRows=ownedOrders.length===rows.length?ownedOrders:null;historyOK=completeRows!==null;');
change('      if (!active || inboxInFlight) return;\n      inboxInFlight = true;\n      try {','      })();\n      inboxInFlight = true;\n      const inboxTask=(async()=>{\n      try {');
change('customerPickupApi.notifications(signal)','shared.inbox(signal)');
change('        readyInboxErrorShown = false;','        inboxOK=true;readyInboxErrorShown = false;');
change('        if(feedRequest===controller)feedRequest=null;\n        if(active && wakePending){wakePending=false;void refresh();}\n      }','      }\n      })();\n      await Promise.all([historyTask,inboxTask]);\n      verifiedRows=current()&&historyOK&&inboxOK?completeRows:null;\n      controller.abort();\n      globalThis.finished=(globalThis.finished??0)+1;\n      if(feedRequest===controller)feedRequest=null;\n      if(active && wakePending){wakePending=false;void refresh();}');
candidate=candidate.replaceAll('if (active)','if (current())').replace('if (active && !readyInboxErrorShown)','if (current() && !readyInboxErrorShown)');
const entry=readFileSync('tests/pg4-client-fixture.tsx','utf8').replace('__ORIGINAL__',()=>original).replace('__CANDIDATE__',()=>candidate);
const bundle=(await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',format:'iife',define:{'import.meta.env':JSON.stringify({VITE_PICKUP_ORDERING_ENABLED:'false',VITE_LOCALEATS_API_URL:'',PROD:false})},plugins:[{name:'auth-fixture',setup(b){b.onLoad({filter:/[\\/]lib[\\/]firebase\.ts$/},()=>({loader:'js',contents:'export const auth={get currentUser(){const uid=globalThis.user===undefined?"fixture-a":globalThis.user;return uid?{uid,getIdToken:async()=>uid}:null},beforeAuthStateChanged(fn){globalThis.before=fn;return ()=>{}},onAuthStateChanged(fn){globalThis.observer=fn;return ()=>{}}};'}));}}]})).outputFiles[0].text;
let calls=[],streams=[],hold='history',revoked=false,frame429=null,firstOnly=false;
const history={success:true,orders:[{id:'own',user_id:'fixture-a',status:'ready_for_pickup',delivery_type:'collection'},{id:'foreign',user_id:'fixture-b',status:'ready_for_pickup',delivery_type:'collection'}]};
const inbox={success:true,notifications:[{id:'ready',order_id:'own',occurred_at:'2026-12-18T00:00:00Z'}]};
const json=(res,status,body)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body));};
function frame(res,k,status=200){res.write(JSON.stringify({kind:k,ids:[],status,body:status===200?(k==='history'?history:inbox):{success:false,code:'RATE_LIMITED',error:'Too many requests'},retry:status===429?'60':null})+'\n')}
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><div id="root"></div><script src="/bundle.js"></script>');return;}
 if(path==='/bundle.js'){res.setHeader('Content-Type','application/javascript');res.end(bundle);return;}
 calls.push({path,auth:req.headers.authorization});
 if(path==='/api/v1/catalog/shops'){json(res,200,{success:true,shops:['one','two','three'].map(id=>({id}))});return;}
 if(path==='/api/v1/catalog/pg3-menu-stream'){assert.equal(req.headers.authorization,undefined);assert.equal(new URL(req.url,'http://localhost').searchParams.get('ids'),'one,two,three');res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store'});res.flushHeaders();res.write(JSON.stringify({kind:'priority',ids:['one'],status:200,body:{success:true,menu_items:[{shop_id:'one',price:25}]},retry:null})+'\n');streams.push({release:()=>res.end(JSON.stringify({kind:'menu',ids:['two','three'],status:503,body:{success:false,error:'unavailable'},retry:null})+'\n'),res});return;}
 if(req.headers.authorization!=='Bearer fb-fixture-a'||revoked){json(res,401,{error:'REVOKED'});return;}
 if(path==='/api/v1/pg3-protected-stream'){
  res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store'});res.flushHeaders();
  const other=hold==='history'?'inbox':'history';frame(res,other,frame429===other?429:200);
  streams.push({res,release:()=>{if(!firstOnly)frame(res,hold,frame429===hold?429:200);res.end();}});return;
 }
 if(path==='/api/v1/orders'||path==='/api/v1/notifications'){
  const k=path.endsWith('orders')?'history':'inbox';
  if(k===hold){streams.push({res,release:()=>json(res,200,k==='history'?history:inbox)});return;}
  json(res,200,k==='history'?history:inbox);return;
 }
 json(res,404,{error:'unexpected route'});
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const report=(id,extra={})=>console.log('PG4_BROWSER '+JSON.stringify({id,...extra}));
async function until(fn){for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,20));}throw Error('fixture condition timeout')}
async function page(mode,initialRevoked=false){
 calls=[];streams=[];frame429=null;revoked=initialRevoked;firstOnly=false;
 const p=await browser.newPage({serviceWorkers:'block'});
 await p.route('**/*',route=>route.request().url().startsWith(url+'/')?route.continue():route.abort());
 await p.goto(url);await p.evaluate(m=>globalThis.mount(m),mode);return p;
}
const state=async p=>JSON.parse(await p.locator('#state').textContent());
const waitState=(p,expr)=>p.waitForFunction(expr,undefined,{timeout:2000});
try{
 hold='history';let p=await page('original');await until(()=>streams.length===1);
 assert.equal(calls.filter(c=>c.path.endsWith('notifications')).length,0);
 assert.deepEqual((await state(p)).notifications,[]);
 streams[0].release();await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).notifications.length===1);
 assert.deepEqual((await state(p)).orders.map(x=>x.id),['own']);
 report('original-sequential-blocks-inbox',{exact_app_effect:true,foreign_order_filtered:true});await p.close();
 hold='history';p=await page('original');await until(()=>streams.length===1);await p.evaluate(()=>{globalThis.switchUser('fixture-b');globalThis.switchUser('fixture-a')});streams[0].release();await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).orders.length===1);report('original-same-uid-stale-read-counterexample',{synthetic_batched_identity_transition:true});await p.close();
 for(const held of ['history','inbox']){
  hold=held;p=await page('stream');await until(()=>streams.length===1);
  if(held==='history')await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).notifications.length===1);
  else await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).orders.length===1);
  const s=await state(p);assert.equal(held==='history'?s.orders.length:s.notifications.length,0);
  streams[0].release();await waitState(p,()=>{const s=JSON.parse(document.querySelector('#state').textContent);return s.orders.length===1&&s.notifications.length===1;});
  assert.equal(calls.filter(c=>c.path==='/api/v1/pg3-protected-stream').length,1);
  report('independent-'+held,{real_chromium:true,stream_only_fixture:true});await p.close();
 }
 hold='inbox';p=await page('stream');await until(()=>streams.length===1);
 await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).orders.length===1);
 await p.evaluate(()=>{globalThis.switchUser('fixture-b');globalThis.switchUser('fixture-a')});
 streams[0].release();await p.waitForFunction(()=>globalThis.finished===1);assert.equal((await state(p)).notifications.length,0);
 report('same-uid-generation-invalidates-late-frame');await p.close();
 hold='inbox';p=await page('stream');await until(()=>streams.length===1);await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).orders.length===1);const signedOut=streams[0];await p.evaluate(()=>globalThis.changeUid(null));await waitState(p,()=>{const s=JSON.parse(document.querySelector('#state').textContent);return s.pickupHistory===null&&s.orders.length===0&&s.notifications.length===0});await until(()=>signedOut.res.destroyed);report('signout-clears-state-cancels-read');await p.close();
 p=await page('stream',true);await waitState(p,()=>{const s=JSON.parse(document.querySelector('#state').textContent);return s.pickupHistory?.error&&s.error!==null});assert.deepEqual((await state(p)).orders,[]);assert.deepEqual((await state(p)).notifications,[]);assert.equal(streams.length,0);report('initial-401-fails-closed');await p.close();
 hold='history';p=await page('stream');await until(()=>streams.length===1);
 await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).notifications.length===1);
 firstOnly=true;streams[0].release();await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).pickupHistory.error===true);
 assert.equal((await state(p)).notifications.length,1);report('truncated-stream-retains-independent-truth');await p.close();
 hold='inbox';p=await page('stream');await until(()=>streams.length===1);
 await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).orders.length===1);
 const held=streams[0];await p.evaluate(()=>globalThis.unmount());await until(()=>held.res.destroyed);report('unmount-cancels-stream');await p.close();
 hold='inbox';p=await page('stream');await until(()=>streams.length===1);await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).orders.length===1);const timeoutStream=streams[0];await p.waitForFunction(()=>JSON.parse(document.querySelector('#state').textContent).error!==null,undefined,{timeout:5000});await until(()=>timeoutStream.res.destroyed);assert.equal((await state(p)).orders.length,1);report('individual-deadline-releases-stream-retains-history');await p.close();
 hold='history';p=await page('original');await until(()=>streams.length===1);revoked=true;streams[0].release();await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).error!==null);assert.equal((await state(p)).notifications.length,0);report('baseline-revocation-before-second-read-denied');await p.close();
 hold='inbox';p=await page('stream');await until(()=>streams.length===1);await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).orders.length===1);revoked=true;streams[0].release();await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).notifications.length===1);report('single-start-auth-not-equivalent',{expected_security_counterexample:true,do_not_ship:true});await p.close();
 hold='inbox';p=await page('stream');await until(()=>streams.length===1);frame429='inbox';streams[0].release();await waitState(p,()=>JSON.parse(document.querySelector('#state').textContent).error!==null);
 await p.evaluate(()=>globalThis.wake());await until(()=>calls.some(c=>c.path==='/api/v1/orders'));assert.equal(calls.filter(c=>c.path==='/api/v1/pg3-protected-stream').length,1);assert.equal(calls.filter(c=>c.path==='/api/v1/notifications').length,0);report('scoped-429-wake-no-replay');await p.close();
 p=await browser.newPage({serviceWorkers:'block'});await p.route('**/*',route=>route.request().url().startsWith(url+'/')?route.continue():route.abort());calls=[];streams=[];await p.goto(url);await p.evaluate(()=>{void globalThis.catalog()});await until(()=>streams.length===1);
 await p.waitForFunction(()=>globalThis.progress?.shops.length===1);assert.equal(await p.evaluate(()=>globalThis.progress.shops[0].menu[0].price),25);
 streams[0].release();await p.waitForFunction(()=>!!globalThis.catalogResult);const cr=await p.evaluate(()=>globalThis.catalogResult);assert.equal(cr.incomplete,true);assert.deepEqual(cr.shops.map(s=>s.id),['one']);report('catalog-first-verified-menu-partial-failure',{actual_nearby_reader:true,actual_card_ui:false});await p.close();
 report('FINAL',{prototype_only:true,production:false,hosted_requests:0,public_orders:false,full_app:false});
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
