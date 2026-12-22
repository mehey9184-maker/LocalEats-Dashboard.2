-- Public catalog photos only. Browser accounts have no upload policy.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('menu-photos','menu-photos',true,65536,array['image/jpeg']);
create or replace function public.merchant_set_menu_photo(p_uid text,p_shop_id text,p_item_id text,p_expected text,p_url text)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare item public.menu_items%rowtype; object_name text; prefix text;
begin
 if p_uid is null or btrim(p_uid)='' or p_shop_id !~ '^[A-Za-z0-9_-]{1,180}$' or p_item_id !~ '^[A-Za-z0-9_-]{1,180}$' then raise exception 'MENU_INVALID'; end if;
 perform 1 from public.shops s where s.id=p_shop_id and s.owner_id=p_uid and s.approval_status='approved' and s.archived_at is null for update;
 if not found then raise exception 'MENU_FORBIDDEN'; end if;
 select * into item from public.menu_items m where m.id=p_item_id and m.shop_id=p_shop_id for update;
 if not found then raise exception 'MENU_FORBIDDEN'; end if;
 if item.image_url is distinct from p_expected then raise exception 'MENU_CONFLICT'; end if;
 if p_url is not null then
  prefix:='https://phdjumtqkooyppxozqsi.supabase.co/storage/v1/object/public/menu-photos/';
  if left(p_url,length(prefix))<>prefix then raise exception 'MENU_INVALID'; end if;
  object_name:=substr(p_url,length(prefix)+1);
  if object_name !~ ('^'||p_shop_id||'/'||p_item_id||'/[0-9a-f-]{36}\.jpg$') then raise exception 'MENU_INVALID'; end if;
  perform 1 from storage.objects o where o.bucket_id='menu-photos' and o.name=object_name and o.metadata->>'mimetype'='image/jpeg' and (o.metadata->>'size')::numeric between 1 and 65536;
  if not found then raise exception 'MENU_INVALID'; end if;
 end if;
 update public.menu_items m set image_url=p_url where m.id=p_item_id and m.shop_id=p_shop_id returning * into item;
 return to_jsonb(item);
end;$$;
revoke all on function public.merchant_set_menu_photo(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.merchant_set_menu_photo(text,text,text,text,text) to service_role;
