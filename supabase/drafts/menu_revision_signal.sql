-- Additive version signal for menu cache invalidation. No polling job, no order changes.
-- Apply transactionally; a lock timeout fails without a partial migration.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '15s';

alter table public.shops add column menu_revision bigint not null default 0
  check (menu_revision >= 0);

create function public.bump_shop_menu_revision() returns trigger
language plpgsql security invoker set search_path = pg_catalog, public as $$
begin
  if tg_op = 'UPDATE' and new is not distinct from old then
    return new;
  end if;
  if tg_op = 'INSERT' then
    update public.shops set menu_revision = menu_revision + 1 where id = new.shop_id;
  elsif tg_op = 'DELETE' then
    update public.shops set menu_revision = menu_revision + 1 where id = old.shop_id;
  else
    -- A move (admin/import only) invalidates both shops. Lock deterministic order.
    perform 1 from public.shops where id in (old.shop_id,new.shop_id) order by id for update;
    update public.shops set menu_revision = menu_revision + 1 where id in (old.shop_id,new.shop_id);
  end if;
  return null; -- AFTER trigger result intentionally ignored
end;
$$;
revoke all on function public.bump_shop_menu_revision() from public, anon, authenticated;
grant execute on function public.bump_shop_menu_revision() to service_role;
create trigger menu_items_revision_signal
after insert or update or delete on public.menu_items
for each row execute function public.bump_shop_menu_revision();

-- Exact existing column order, types, and effective-availability computation preserved.
-- Append the new public revision to the service-role-only invoker view.
create or replace view public.shops_with_availability with (security_invoker=true) as
 select id,name,description,location,category,owner_id,logo_url,rating,phone,
 opening_time,closing_time,is_active,localeats_cash_trust,cash_trust_enabled,
 allow_external_riders,auto_look_for_rider,latitude,longitude,lat,lng,created_at,
 approval_status,approval_reason,archived_at,story,availability_override_until,
 availability_revision, public.shop_effective_open(s.*,statement_timestamp()) as effective_is_active,
 menu_revision from public.shops s;
revoke all on public.shops_with_availability from public,anon,authenticated;
grant select on public.shops_with_availability to service_role;
commit;
