import {PGlite} from '@electric-sql/pglite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {makePickupRecoveryTriggerRouter} from '../../../localeats-api/dist/routes/pickupRecoveryTrigger.js';
import {drainScheduledPickupPush} from '../../../localeats-api/dist/orders/pickupPush.js';
import {createApiAdmission} from '../../../localeats-api/dist/middleware/apiAdmission.js';
import {previewReadOnlyGate} from '../../../localeats-api/dist/middleware/previewReadOnlyGate.js';
const require=createRequire(new URL('../../../localeats-api/package.json',import.meta.url));
const express=require('express');
const secret='bc'.repeat(32),path='/api/v1/internal/pickup-recovery';
const dir=mkdtempSync(join(tmpdir(),'pickup-recovery-e2e-'));
let db=new PGlite(dir),server;
let providerCalls=0,accepted=0,requests=0;
try{
 await db.exec(`
 create role service_role; create role anon; create role authenticated;
 create table public.shops(id text primary key,owner_id text);
 create table public.orders(id uuid primary key,shop_id text,user_id text,status text);
 create table public.pickup_order_events(id uuid primary key default gen_random_uuid(),order_id uuid,recipient_uid text,kind text);
 create table public.pickup_push_subscriptions(id uuid primary key default gen_random_uuid(),user_id text,fcm_token text,revoked_at timestamptz);
 create table public.pickup_push_outbox(id uuid primary key default gen_random_uuid(),event_id uuid,subscription_id uuid,state text default 'pending',attempts integer default 0,next_attempt_at timestamptz default now(),lease_until timestamptz,sent_at timestamptz);
 grant select,insert,update on all tables in schema public to service_role;
 create schema vault; create table vault.decrypted_secrets(name text,decrypted_secret text);
 create schema net;create table net.fixture_calls(id bigint generated always as identity,url text,body jsonb,headers jsonb,timeout_ms integer);
 create function net.http_post(url text,body jsonb default '{}'::jsonb,params jsonb default '{}'::jsonb,headers jsonb default '{}'::jsonb,timeout_milliseconds integer default 2000) returns bigint language sql
 as $$insert into net.fixture_calls(url,body,headers,timeout_ms) values ($1,$2,$4,$5) returning id$$;
 insert into shops values('fixture-shop','owner');
 insert into orders values('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','fixture-shop','fixture-customer','ready_for_pickup');
 insert into pickup_order_events(order_id,recipient_uid,kind) select id,user_id,'ready' from orders;
 insert into pickup_push_subscriptions(user_id,fcm_token) values('fixture-customer','fixture-device');
 insert into pickup_push_outbox(event_id,subscription_id) select e.id,s.id from pickup_order_events e join pickup_push_subscriptions s on s.user_id=e.recipient_uid;
 `);
 for(const filename of ['./pickup_push_functions_20261222.sql','../pickup_due_push_recipients.sql','../pickup_conditional_recovery_tick.sql'])
  await db.exec(readFileSync(new URL(filename,import.meta.url),'utf8'));
 await db.query("insert into vault.decrypted_secrets values('localeats_pickup_recovery_url',$1),('localeats_pickup_recovery_secret',$2)",["https://fixture.invalid"+path,secret]);
 // Reopen persisted state, simulating loss before the immediate provider call.
 await db.close();db=new PGlite(dir);
 const rpc={rpc:async(name,args)=>{
  const mapping={
   pickup_due_push_recipients:["select public.pickup_due_push_recipients() as result",[]],
   pickup_claim_push:["select public.pickup_claim_push($1) as result",[args.p_uid]],
   pickup_push_sendable:["select public.pickup_push_sendable($1,$2,$3,$4,$5) as result",[args.p_uid,args.p_job,args.p_attempt,args.p_lease,args.p_token]],
   pickup_finish_push:["select public.pickup_finish_push($1,$2,$3,$4,$5,$6) as result",[args.p_uid,args.p_job,args.p_attempt,args.p_lease,args.p_sent,args.p_permanent]]
  };
  if(!Object.hasOwn(mapping,name))throw Error("Unexpected RPC");
  const [sql,params]=mapping[name];return {data:(await db.query(sql,params)).rows[0].result,error:null};
 }};
 const app=express();app.use(createApiAdmission());app.use(previewReadOnlyGate);app.use(express.json());app.use(path,makePickupRecoveryTriggerRouter({enabled:()=>true,secret:()=>secret,run:()=>drainScheduledPickupPush(rpc,async()=>{providerCalls++;if(providerCalls===1)throw Error("Synthetic transient outage");accepted++;})}));
 server=app.listen(0,'127.0.0.1');await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port+path;
 const tick=async()=>{
  const result=(await db.query("select public.pickup_conditional_recovery_tick() as status")).rows[0].status;
  const queued=(await db.query('select id,url,body,headers from net.fixture_calls order by id')).rows;
  if(result==='idle'){assert.equal(queued.length,0);return result;}
  assert.equal(result,'queued');assert.equal(queued.length,1);assert.equal(queued[0].url,'https://fixture.invalid'+path);
  // Substitute only the synthetic destination, never emit a live HTTP request.
  await db.exec('set role service_role');let response;
  try{requests++;response=await fetch(url,{method:'POST',headers:queued[0].headers,body:JSON.stringify(queued[0].body)});}
  finally{await db.exec('reset role');}
  assert.equal(response.status,200);await response.json();await db.exec('delete from net.fixture_calls');
  return result;
 };
 const state=async()=>(await db.query('select state,attempts from pickup_push_outbox')).rows[0];
 assert.deepEqual(await state(),{state:'pending',attempts:0});
 await tick();assert.deepEqual(await state(),{state:'pending',attempts:1});
 assert.equal(await tick(),'idle'); // retry backoff has not expired
 await db.exec("update pickup_push_outbox set next_attempt_at=now()-interval '1 second'");
 await tick();assert.deepEqual(await state(),{state:'sent',attempts:2});
 for(let i=0;i<20;i++)assert.equal(await tick(),'idle');
 assert.equal(requests,2);assert.equal(providerCalls,2);assert.equal(accepted,1);
 const terminal=(await db.query("select status from orders")).rows[0].status;
 assert.equal(terminal,'ready_for_pickup');
 console.log('PASS: persisted Ready -> conditional DB tick -> private loopback HTTP -> existing fenced RPC -> simulated provider failure/backoff -> second tick accepted -> 20 idle ticks zero HTTP. No order mutation or real provider/network.');
}finally{
 if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
 await db.close();rmSync(dir,{recursive:true,force:true});
}
