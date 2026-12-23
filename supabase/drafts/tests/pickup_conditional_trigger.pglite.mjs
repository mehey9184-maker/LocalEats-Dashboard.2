import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
try{
 await db.exec(`
 create role service_role; create role anon; create role authenticated;
 create table public.pickup_order_events(id uuid primary key default gen_random_uuid(),recipient_uid text,kind text);
 create table public.pickup_push_outbox(id uuid primary key default gen_random_uuid(),event_id uuid references pickup_order_events(id),state text,next_attempt_at timestamptz,lease_until timestamptz);
 create schema vault; create table vault.decrypted_secrets(name text,decrypted_secret text);
 create schema net; create table net.fixture_calls(id bigint generated always as identity, url text, body jsonb, headers jsonb, timeout_ms integer);
 create function net.http_post(url text,body jsonb default '{}'::jsonb,params jsonb default '{}'::jsonb,headers jsonb default '{}'::jsonb,timeout_milliseconds integer default 2000) returns bigint language sql
 as $$insert into net.fixture_calls(url,body,headers,timeout_ms) values ($1,$2,$4,$5) returning id$$;
 `);
 await db.exec(readFileSync(new URL('../pickup_due_push_recipients.sql',import.meta.url),'utf8'));
 await db.exec(readFileSync(new URL('../pickup_conditional_recovery_tick.sql',import.meta.url),'utf8'));
 const tick=async()=>(await db.query('select public.pickup_conditional_recovery_tick() as status')).rows[0].status;
 const requests=async()=>(await db.query('select count(*)::int as n from net.fixture_calls')).rows[0].n;
 for(let i=0;i<20;i++)assert.equal(await tick(),'idle');
 assert.equal(await requests(),0);
 await db.exec("insert into public.pickup_order_events(recipient_uid,kind) values('fictional-customer','ready');insert into public.pickup_push_outbox(event_id,state,next_attempt_at) select id,'pending',now()-interval '1 second' from public.pickup_order_events");
 await assert.rejects(tick,/PICKUP_RECOVERY_CONFIGURATION_UNAVAILABLE/);assert.equal(await requests(),0);
 await db.exec("insert into vault.decrypted_secrets values('localeats_pickup_recovery_url','http://fixture.invalid/api/v1/internal/pickup-recovery'),('localeats_pickup_recovery_secret',repeat('fa',32))");
 await assert.rejects(tick,/PICKUP_RECOVERY_CONFIGURATION_UNAVAILABLE/);assert.equal(await requests(),0);
 await db.exec("update vault.decrypted_secrets set decrypted_secret='https://fixture.invalid/api/v1/internal/pickup-recovery' where name='localeats_pickup_recovery_url'");
 for(const role of ['anon','authenticated','service_role']){
  await db.exec('set role '+role);await assert.rejects(tick,/permission denied/);await db.exec('reset role');
 }
 assert.equal(await tick(),'queued');assert.equal(await requests(),1);
 const call=(await db.query('select url,body,headers,timeout_ms from net.fixture_calls')).rows[0];
 assert.equal(call.url,'https://fixture.invalid/api/v1/internal/pickup-recovery');
 assert.deepEqual(call.body,{});assert.deepEqual(call.headers,{'Content-Type':'application/json','Authorization':'Bearer '+'fa'.repeat(32)});
 assert.equal(call.timeout_ms,10000);
 await db.exec("update public.pickup_push_outbox set state='sent'");
 assert.equal(await tick(),'idle');assert.equal(await requests(),1);
 console.log('PASS: 20 idle ticks zero HTTP, missing/invalid config fails closed, browser/service roles denied, due work queues exactly one synthetic request; no live networking.');
}finally{await db.close();}
