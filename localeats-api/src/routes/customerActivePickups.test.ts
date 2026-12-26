import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {customerOrderRoutes} from './orders.js';
import {authAdmin} from '../lib/firebaseAdmin.js';
import {supabaseAdmin} from '../lib/supabaseAdmin.js';
import {configureApiCacheSafety} from '../middleware/apiCacheSafety.js';
import {CUSTOMER_ACTIVE_PICKUP_FIELDS,CUSTOMER_ACTIVE_PICKUP_FILTER,CUSTOMER_ACTIVE_PICKUP_LIMIT,customerActivePickupResponse} from '../orders/customerActivePickups.js';
const row=(id:string,status='pending',user_id='customer')=>({id,user_id,shop_id:'shop-a',delivery_type:'collection',status,payment_status:'unpaid',revision:0,total_price:25,created_at:'2026-01-01T00:00:00Z',items:[{name:'Meal',quantity:1,notes:'private'}],phone:'private',customer_name:'private'});
test('active projection requires exact bounds, unique owner and authoritative fields',()=>{
 const one=row('old-active');
 const result=customerActivePickupResponse('customer',[one],1);
 assert.deepEqual(result.orders[0]?.items,[{name:'Meal',quantity:1}]);assert.equal('phone' in result.orders[0]!,false);
 for(const [rows,count] of [[[],null],[[],1],[[one],101],[[one,one],2],[[row('other','pending','other')],1],[[row('closed','collected')],1],[[{...one,status:null}],1]] as [unknown,unknown][])assert.throws(()=>customerActivePickupResponse('customer',rows,count),/could not be verified/);
});
test('authenticated active endpoint retrieves old active pickups with one bounded read, independent of recent archived history',async()=>{
 const originalFrom=supabaseAdmin.from,originalVerify=authAdmin.verifyIdToken;
 const rows=[...Array.from({length:400},(_,i)=>row(`archived-${i}`,'collected')),row('old-active'),row('other-active','pending','other'),{...row('delivery'),delivery_type:'delivery'}];
 let reads=0,mode='normal';
 Object.assign(authAdmin,{verifyIdToken:async(token:string)=>({uid:token})});
 Object.assign(supabaseAdmin,{from:(table:string)=>{
  reads++;assert.equal(table,'orders');let owner='';let limit=0;let filtered=false;let collection=false;const ordering:string[]=[];
  const q={select:(fields:string,opts:{count:string})=>{assert.equal(fields,CUSTOMER_ACTIVE_PICKUP_FIELDS);assert.equal(opts.count,'exact');return q},eq:(key:string,value:string)=>{if(key==='user_id')owner=value;else{assert.equal(key,'delivery_type');assert.equal(value,'collection');collection=true;}return q},or:(filter:string)=>{assert.equal(filter,CUSTOMER_ACTIVE_PICKUP_FILTER);filtered=true;return q},order:(key:string,opts:{ascending:boolean})=>{assert.equal(opts.ascending,false);ordering.push(key);return q},limit:(n:number)=>{limit=n;return q},then:(resolve:(result:unknown)=>unknown)=>{
   assert.equal(collection,true);assert.equal(filtered,true);assert.deepEqual(ordering,['created_at','id']);assert.equal(limit,CUSTOMER_ACTIVE_PICKUP_LIMIT+1);
   const matched=rows.filter(r=>r.user_id===owner&&r.delivery_type==='collection'&&r.status==='pending');
   const data=mode==='scope'?[row('foreign','pending','other')]:mode==='overflow'?Array.from({length:101},(_,i)=>row(`active-${i}`)):matched;
   return Promise.resolve({data,count:mode==='truncated'?25:data.length,error:mode==='error'?{message:'offline'}:null}).then(resolve);
  }};return q;
 }});
 const app=express();configureApiCacheSafety(app);app.use('/api/v1/orders',customerOrderRoutes);
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');const url=`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/orders/active-pickups`;
 const read=(uid='customer')=>fetch(url,{headers:uid?{Authorization:'Bearer fb-'+uid}:{}});
 try{
  assert.equal((await read('')).status,401);assert.equal(reads,0);
  const r=await read();assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');const result=await r.json();assert.equal(result.complete,true);assert.equal(result.active_count,1);assert.deepEqual(result.orders.map((o:{id:string})=>o.id),['old-active']);assert.equal(reads,1);
  const other=await (await read('other')).json();assert.deepEqual(other.orders.map((o:{id:string})=>o.id),['other-active']);
  for(const kind of ['scope','overflow','truncated','error']){mode=kind;const failed=await read();assert.equal(failed.status,503);assert.equal((await failed.json()).code,'ACTIVE_PICKUPS_INCOMPLETE');}
 }finally{Object.assign(supabaseAdmin,{from:originalFrom});Object.assign(authAdmin,{verifyIdToken:originalVerify});server.closeAllConnections();server.close();}
});
