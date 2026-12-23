import {PGlite} from '@electric-sql/pglite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const dir=mkdtempSync(join(tmpdir(),'pickup-sweep-'));
let db=new PGlite(dir);
try{
 await db.exec(`
 create role service_role; create role anon; create role authenticated;
 create table public.shops(id text primary key,owner_id text);
 create table public.orders(id uuid primary key,shop_id text,user_id text,status text);
 create table public.pickup_order_events(id uuid primary key default gen_random_uuid(),order_id uuid,recipient_uid text,kind text);
 create table public.pickup_push_subscriptions(id uuid primary key default gen_random_uuid(),user_id text,fcm_token text,revoked_at timestamptz);
 create table public.pickup_push_outbox(id uuid primary key default gen_random_uuid(),event_id uuid,subscription_id uuid,state text default 'pending',attempts integer default 0,next_attempt_at timestamptz default now(),lease_until timestamptz,sent_at timestamptz);
 grant select,insert,update on all tables in schema public to service_role;
 insert into shops values('fixture-shop','owner');
 insert into orders select gen_random_uuid(),'fixture-shop','customer-'||i,'ready_for_pickup' from generate_series(1,8) i;
 insert into pickup_order_events(order_id,recipient_uid,kind) select id,user_id,'ready' from orders;
 insert into pickup_push_subscriptions(user_id,fcm_token) select user_id,'fixture-token-'||user_id from orders;
 insert into pickup_push_outbox(event_id,subscription_id,next_attempt_at)
 select e.id,s.id,now()-interval '1 minute' from pickup_order_events e join pickup_push_subscriptions s on s.user_id=e.recipient_uid;
 -- Future job isn't due; unexpired lease isn't due.
 update pickup_push_outbox q set next_attempt_at=now()+interval '1 hour' from pickup_order_events e
 where q.event_id=e.id and e.recipient_uid='customer-7';
 update pickup_push_outbox q set state='sending',lease_until=now()+interval '1 hour',attempts=1 from pickup_order_events e
 where q.event_id=e.id and e.recipient_uid='customer-8';
 `);
 await db.exec(readFileSync(new URL('./pickup_push_functions_20261222.sql',import.meta.url),'utf8'));
 await db.exec(readFileSync(new URL('../pickup_due_push_recipients.sql',import.meta.url),'utf8'));
 // Simulate persisted Ready commit and process exit before contacting provider.
 await db.close();db=new PGlite(dir);
 const due=async()=>(await db.query('select public.pickup_due_push_recipients() as recipients')).rows[0].recipients;
 await db.exec('set role anon');await assert.rejects(due,/permission denied/);
 await db.exec('reset role; set role authenticated');await assert.rejects(due,/permission denied/);
 await db.exec('reset role; set role service_role');
 const first=await due();assert.equal(first.length,5);assert.equal(new Set(first).size,5);
 assert.ok(!first.includes('customer-7')&&!first.includes('customer-8'));
 const pending=(await db.query("select count(*)::int as n from pickup_push_outbox where state='pending'")).rows[0].n;
 assert.equal(pending,7); // Selection has no side effects.
 const uid=first[0];
 const claim=async()=>(await db.query('select public.pickup_claim_push($1) as job',[uid])).rows[0].job;
 const job=await claim();assert.ok(job);assert.equal(await claim(),null);
 await db.exec('reset role');await db.query("update pickup_push_outbox set lease_until=now()-interval '1 second' where id=$1",[job.id]);
 await db.exec('set role service_role');
 const retry=await claim();assert.equal(retry.id,job.id);assert.equal(retry.attempts,job.attempts+1);
 const finish=async j=>(await db.query('select public.pickup_finish_push($1,$2,$3,$4,true,false) as ok',[uid,j.id,j.attempts,j.lease_until])).rows[0].ok;
 assert.equal(await finish(job),false);assert.equal(await finish(retry),true);assert.equal(await finish(retry),false);
 assert.ok(!(await due()).includes(uid));assert.equal(await claim(),null);
 console.log('PASS: restart, due-only bounded recipients, no side effects, anon/auth denied, leased retry fenced, one synthetic completion; no provider or scheduler activation.');
}finally{await db.close();rmSync(dir,{recursive:true,force:true});}
