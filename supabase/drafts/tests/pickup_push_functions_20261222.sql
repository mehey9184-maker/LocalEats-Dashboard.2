CREATE OR REPLACE FUNCTION public.pickup_claim_push(p_uid text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare j public.pickup_push_outbox%rowtype; e public.pickup_order_events%rowtype;
  o public.orders%rowtype; s public.pickup_push_subscriptions%rowtype;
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
    select * into o from public.orders where id = e.order_id;
    select * into s from public.pickup_push_subscriptions where id = j.subscription_id;
    if j.attempts >= 5 or s.revoked_at is not null or s.fcm_token is null or s.user_id is distinct from e.recipient_uid
      or o.status is distinct from 'ready_for_pickup' then
      update public.pickup_push_outbox set state = 'abandoned',lease_until = null where id = j.id;
      continue;
    end if;
    update public.pickup_push_outbox set state = 'sending', attempts = attempts+1,
      lease_until = statement_timestamp() + interval '30 seconds' where id = j.id returning * into j;
    return jsonb_build_object('id',j.id,'attempts',j.attempts,'lease_until',j.lease_until,
      'event_id',e.id,'order_id',o.id,'token',s.fcm_token);
  end loop;
  return null;
end;
$function$;
CREATE OR REPLACE FUNCTION public.pickup_finish_push(p_uid text, p_job uuid, p_attempt integer, p_lease timestamp with time zone, p_sent boolean, p_permanent boolean DEFAULT false)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if current_user not in ('service_role','postgres') then raise exception 'PICKUP_SERVER_AUTHORITY_REQUIRED'; end if;
  update public.pickup_push_outbox q set
    state = case when p_sent then 'sent' when q.attempts >= 5 or p_permanent then 'abandoned' else 'pending' end,
    sent_at = case when p_sent then statement_timestamp() else null end,
    next_attempt_at = statement_timestamp() + (interval '30 seconds' * power(2,q.attempts)), lease_until = null
    from public.pickup_order_events e, public.orders o, public.shops sh
    where q.id=p_job and q.event_id=e.id and e.order_id=o.id and o.shop_id=sh.id
      and (e.recipient_uid=p_uid or sh.owner_id=p_uid) and q.state='sending'
      and q.attempts=p_attempt and q.lease_until=p_lease and q.lease_until>statement_timestamp();
  return found;
end;
$function$;
CREATE OR REPLACE FUNCTION public.pickup_push_sendable(p_uid text, p_job uuid, p_attempt integer, p_lease timestamp with time zone, p_token text)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select current_user in ('service_role','postgres') and exists (
    select 1 from public.pickup_push_outbox q join public.pickup_order_events e on e.id=q.event_id
    join public.orders o on o.id=e.order_id join public.shops sh on sh.id=o.shop_id
    join public.pickup_push_subscriptions s on s.id=q.subscription_id
    where q.id=p_job and q.attempts=p_attempt and q.lease_until=p_lease and q.lease_until>statement_timestamp()
      and q.state='sending' and s.revoked_at is null and s.fcm_token=p_token and s.user_id=e.recipient_uid
      and o.status='ready_for_pickup' and (e.recipient_uid=p_uid or sh.owner_id=p_uid));
$function$;
