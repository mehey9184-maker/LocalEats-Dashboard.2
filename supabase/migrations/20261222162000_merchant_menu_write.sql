-- Authoritative, service-role-only merchant menu edits. No data is changed by installing this function.
-- Menu images, stock quantities, dietary flags, customizations and deletion remain outside this contract.
create or replace function public.merchant_write_menu_item(
 p_uid text,p_shop_id text,p_item_id text,p_operation text,p_changes jsonb,p_expected jsonb
) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public
as $$
declare
 item public.menu_items%rowtype;
 k text;
 v jsonb;
 n numeric;
begin
 if p_uid is null or btrim(p_uid)='' or p_shop_id is null or btrim(p_shop_id)='' or p_item_id is null or btrim(p_item_id)='' or length(p_shop_id)>180 or length(p_item_id)>180 or p_operation not in ('create','update') or p_operation is null or p_changes is null or jsonb_typeof(p_changes)<>'object' or p_changes='{}'::jsonb then raise exception 'MENU_INVALID'; end if;
 for k,v in select key,value from jsonb_each(p_changes) loop
  if k in ('name','category','description') then
   if jsonb_typeof(v)<>'string' or length(v #>> '{}')>(case when k='description' then 1000 else 100 end) or (k<>'description' and btrim(v #>> '{}')='') then raise exception 'MENU_INVALID'; end if;
  elsif k='price' then
   if jsonb_typeof(v)<>'number' then raise exception 'MENU_INVALID'; end if;
   n:=(v #>> '{}')::numeric;
   if n<0 or n>99999.99 or round(n,2)<>n then raise exception 'MENU_INVALID'; end if;
  elsif k='is_available' then
   if jsonb_typeof(v)<>'boolean' then raise exception 'MENU_INVALID'; end if;
  else raise exception 'MENU_INVALID';
  end if;
 end loop;
 -- Lock the shop first so ownership/approval cannot change between authorization and mutation.
 perform 1 from public.shops s where s.id=p_shop_id and s.owner_id=p_uid and s.approval_status='approved' and s.archived_at is null for update;
 if not found then raise exception 'MENU_FORBIDDEN'; end if;
 if p_operation='create' then
  if p_expected is not null and p_expected<>'null'::jsonb then raise exception 'MENU_INVALID'; end if;
  if p_item_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' or not (p_changes ?& array['name','price','category','description','is_available']) then raise exception 'MENU_INVALID'; end if;
  insert into public.menu_items(id,shop_id,name,price,category,description,is_available)
  values(p_item_id,p_shop_id,p_changes->>'name',(p_changes->>'price')::numeric,p_changes->>'category',p_changes->>'description',(p_changes->>'is_available')::boolean)
  on conflict(id) do nothing returning * into item;
  if not found then
   select * into item from public.menu_items m where m.id=p_item_id and m.shop_id=p_shop_id;
   if not found or not (to_jsonb(item) @> p_changes) then raise exception 'MENU_CONFLICT'; end if;
  end if;
 else
  if p_expected is null or jsonb_typeof(p_expected)<>'object' or not (select array_agg(key order by key) from jsonb_object_keys(p_expected) key) = (select array_agg(key order by key) from jsonb_object_keys(p_changes) key) then raise exception 'MENU_INVALID'; end if;
  select * into item from public.menu_items m where m.id=p_item_id and m.shop_id=p_shop_id for update;
  if not found then raise exception 'MENU_FORBIDDEN'; end if;
  if not (to_jsonb(item) @> p_expected) then raise exception 'MENU_CONFLICT'; end if;
  update public.menu_items m set name=coalesce(p_changes->>'name',m.name),price=coalesce((p_changes->>'price')::numeric,m.price),
  category=coalesce(p_changes->>'category',m.category),description=coalesce(p_changes->>'description',m.description),
  is_available=coalesce((p_changes->>'is_available')::boolean,m.is_available)
  where m.id=p_item_id and m.shop_id=p_shop_id returning * into item;
  if not found then raise exception 'MENU_FORBIDDEN'; end if;
 end if;
 return to_jsonb(item);
end;
$$;
revoke all on function public.merchant_write_menu_item(text,text,text,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.merchant_write_menu_item(text,text,text,text,jsonb,jsonb) to service_role;
