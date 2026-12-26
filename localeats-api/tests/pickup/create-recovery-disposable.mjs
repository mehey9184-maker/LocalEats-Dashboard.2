import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import os from 'node:os';
if(process.env.PICKUP_TEST_ISOLATED!=='1'||process.env.DATABASE_URL||process.env.SUPABASE_URL||process.env.PGHOST||process.env.PGDATABASE)throw Error('Refused: run only with an isolated disposable fixture and no external database environment.');
const modulePath=process.env.EMBEDDED_PG_MODULE;
if(!modulePath||!path.isAbsolute(modulePath))throw Error('Set EMBEDDED_PG_MODULE to the local embedded-postgres package entry.');
const {default:EmbeddedPostgres}=await import(pathToFileURL(modulePath).href);
import {readFileSync,appendFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../../../',import.meta.url)),dir=path.join(os.tmpdir(),'le-final-recovery-embedded-'+process.pid);
const pg=new EmbeddedPostgres({databaseDir:dir,user:'postgres',password:'fixture-only',port:55000+(process.pid%800),persistent:false,onLog:()=>{},onError:()=>{}});
const hold=setInterval(()=>{},1000);
let c,d;
try{
 await pg.initialise();appendFileSync(dir+'/postgresql.conf',"\nunix_socket_directories = ''\nlisten_addresses = '127.0.0.1'\n");
 await pg.start();c=pg.getPgClient();await c.connect();d=pg.getPgClient();await d.connect();
 for(const p of ['localeats-api/tests/pickup/schema.sql','supabase/drafts/pickup_launch_foundation.sql','supabase/drafts/pickup_zero_fee.sql','supabase/drafts/pickup_create_recovery.sql']){
  await c.query(readFileSync(root+'/'+p,'utf8'));console.log('applied disposable',p);
 }
 await c.query(readFileSync(root+'/supabase/drafts/20261225210000_customer_active_pickup_index.sql','utf8'));
 console.log('applied disposable active pickup index');
 const uid='customer',key='550e8400-e29b-41d4-a716-000000000050',next='550e8400-e29b-41d4-a716-000000000051',hash='e'.repeat(64);
 const record={shop_id:'shop',idempotency_key:key,items:[{menu_item_id:'item',name:'Fixture meal',unit_price:25,quantity:1,line_total:25}],product_name:'Fixture meal',price:25,service_fee:0,total_price:25,payment_method:'cash',customer_name:'Example',phone:'+27712345678',email:'',address:'',city:'',launch_location:{lat:-26,lng:28}};
 await c.query('set role service_role');await d.query('set role service_role');
 const state=async(client,account=uid)=>(await client.query('select public.pickup_create_recovery_read($1) as s',[account])).rows[0].s;
 const reserve=async(client,rev=0,k=key,h=hash)=>(await client.query('select public.pickup_create_recovery_reserve($1,$2,$3,$4) s',[uid,rev,k,h])).rows[0].s;
 const resolve=async(client,rev,k,action,order=null)=>(await client.query('select public.pickup_create_recovery_resolve($1,$2,$3,$4,$5) s',[uid,rev,k,action,order])).rows[0].s;
 const create=async(client,rec=record)=>(await client.query('select public.pickup_create_order($1,$2,$3) s',[uid,hash,rec])).rows[0].s;
 assert.equal((await state(c)).phase,'clear');
 await assert.rejects(()=>create(c),/PICKUP_RECOVERY_REQUIRED/);
 assert.equal((await reserve(c)).phase,'reserved');
 assert.equal((await state(d,'other')).phase,'clear');
 assert.equal((await state(d)).key,key);
 await assert.rejects(()=>reserve(d,0,next),/PICKUP_RECOVERY_CONFLICT/);
 const modern=async(client)=>(await client.query('select public.pickup_create_order_reserved($1,$2,$3) s',[uid,hash,record])).rows[0].s;
 const [x,y]=await Promise.all([create(c),modern(d)]);
 assert.equal(x.order.id,y.order.id); assert.equal(Number(x.replayed)+Number(y.replayed),1);
 const committed=await state(d);assert.equal(committed.phase,'committed');assert.equal(committed.order_id,x.order.id);
 const active=await d.query("select id from public.orders where user_id=$1 and delivery_type='collection' and (status is null or status not in ('collected','cancelled','completed','rejected','declined','delivered')) order by created_at desc,id desc limit 101",[uid]);
 assert.deepEqual(active.rows.map(row=>row.id),[committed.order_id]); console.log('PASS: committed recovery and authoritative active projection agree.');
 await assert.rejects(()=>resolve(d,1,key,'discard'),/PICKUP_RECOVERY_CONFLICT/);
 const cleared=await resolve(d,committed.revision,key,'acknowledge',committed.order_id);assert.equal(cleared.phase,'clear');
 await assert.rejects(()=>reserve(c,0,key),/PICKUP_RECOVERY_CONFLICT/);
 const fresh=await reserve(c,cleared.revision,next);assert.equal(fresh.phase,'reserved');
 // A discard is serialized with delayed creation; a discarded key cannot create.
 assert.equal((await resolve(d,fresh.revision,next,'discard')).phase,'clear');
 await assert.rejects(()=>create(c,{...record,idempotency_key:next}),/PICKUP_RECOVERY_REQUIRED/);
 await c.query('reset role');await c.query('set role authenticated');
 await assert.rejects(()=>state(c),/permission denied/);await assert.rejects(()=>c.query('select * from public.pickup_create_recovery'),/permission denied/);
 await c.query('reset role');
 assert.equal((await c.query("select count(*)::int count from public.orders where idempotency_key=$1",[key])).rows[0].count,1);
 assert.equal((await c.query("select count(*)::int count from public.pickup_order_events where order_id=$1",[x.order.id])).rows[0].count,1);
 console.log('PASS: reservation required, restart owner state, concurrent same-key exactly once, ack/discard CAS, stale command denied, anonymous table/RPC ACL');
}catch(e){console.error(e);process.exitCode=1;}finally{await c?.end();await d?.end();await pg.stop();clearInterval(hold);}
