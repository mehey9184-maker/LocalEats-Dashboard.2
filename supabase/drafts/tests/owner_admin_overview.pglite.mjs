import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const call=async(days=7,uid='owner')=>(await db.query('select public.owner_admin_overview($1,$2) as o',[uid,days])).rows[0].o;
try{
 await db.exec(`
 create role service_role bypassrls;create role anon;create role authenticated;
 create table public.admin_users(firebase_uid text primary key,role text,is_active boolean);
 insert into public.admin_users values('owner','super_admin',true),('inactive','super_admin',false);
 create table public.profiles(user_id text primary key,updated_at timestamptz,email text);
 insert into public.profiles values('p1',now(),'NEVER'),('p2',now(),'NEVER');
 create table public.shops(id text primary key,approval_status text,is_active boolean,archived_at timestamptz);
 insert into public.shops values('s1','approved',true,null),('s2','approved',false,null),('s3','pending',false,null),('archived','approved',true,now());
 create table public.orders(id uuid primary key default gen_random_uuid(),created_at timestamptz,status text,delivery_type text,payment_status text,create_intent_hash text,revision bigint,customer_name text);
 insert into public.orders(created_at,status,delivery_type,payment_status,create_intent_hash,revision,customer_name) values
 (now()-interval '1 hour','preparing','collection','unpaid',repeat('a',64),1,'PRIVATE'),
 (now()-interval '2 days','ready_for_pickup','collection','unpaid',repeat('b',64),2,'PRIVATE'),
 (now()-interval '4 days','collected','collection','paid',repeat('c',64),3,'PRIVATE'),
 (now()-interval '4 days','cancelled','collection','unpaid',repeat('d',64),0,'PRIVATE'),
 (now()-interval '10 days','collected','collection','paid',repeat('e',64),3,'PRIVATE'),
 (now()-interval '1 day','collected','delivery','paid',repeat('f',64),3,'PRIVATE'),
 (now()-interval '1 day','collected','collection','paid',null,null,'PRIVATE'),
 (now()+interval '1 hour','ready_for_pickup','collection','unpaid',repeat('b',64),2,'PRIVATE');
 grant select on public.admin_users,public.profiles,public.shops,public.orders to service_role;
 `);
 await db.exec(readFileSync(new URL('../owner_admin_overview.sql',import.meta.url),'utf8'));
 for(const role of ['anon','authenticated']){await db.exec('set role '+role);await assert.rejects(call(),/permission denied/);await db.exec('reset role')}
 await db.exec('set role service_role');
 await assert.rejects(call(7,'inactive'),/ADMIN_NOT_AUTHORIZED/);await assert.rejects(call(365),/INVALID_OVERVIEW_PERIOD/);
 const o=await call();assert.equal(o.profile_records,2);assert.equal(o.registered_auth_accounts,null);assert.equal(o.signup_series,null);
 assert.equal(o.shops.total,3);assert.equal(o.shops.approved_active,1);assert.equal(o.shops.pending_review,1);
 assert.equal(o.orders.total,4);assert.equal(o.orders.collected_paid,1);assert.equal(o.orders.preparing,1);assert.equal(o.orders.ready,1);assert.equal(o.orders.cancelled,1);
 assert.equal(o.order_series.length,7);assert.equal(o.order_series.reduce((n,x)=>n+x.orders,0),4);
 assert.equal((await call(30)).orders.total,5);assert.equal((await call(30)).order_series.length,30);
 assert.doesNotMatch(JSON.stringify(o),/PRIVATE|NEVER|customer_name|user_id/);
 console.log('PASS: 7/30 day scoped managed pickups, local calendar, excludes legacy/delivery/future rows, nonarchived shop status, profile count distinct from Firebase registrations, no PII, invalid and unauthorized blocked.');
}finally{await db.close()}
