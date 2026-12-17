// PG3 experimental loopback transport. NOT a production router. All operations are
// fixed, pre-existing terminal handlers; no arbitrary path, uid, method or body routing.
import assert from 'node:assert/strict';
import {authenticateFirebase} from '../../dist/middleware/authenticateFirebase.js';
export const MENU_STREAM='/api/v1/catalog/pg3-menu-stream';
export const READ_STREAM='/api/v1/pg3-protected-stream';
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const MAX=20;
const FRAME_BYTES=1024*1024;
const terminal=(router,path)=>{
 const match=router.stack.find(l=>l.route?.path===path&&l.route.methods.get);
 assert.ok(match,'missing actual route '+path);
 return match.route.stack.at(-1).handle;
};
async function invoke(handler,request){
 let status=200,body,headers={};
 const response={status(n){status=n;return this},set(k,v){headers[k.toLowerCase()]=v;return this},json(value){body=value;return this}};
 await handler(request,response);
 assert.ok(body&&typeof body==='object','missing route response');
 return {status,body,retry:headers['retry-after']??null};
}
// Capture ONLY the synchronous real actor admission result per category.
// Real original request all-credit and one real Firebase verification remain intact.
// Each protected logical operation pays its original actor-category credit.
function independentActorChecks(req,res,next){
 const admission=res.locals.apiAdmission;
 assert.ok(admission);
 const check=admission.afterVerify;
 admission.afterVerify=uid=>{
  if(typeof uid!=='string'||uid.length===0||uid.length>128)return check(uid);
  const result={};
  for(const [kind,path] of [['history','/api/v1/orders'],['inbox','/api/v1/notifications']]){
   const saved={url:req.originalUrl,status:res.status,json:res.json,set:res.set};
   let status=200,body,retry=null;
   try{
    req.originalUrl=path;
    res.status=n=>{status=n;return res};
    res.json=v=>{body=v;return res};
    res.set=(k,v)=>{if(k.toLowerCase()==='retry-after')retry=v;return res};
    if(!check(uid))result[kind]={status,body,retry};
    else result[kind]=null;
   }finally{
    req.originalUrl=saved.url;res.status=saved.status;res.json=saved.json;res.set=saved.set;
   }
  }
  res.locals.pg3Actor=result;
  return true; // valid uid; each denied logical operation is NOT executed.
 };
 next();
}
function openStream(res){
 res.status(200).set('Content-Type','application/x-ndjson; charset=utf-8').set('Cache-Control','no-store').set('X-Accel-Buffering','no');
 res.flushHeaders();
 let closed=false;
 res.on('close',()=>{closed=true});
 // Serialize frame writes and respect socket backpressure; never buffer an unbounded queue.
 let tail=Promise.resolve();
 function send(kind,ids,result){
  let frame={kind,ids,...result},line=JSON.stringify(frame)+'\n';
  if(Buffer.byteLength(line)>FRAME_BYTES)line=JSON.stringify({kind,ids,status:413,body:{success:false,code:'PG3_FRAME_TOO_LARGE',error:'Read too large.'},retry:null})+'\n';
  tail=tail.then(async()=>{
   if(closed||res.destroyed)return;
   if(!res.write(line))await new Promise(resolve=>{const done=()=>{res.off('drain',done);res.off('close',done);resolve()};res.once('drain',done);res.once('close',done)});
  });
  return tail;
 }
 return {send,async end(){await tail;if(!closed&&!res.destroyed)res.end()}};
}
export function mountPrototype(app,catalog,customer,notifications){
 const single=terminal(catalog,'/shops/:shopId/menu'),batch=terminal(catalog,'/menus');
 const history=terminal(customer,'/'),inbox=terminal(notifications,'/notifications');
 app.get(MENU_STREAM,async(req,res)=>{
  if(req.method!=='GET'){res.status(405).end();return}
  const raw=req.query.ids,ids=typeof raw==='string'?raw.split(','):[];
  if(Object.keys(req.query).some(k=>k!=='ids')||ids.length<1||ids.length>MAX||new Set(ids).size!==ids.length||ids.some(id=>!ID.test(id))){
   res.status(400).json({success:false,code:'INVALID_MENU_BATCH',error:'Invalid shop batch.'});return;
  }
  const stream=openStream(res);
  const jobs=[{kind:'priority',ids:ids.slice(0,1),handler:single,request:{params:{shopId:ids[0]}}}];
  for(let b=1;b<ids.length;b+=6){const group=ids.slice(b,b+6);jobs.push({kind:'menu',ids:group,handler:batch,request:{query:{ids:group.join(',')}}})}
  assert.ok(jobs.length<=5);
  await Promise.all(jobs.map(async j=>{
   try{await stream.send(j.kind,j.ids,await invoke(j.handler,j.request))}
   catch{await stream.send(j.kind,j.ids,{status:503,body:{success:false,error:'Shop menus could not be loaded.'},retry:null})}
  }));
  await stream.end();
 });
 // Strict staging and legacy preview must deny this side-effecting read before auth.
 // No new production route is mounted and no whitelist changes are made.
 app.get(READ_STREAM,(req,res,next)=>{
  if(process.env.VERCEL_ENV==='preview'||process.env.LOCALEATS_PREVIEW_READ_ONLY==='true'){
   res.status(503).set('Cache-Control','no-store').json({success:false,code:'PREVIEW_READ_ONLY'});return;
  }
  if(req.method!=='GET'){res.status(405).end();return}
  if(Object.keys(req.query).length){res.status(400).json({success:false,code:'INVALID_QUERY'});return}
  next();
 },independentActorChecks,authenticateFirebase,async(req,res)=>{
  const stream=openStream(res);
  const jobs=[['history',history],['inbox',inbox]];
  await Promise.all(jobs.map(async ([kind,handler])=>{
   const deny=res.locals.pg3Actor[kind];
   if(deny){await stream.send(kind,[],deny);return}
   try{await stream.send(kind,[],await invoke(handler,{authUser:req.authUser,query:{}}))}
   catch{await stream.send(kind,[],{status:503,body:{success:false,error:'Read unavailable.'},retry:null})}
  }));
  await stream.end();
 });
}
// Test-only incremental parser. A missing/duplicate/unknown frame is failure;
// never treat an interrupted stream as success or retry a mutation.
export async function readFrames(response,expected,{onFrame=()=>{},current=()=>true}={}){
 if(!response.ok){const body=await response.json();return {status:response.status,body,retry:response.headers.get('retry-after'),frames:[]}}
 assert.match(response.headers.get('content-type')??'',/^application\/x-ndjson/);
 assert.equal(response.headers.get('cache-control'),'no-store');
 const seen=new Set(),frames=[],reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let text='';
 const accept=line=>{
  if(!current())throw Error('SESSION_CHANGED');
  const f=JSON.parse(line),key=f.kind+':'+f.ids.join(',');
  assert.ok(expected.has(key)&&!seen.has(key),'unrequested or duplicate frame');
  assert.ok(Number.isInteger(f.status)&&f.body&&typeof f.body.success==='boolean');
  if(f.status===429)assert.ok(+f.retry>0);
  if(f.status===200)assert.equal(f.body.success,true);else assert.equal(f.body.success,false);
  seen.add(key);frames.push(f);onFrame(f);
 };
 try{
  while(true){
   if(!current())throw Error('SESSION_CHANGED');
   const {done,value}=await reader.read();if(done)break;
   text+=decoder.decode(value,{stream:true});
   let index;while((index=text.indexOf('\n'))!==-1){const line=text.slice(0,index);text=text.slice(index+1);assert.ok(Buffer.byteLength(line)<=FRAME_BYTES);accept(line)}
   assert.ok(Buffer.byteLength(text)<=FRAME_BYTES);
  }
  text+=decoder.decode();
  assert.equal(text,'','incomplete frame');assert.equal(seen.size,expected.size,'missing frame');return {status:200,frames};
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
export function expectedMenus(ids){const set=new Set(['priority:'+ids[0]]);for(let b=1;b<ids.length;b+=6)set.add('menu:'+ids.slice(b,b+6).join(','));return set}
export const expectedProtected=()=>new Set(['history:','inbox:']);
