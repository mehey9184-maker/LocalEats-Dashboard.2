import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create table public.shops(
 id text primary key,name text,description text,location text,category text,owner_id text,logo_url text,rating numeric,phone text,
 opening_time text,closing_time text,is_active boolean,localeats_cash_trust boolean,cash_trust_enabled boolean,allow_external_riders boolean,auto_look_for_rider boolean,
 latitude numeric,longitude numeric,lat numeric,lng numeric,created_at timestamptz,approval_status text,approval_reason text,archived_at timestamptz,story text,
 availability_override_until timestamptz,availability_revision bigint not null default 0);
create table public.menu_items(id text primary key,shop_id text references public.shops(id),name text,price numeric,is_available boolean,description text,category text);
create function public.shop_effective_open(s public.shops, at timestamptz) returns boolean language sql stable as $$ select s.is_active $$;
create function public.shop_availability_revision_guard() returns trigger language plpgsql set search_path=pg_catalog,public as $$ begin
 if new.is_active is distinct from old.is_active or new.opening_time is distinct from old.opening_time or new.closing_time is distinct from old.closing_time or new.availability_override_until is distinct from old.availability_override_until then new.availability_revision:=old.availability_revision+1;else new.availability_revision:=old.availability_revision;end if;return new;end$$;
create trigger shops_availability_revision before update on public.shops for each row execute function public.shop_availability_revision_guard();
create view public.shops_with_availability with(security_invoker=true) as select s.*,public.shop_effective_open(s.*,statement_timestamp()) as effective_is_active from public.shops s;
alter table shops enable row level security;alter table menu_items enable row level security;
create policy shops_select_public on shops for select using(true);
create policy menu_items_select_public on menu_items for select using(true);
grant select on shops,menu_items to anon,authenticated;
grant select,insert,update,delete on shops,menu_items to service_role;
revoke all on shops_with_availability from public,anon,authenticated; grant select on shops_with_availability to service_role;
insert into shops(id,name,is_active,approval_status,owner_id) values('a','Demo A',true,'approved','owner-a'),('b','Demo B',false,'approved','owner-b');
insert into menu_items values('a1','a','Kota',25,true,'Original','Main'),('b1','b','Kota',30,true,'Original','Main');
`);
const oldFields=(await db.query("select column_name,data_type from information_schema.columns where table_name='shops_with_availability' order by ordinal_position")).rows;
await db.exec(fs.readFileSync(process.argv[2],'utf8'));
await db.exec(fs.readFileSync(process.argv[3],'utf8'));
const newFields=(await db.query("select column_name,data_type from information_schema.columns where table_name='shops_with_availability' order by ordinal_position")).rows;
assert.deepEqual(newFields.slice(0,-1),oldFields); assert.equal(newFields.at(-1).column_name,'menu_revision');
assert.equal((await db.query("select has_table_privilege('anon','shops_with_availability','SELECT') as a, has_table_privilege('authenticated','shops_with_availability','SELECT') as b")).rows[0].a,false);
assert.equal((await db.query("select has_table_privilege('anon','shops_with_availability','SELECT') as a, has_table_privilege('authenticated','shops_with_availability','SELECT') as b")).rows[0].b,false);
assert.equal((await db.query("select has_function_privilege('anon','public.bump_shop_menu_revision()','EXECUTE') as a,has_function_privilege('authenticated','public.bump_shop_menu_revision()','EXECUTE') as b")).rows[0].a,false);
assert.equal((await db.query("select has_function_privilege('anon','public.bump_shop_menu_revision()','EXECUTE') as a,has_function_privilege('authenticated','public.bump_shop_menu_revision()','EXECUTE') as b")).rows[0].b,false);
const versions=async()=> (await db.query("select menu_revision,availability_revision from shops_with_availability order by id")).rows.map(x=>[Number(x.menu_revision),Number(x.availability_revision)]);
assert.deepEqual(await versions(),[[0,0],[0,0]]);
await db.exec("set role service_role; update menu_items set price=26 where id='a1'; reset role;"); assert.deepEqual(await versions(),[[1,0],[0,0]]);
await db.exec("set role service_role; update menu_items set price=26 where id='a1'; reset role;"); assert.deepEqual(await versions(),[[1,0],[0,0]]);
await db.exec("set role service_role; insert into menu_items(id,shop_id,name,price) values('a2','a','Chips',5); reset role;"); assert.deepEqual(await versions(),[[2,0],[0,0]]);
await db.exec("set role service_role; update menu_items set shop_id='b' where id='a2'; reset role;"); assert.deepEqual(await versions(),[[3,0],[1,0]]);
await db.exec("set role service_role; delete from menu_items where id='a2'; reset role;"); assert.deepEqual(await versions(),[[3,0],[2,0]]);
await db.exec("begin; set local role service_role; update menu_items set price=99 where id='a1'; rollback;");assert.deepEqual(await versions(),[[3,0],[2,0]]);
await db.exec("update shops set is_active=false where id='a';");assert.deepEqual(await versions(),[[3,1],[2,0]]);
await db.exec("set role anon;"); await assert.rejects(db.exec("update menu_items set price=500 where id='a1'"),/permission denied/);await db.exec("reset role;");
assert.deepEqual(await versions(),[[3,1],[2,0]]);
await db.exec("set role service_role;");
await assert.rejects(db.query("select public.merchant_write_menu_item($1,$2,$3,$4,$5::jsonb,$6::jsonb)",["owner-b","a","a1","update",JSON.stringify({price:27}),JSON.stringify({price:26})]),/MENU_FORBIDDEN/);
await db.query("select public.merchant_write_menu_item($1,$2,$3,$4,$5::jsonb,$6::jsonb)",['owner-a','a','a1','update',JSON.stringify({price:27}),JSON.stringify({price:26})]);
await db.exec("reset role;");assert.deepEqual(await versions(),[[4,1],[2,0]]);
assert.equal(Number((await db.query("select price from menu_items where id='a1'")).rows[0].price),27);
console.log('PASS: additive view columns, service role write path, shop isolation, no-op, create, move, delete, rollback, availability independence, anon/auth view/function restrictions, denied anonymous mutation');
await db.close();
