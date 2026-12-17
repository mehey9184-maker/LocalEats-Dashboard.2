// Test-only fixture. Original App hook is extracted from pinned source in the driver.
import React,{useEffect,useState,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {customerPickupApi,capturePickupSession} from './src/services/customerPickup';
import {readPickupWithDeadline as deadline} from './src/services/pickupRead';
import {createReadBackoff} from './src/services/readBackoff';
import {shouldPollCustomerHistory,ACTIVE_HISTORY_MS} from './src/services/historyPollingPolicy';
import {createNearbyCatalogReader} from './src/services/nearbyCatalogCache';
import {auth} from './src/lib/firebase';
const readPickupWithDeadline=(request,opts)=>deadline(request,{...opts,timeoutMs:globalThis.limit??3000});
const backoff=createReadBackoff();
function startProtectedFeed(signal,ticket){
 const parts=['history','inbox'];const pending=new Map();
 const promises=Object.fromEntries(parts.map(k=>[k,new Promise((resolve,reject)=>pending.set(k,{resolve,reject}))]));
 Object.values(promises).forEach(p=>p.catch(()=>{}));
 const rejectAll=e=>{for(const p of pending.values())p.reject(e);pending.clear()};
 const fail=(k,status,retry)=>{backoff.observe(k,status,retry);pending.get(k)?.reject(Error('read '+status));pending.delete(k)};
 const deliver=(f)=>{if(!ticket.current())throw Error('stale');if(!pending.has(f.kind)||!Array.isArray(f.ids)||f.ids.length!==0||!Number.isInteger(f.status)||f.body?.success!==(f.status===200))throw Error('invalid or duplicate frame');if(f.status!==200){fail(f.kind,f.status,f.retry??null);return;}pending.get(f.kind).resolve(f.body);pending.delete(f.kind)};
 const abort=()=>rejectAll(Error('aborted'));signal.addEventListener('abort',abort,{once:true});
 void (async()=>{
  if(!ticket.current()||auth.currentUser?.isAnonymous)throw Error('signed out');
  const token=await auth.currentUser.getIdToken();if(!ticket.current()||signal.aborted)throw Error('stale');
  const eligible=parts.filter(k=>backoff.remaining(k)===0);
  for(const k of parts)if(!eligible.includes(k)){pending.get(k).reject(Error('backoff'));pending.delete(k);}
  if(eligible.length===1){
   const k=eligible[0];const r=await fetch(k==='history'?'/api/v1/orders':'/api/v1/notifications',{signal,headers:{Authorization:'Bearer fb-'+token}});
   if(!ticket.current())throw Error('stale');if(!r.ok){fail(k,r.status,r.headers.get('Retry-After'));return;}deliver({kind:k,ids:[],status:200,body:await r.json()});return;
  }
  if(!eligible.length)return;
  const r=await fetch('/api/v1/pg3-protected-stream',{signal,headers:{Authorization:'Bearer fb-'+token}});
  if(!r.ok){for(const k of eligible)fail(k,r.status,r.headers.get('Retry-After'));return;}
  if(!r.body||!r.headers.get('Content-Type')?.startsWith('application/x-ndjson')||r.headers.get('Cache-Control')!=='no-store')throw Error('invalid stream contract');
  const reader=r.body.getReader(),decoder=new TextDecoder();let buffer='';
  try{for(;;){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});if(buffer.length>1048576)throw Error('frame too large');let i;while((i=buffer.indexOf('\n'))>=0){const s=buffer.slice(0,i);buffer=buffer.slice(i+1);if(s)deliver(JSON.parse(s));}}if(buffer.trim()||pending.size)throw Error('truncated stream');}finally{await reader.cancel().catch(()=>{});}
 })().catch(rejectAll).finally(()=>signal.removeEventListener('abort',abort));
 return Object.fromEntries(parts.map(k=>[k,async partSignal=>{if(partSignal.aborted)throw Error('aborted');return promises[k]}]));
}
globalThis.switchUser=uid=>{const u=uid?{uid,getIdToken:async()=>uid}:null;globalThis.before?.(u);globalThis.user=uid;globalThis.observer?.(u);};
globalThis.user='fixture-a';
function Fixture({mode}){
 const [historyUserId,setUid]=useState('fixture-a'),[pickupHistory,setPickupHistory]=useState(null),[orders,setOrders]=useState([]),[notifications,setNotifications]=useState([]),[error,setNotification]=useState(null);
 const refreshPickupHistory=useRef(()=>{}),historyScreenRef=useRef('order-history');
 globalThis.wake=()=>refreshPickupHistory.current();globalThis.changeUid=uid=>{globalThis.switchUser(uid);setUid(uid)};
 const effect=mode==='original'?(__ORIGINAL__):(__CANDIDATE__);
 useEffect(effect,[historyUserId]);
 return React.createElement('pre',{id:'state'},JSON.stringify({pickupHistory,orders,notifications,error}));
}
const root=createRoot(document.getElementById('root'));globalThis.mount=mode=>root.render(React.createElement(Fixture,{mode,key:mode}));globalThis.unmount=()=>root.unmount();
globalThis.catalog=async()=>{
 const ids=['one','two','three'];const slots=new Map();const result=Object.fromEntries(ids.map(id=>[id,new Promise((resolve,reject)=>slots.set(id,{resolve,reject}))]));Object.values(result).forEach(p=>p.catch(()=>{}));
 const reader=createNearbyCatalogReader({shops:async()=>{
  const listing=await (await fetch('/api/v1/catalog/shops')).json();
  void (async()=>{try{const r=await fetch('/api/v1/catalog/pg3-menu-stream?ids='+ids.join(','));const d=new TextDecoder();let buf='';const rd=r.body.getReader();for(;;){const {done,value}=await rd.read();if(done)break;buf+=d.decode(value,{stream:true});let i;while((i=buf.indexOf('\n'))>=0){const f=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);for(const id of f.ids){const slot=slots.get(id);if(!slot)throw Error('unknown menu');if(f.status===200)slot.resolve({menu_items:f.kind==='priority'?f.body.menu_items:f.body.menus.find(m=>m.shop_id===id).menu_items});else slot.reject(Error('menu '+f.status));slots.delete(id);}}}if(buf.trim()||slots.size)throw Error('truncated catalog');}catch(e){for(const s of slots.values())s.reject(e)}})();
  return listing;
 },menu:id=>result[id],priorityMenu:id=>result[id]},(shop,menu)=>({...shop,menu}),Date.now,{menuTimeoutMs:3000});
 const out=await reader({lat:0,lng:0},{onProgress:p=>globalThis.progress=p});globalThis.catalogResult=out;
};
