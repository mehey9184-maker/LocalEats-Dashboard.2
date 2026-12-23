import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const d=new PGlite();
const order='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const cover='https://res.cloudinary.com/qar6mljr/image/upload/v123/shop-cover.jpg';
try{
 await d.exec(`
 create role service_role;create role anon;create role authenticated;
 create table public.shops(id text primary key,owner_id text,name text,logo_url text);
 create table public.orders(id uuid primary key,shop_id text,user_id text,status text,customer_name text);
 create table public.pickup_order_events(id uuid primary key default gen_random_uuid(),order_id uuid,recipient_uid text,kind text);
 create table public.pickup_push_subscriptions(id uuid primary key default gen_random_uuid(),user_id text,fcm_token text,revoked_at timestamptz);
 create table public.pickup_push_outbox(id uuid primary key default gen_random_uuid(),event_id uuid,subscription_id uuid,state text default 'pending',attempts integer default 0,next_attempt_at timestamptz default now(),lease_until timestamptz,sent_at timestamptz);
 grant select,update,insert on all tables in schema public to service_role;
 insert into shops values('a','owner-a','My-Kota','${cover}'),('b','owner-b','Other shop',null);
 insert into orders values('${order}','a','customer-a','ready_for_pickup','PRIVATE'),('${other}','b','customer-b','ready_for_pickup','PRIVATE');
 insert into pickup_order_events(order_id,recipient_uid,kind) select id,user_id,'ready' from orders;
 insert into pickup_push_subscriptions(user_id,fcm_token) values('customer-a','fixture-token-a'),('customer-a','fixture-token-b'),('customer-b','fixture-token-c');
 insert into pickup_push_outbox(event_id,subscription_id) select e.id,s.id from pickup_order_events e join pickup_push_subscriptions s on s.user_id=e.recipient_uid;
 `);
 await d.exec(readFileSync(new URL('./pickup_push_functions_20261222.sql',import.meta.url),'utf8'));
 await d.exec(readFileSync(new URL('../pickup_ready_push_batch.sql',import.meta.url),'utf8'));
 if(process.argv.includes('--candidate'))await d.exec(readFileSync(new URL('../pickup_notification_shop_context.sql',import.meta.url),'utf8'));
 const batch=async(uid,oid)=>(await d.query('select public.pickup_claim_ready_push_batch($1,$2::uuid) as jobs',[uid,oid])).rows[0].jobs;
 const single=async uid=>(await d.query('select public.pickup_claim_push($1) as job',[uid])).rows[0].job;
 await d.exec('set role anon');await assert.rejects(batch('owner-a',order),/permission denied/);
 await d.exec('reset role;set role authenticated');await assert.rejects(single('customer-a'),/permission denied|PICKUP_SERVER_AUTHORITY_REQUIRED/);
 await d.exec('reset role;set role service_role');await assert.rejects(batch('owner-b',order),/FORBIDDEN/);
 const jobs=await batch('owner-a',order);assert.equal(jobs.length,2);
 for(const j of jobs){assert.equal(j.shop_name,'My-Kota');assert.equal(j.shop_cover_url,cover);assert.equal(j.order_id,order);assert.doesNotMatch(JSON.stringify(j),/PRIVATE|customer_name/);}
 assert.deepEqual(await batch('owner-a',order),[]);
 const job=await single('customer-b');assert.equal(job.shop_name,'Other shop');assert.equal(job.shop_cover_url,null);assert.equal(job.order_id,other);
 assert.equal(await single('customer-b'),null);
 const check=async token=>(await d.query('select public.pickup_push_sendable($1,$2,$3,$4,$5) as ok',['customer-b',job.id,job.attempts,job.lease_until,token])).rows[0].ok;
 assert.equal(await check(job.token),true);assert.equal(await check('wrong'),false);
 console.log('PASS: exact authorized shop metadata in existing batch/single claims; absent photo, no personal data, permission denial and lease/token fencing preserved.');
}finally{await d.close()}
