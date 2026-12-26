-- REVIEW ONLY. Apply to disposable fixture first, never activate production implicitly.
-- Account-owned recovery metadata: one row per Firebase UID; no recipient, location, cart or payment data.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
create table public.pickup_create_recovery (
 user_id text primary key check(length(user_id) between 1 and 128),
 revision integer not null default 0 check(revision>=0),
 phase text not null default 'clear' check(phase in ('clear','reserved','committed')),
 request_key uuid,
 intent_hash text check(intent_hash is null or intent_hash ~ '^[0-9a-f]{64}$'),
 order_id uuid references public.orders(id) on delete restrict,
 check((phase='clear' and request_key is null and intent_hash is null and order_id is null)
    or (phase='reserved' and request_key is not null and intent_hash is not null and order_id is null)
    or (phase='committed' and request_key is not null and intent_hash is not null and order_id is not null))
);
alter table public.pickup_create_recovery enable row level security;
revoke all on table public.pickup_create_recovery from public, anon, authenticated, service_role;

create function public.pickup_create_recovery_read(p_uid text) returns jsonb
 language sql stable security definer set search_path='' as $$
 select coalesce((select jsonb_build_object('phase',phase,'revision',revision,'key',request_key,'order_id',order_id)
  from public.pickup_create_recovery where user_id=p_uid),
  jsonb_build_object('phase','clear','revision',0,'key',null,'order_id',null));
$$;

create function public.pickup_create_recovery_reserve(p_uid text,p_revision integer,p_key uuid,p_hash text)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.pickup_create_recovery%rowtype; o public.orders%rowtype;
begin
 if p_uid is null or length(p_uid) not between 1 and 128 or p_revision is null or p_revision<0
   or p_key is null or p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'INVALID_REQUEST'; end if;
 insert into public.pickup_create_recovery(user_id) values(p_uid) on conflict do nothing;
 select * into r from public.pickup_create_recovery where user_id=p_uid for update;
 if r.phase<>'clear' then
   if r.request_key=p_key and r.intent_hash=p_hash then return public.pickup_create_recovery_read(p_uid); end if;
   raise exception 'PICKUP_RECOVERY_CONFLICT';
 end if;
 if r.revision<>p_revision then raise exception 'PICKUP_RECOVERY_CONFLICT'; end if;
 -- Prior-version persistence: recognize matching original account + intent, never re-create it.
 select * into o from public.orders where idempotency_key=p_key::text;
 if found and (o.user_id is distinct from p_uid or o.create_intent_hash is distinct from p_hash
    or o.delivery_type is distinct from 'collection') then raise exception 'PICKUP_RECOVERY_CONFLICT'; end if;
 update public.pickup_create_recovery set revision=r.revision+1,
   phase=case when o.id is null then 'reserved' else 'committed' end,
   request_key=p_key,intent_hash=p_hash,order_id=o.id where user_id=p_uid;
 return public.pickup_create_recovery_read(p_uid);
end;
$$;

create function public.pickup_create_recovery_resolve(p_uid text,p_revision integer,p_key uuid,p_action text,p_order_id uuid)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.pickup_create_recovery%rowtype;
begin
 select * into r from public.pickup_create_recovery where user_id=p_uid for update;
 if not found or r.revision is distinct from p_revision or r.request_key is distinct from p_key
    or p_key is null then raise exception 'PICKUP_RECOVERY_CONFLICT'; end if;
 if p_action='discard' then
   -- A concurrent commit holding this row lock wins and makes discard fail.
   if r.phase<>'reserved' or p_order_id is not null
     or exists(select 1 from public.orders where idempotency_key=p_key::text) then raise exception 'PICKUP_RECOVERY_CONFLICT'; end if;
 elsif p_action='acknowledge' then
   if r.phase<>'committed' or r.order_id is distinct from p_order_id or p_order_id is null
     or not exists(select 1 from public.orders where id=p_order_id and user_id=p_uid and delivery_type='collection'
       and idempotency_key=p_key::text and create_intent_hash=r.intent_hash)
     then raise exception 'PICKUP_RECOVERY_CONFLICT'; end if;
 else raise exception 'INVALID_REQUEST'; end if;
 update public.pickup_create_recovery set revision=r.revision+1,phase='clear',
   request_key=null,intent_hash=null,order_id=null where user_id=p_uid;
 return public.pickup_create_recovery_read(p_uid);
end;
$$;

-- Preserve exact existing price, stock, radius, order and event transaction logic.
-- Older running API instances use the same public function and fail closed without reservation.
alter function public.pickup_create_order(text,text,jsonb) rename to pickup_create_order_recovery_internal;
revoke all on function public.pickup_create_order_recovery_internal(text,text,jsonb) from public, anon, authenticated, service_role;
create function public.pickup_create_order(p_uid text,p_intent_hash text,p_record jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.pickup_create_recovery%rowtype; result jsonb; oid uuid;
begin
 select * into r from public.pickup_create_recovery where user_id=p_uid for update;
 if not found or r.phase not in ('reserved','committed') or r.request_key::text is distinct from p_record->>'idempotency_key'
    or r.intent_hash is distinct from p_intent_hash then raise exception 'PICKUP_RECOVERY_REQUIRED'; end if;
 result:=public.pickup_create_order_recovery_internal(p_uid,p_intent_hash,p_record);
 oid:=(result->'order'->>'id')::uuid;
 if oid is null or not exists(select 1 from public.orders where id=oid and user_id=p_uid
  and idempotency_key=r.request_key::text and create_intent_hash=r.intent_hash and delivery_type='collection')
  then raise exception 'PICKUP_RECOVERY_CONFLICT'; end if;
 if r.phase='committed' and r.order_id is distinct from oid then raise exception 'PICKUP_RECOVERY_CONFLICT'; end if;
 if r.phase='reserved' then
  update public.pickup_create_recovery set revision=r.revision+1,phase='committed',order_id=oid where user_id=p_uid;
 end if;
 return result;
end;
$$;
-- New API calls this migration-only name; an absent migration fails closed.
create function public.pickup_create_order_reserved(p_uid text,p_intent_hash text,p_record jsonb)
 returns jsonb language sql security invoker set search_path='' as $$
 select public.pickup_create_order(p_uid,p_intent_hash,p_record);
$$;
revoke all on function public.pickup_create_recovery_read(text),
 public.pickup_create_recovery_reserve(text,integer,uuid,text),
 public.pickup_create_recovery_resolve(text,integer,uuid,text,uuid),
 public.pickup_create_order(text,text,jsonb),public.pickup_create_order_reserved(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.pickup_create_recovery_read(text),
 public.pickup_create_recovery_reserve(text,integer,uuid,text),
 public.pickup_create_recovery_resolve(text,integer,uuid,text,uuid),
 public.pickup_create_order(text,text,jsonb),public.pickup_create_order_reserved(text,text,jsonb) to service_role;
commit;
