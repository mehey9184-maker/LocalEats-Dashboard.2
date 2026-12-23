-- DRAFT ONLY: optional public shop context for branded pickup notifications.
-- Requires staging schema/function parity and separate migration approval.
-- Same claim, recipient/lease checks and RPC count; never expose customer details.
begin;
set local lock_timeout='3s';
set local statement_timeout='15s';
CREATE OR REPLACE FUNCTION public.pickup_claim_push(p_uid text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare j public.pickup_push_outbox%rowtype; e public.pickup_order_events%rowtype;
  o record; s public.pickup_push_subscriptions%rowtype;
begin
  if current_user not in ('service_role','postgres') then raise exception 'PICKUP_SERVER_AUTHORITY_REQUIRED'; end if;
  if p_uid is null or btrim(p_uid) = '' then raise exception 'FORBIDDEN'; end if;
  -- Bounded scan, including exhausted expired leases: they become abandoned rather than immortal.
  for j in select q.* from public.pickup_push_outbox q
    join public.pickup_order_events ev on ev.id = q.event_id join public.orders ord on ord.id = ev.order_id
    join public.shops sh on sh.id = ord.shop_id
    where (ev.recipient_uid = p_uid or sh.owner_id = p_uid) and q.state in ('pending','sending')
      and q.next_attempt_at <= statement_timestamp() and (q.lease_until is null or q.lease_until <= statement_timestamp())
    order by q.next_attempt_at,q.id limit 10 for update of q skip locked loop
    select * into e from public.pickup_order_events where id = j.event_id;
    select ord.*,sh.name as push_shop_name,sh.logo_url as push_shop_cover_url into o
      from public.orders ord join public.shops sh on sh.id=ord.shop_id where ord.id=e.order_id;
    select * into s from public.pickup_push_subscriptions where id = j.subscription_id;
    if j.attempts >= 5 or s.revoked_at is not null or s.fcm_token is null or s.user_id is distinct from e.recipient_uid
      or o.status is distinct from 'ready_for_pickup' then
      update public.pickup_push_outbox set state = 'abandoned',lease_until = null where id = j.id;
      continue;
    end if;
    update public.pickup_push_outbox set state = 'sending', attempts = attempts+1,
      lease_until = statement_timestamp() + interval '30 seconds' where id = j.id returning * into j;
    return jsonb_build_object('id',j.id,'attempts',j.attempts,'lease_until',j.lease_until,
      'event_id',e.id,'order_id',o.id,'token',s.fcm_token,
      'shop_name',o.push_shop_name,'shop_cover_url',o.push_shop_cover_url);
  end loop;
  return null;
end;
$function$;

create or replace function public.pickup_claim_ready_push_batch(p_uid text,p_order_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.pickup_push_outbox%rowtype; e public.pickup_order_events%rowtype;
 o record; s public.pickup_push_subscriptions%rowtype;
 jobs jsonb:='[]'::jsonb;
begin
 if current_user not in ('service_role','postgres') then raise exception 'PICKUP_SERVER_AUTHORITY_REQUIRED';end if;
 if p_uid is null or btrim(p_uid)='' or p_order_id is null then raise exception 'FORBIDDEN';end if;
 if not exists(select 1 from public.orders ord join public.shops sh on sh.id=ord.shop_id
   where ord.id=p_order_id and (ord.user_id=p_uid or sh.owner_id=p_uid)) then raise exception 'FORBIDDEN';end if;
 for j in select q.* from public.pickup_push_outbox q
  join public.pickup_order_events ev on ev.id=q.event_id
  join public.orders ord on ord.id=ev.order_id
  join public.shops sh on sh.id=ord.shop_id
  where ev.order_id=p_order_id and ev.kind='ready'
    and (ev.recipient_uid=p_uid or sh.owner_id=p_uid)
    and q.state in ('pending','sending') and q.next_attempt_at<=statement_timestamp()
    and (q.lease_until is null or q.lease_until<=statement_timestamp())
  order by q.next_attempt_at,q.id limit 10 for update of q skip locked loop
  select * into e from public.pickup_order_events where id=j.event_id;
  select ord.*,sh.name as push_shop_name,sh.logo_url as push_shop_cover_url into o
    from public.orders ord join public.shops sh on sh.id=ord.shop_id where ord.id=e.order_id;
  select * into s from public.pickup_push_subscriptions where id=j.subscription_id;
  if s.id is null or j.attempts>=5 or s.revoked_at is not null or s.fcm_token is null
   or s.user_id is distinct from e.recipient_uid or o.status is distinct from 'ready_for_pickup' then
   update public.pickup_push_outbox set state='abandoned',lease_until=null where id=j.id;
   continue;
  end if;
  update public.pickup_push_outbox set state='sending',attempts=attempts+1,
   lease_until=statement_timestamp()+interval '30 seconds' where id=j.id returning * into j;
  jobs:=jobs||jsonb_build_array(jsonb_build_object('id',j.id,'attempts',j.attempts,'lease_until',j.lease_until,
   'event_id',e.id,'order_id',o.id,'token',s.fcm_token,
   'shop_name',o.push_shop_name,'shop_cover_url',o.push_shop_cover_url));
  exit when jsonb_array_length(jobs)>=5;
 end loop;
 return jobs;
end;
$$;

revoke all on function public.pickup_claim_push(text),public.pickup_claim_ready_push_batch(text,uuid) from public,anon,authenticated;
grant execute on function public.pickup_claim_push(text),public.pickup_claim_ready_push_batch(text,uuid) to service_role;
commit;
