import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const id='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222',id3='33333333-3333-4333-8333-333333333333';
const begin=async (request=id,actor='fixture-owner',target='fixture-account',action='block_account',reason='security')=>(await db.query('select public.begin_owner_admin_action($1,$2,$3,$4,$5) as claimed',[request,actor,target,action,reason])).rows[0].claimed;
const finish=async (request=id,actor='fixture-owner',outcome='succeeded')=>(await db.query('select public.finish_owner_admin_action($1,$2,$3) as recorded',[request,actor,outcome])).rows[0].recorded;
try{
 await db.exec(`create role service_role bypassrls;create role anon;create role authenticated;
 create table public.admin_users(firebase_uid text primary key,role text not null,is_active boolean not null);
 insert into public.admin_users values ('fixture-owner','super_admin',true),('fixture-other','super_admin',true),('fixture-inactive','super_admin',false);
 grant select on public.admin_users to service_role;`);
 await db.exec(readFileSync(new URL('../owner_admin_action_ledger.sql',import.meta.url),'utf8'));
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);
  await assert.rejects(begin(),/permission denied/);
  await assert.rejects(db.query('select * from public.owner_admin_action_requests'),/permission denied/);
  await assert.rejects(finish(),/permission denied/);
  await db.exec('reset role');
 }
 await db.exec('set role service_role');
 await assert.rejects(begin(id,'ordinary'),/ADMIN_NOT_AUTHORIZED/);
 await assert.rejects(begin(id,'fixture-inactive'),/ADMIN_NOT_AUTHORIZED/);
 await assert.rejects(begin(id,'fixture-owner','fixture-owner'),/ADMIN_TARGET_PROTECTED/);
 await assert.rejects(begin(id,'fixture-owner','fixture-other'),/ADMIN_TARGET_PROTECTED/);
 await assert.rejects(begin(id,'fixture-owner','fixture-account','block_account','private email me@example.invalid'),/invalid|constraint/i);
 assert.equal(await begin(),true);
 assert.equal(await begin(),false,'repeat request must not re-run provider action');
 assert.equal(await begin(id,'fixture-owner','different-account'),false,'same id never claims another target');
 assert.equal(await begin(id2,'fixture-owner','fixture-account','unblock_account','access_restored'),false,'a distinct request must not race a pending target');
 assert.equal(await finish(id,'fixture-other'),false,'different actor cannot complete');
 assert.equal(await finish(),true);
 assert.equal(await finish(id,'fixture-owner','failed'),false,'outcome immutable');
 assert.equal(await begin(id2,'fixture-owner','fixture-account','send_password_reset','account_support'),true);
 assert.equal(await finish(id2,'fixture-owner','uncertain'),true);
 assert.equal(await begin(id3,'fixture-owner','fixture-account','unblock_account','access_restored'),false,'uncertain target requires reconciliation, not another mutation');
 assert.equal(await begin(id3,'fixture-owner','another-fictional-account','unblock_account','access_restored'),true);
 const results=(await db.query('select r.request_id,o.outcome from public.owner_admin_action_requests r left join public.owner_admin_action_results o using(request_id) order by r.request_id')).rows;
 assert.deepEqual(results,[{request_id:id,outcome:'succeeded'},{request_id:id2,outcome:'uncertain'},{request_id:id3,outcome:null}]);
 await assert.rejects(db.exec("update public.owner_admin_action_results set outcome='failed'"),/permission denied/);
 await assert.rejects(db.exec('delete from public.owner_admin_action_requests'),/permission denied/);
 await assert.rejects(db.exec('truncate public.owner_admin_action_results'),/permission denied/);
 console.log('PASS: browser roles denied, inactive/non-admin actor denied, admin targets protected, duplicate claim blocked, one immutable completion, uncertain/pending preserved, no sensitive payload and no service-role update/delete/truncate.');
}finally{await db.close()}
