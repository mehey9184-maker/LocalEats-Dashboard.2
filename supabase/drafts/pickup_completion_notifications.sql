-- Add customer collection notifications while preserving historical append-only events.
begin;
do $$
declare constraint_name text;
begin
 select conname into strict constraint_name from pg_constraint
 where conrelid='public.pickup_order_events'::regclass and contype='c'
   and pg_get_constraintdef(oid) like '%recipient_uid%' and pg_get_constraintdef(oid) like '%kind%';
 execute format('alter table public.pickup_order_events drop constraint %I',constraint_name);
end $$;
alter table public.pickup_order_events add constraint pickup_event_notification_recipient
 check ((kind in ('ready','collected') and recipient_uid is not null and length(btrim(recipient_uid)) > 0)
 or (kind not in ('ready','collected') and recipient_uid is null)) not valid;
create index if not exists pickup_customer_notification_inbox on public.pickup_order_events(recipient_uid,occurred_at desc,id desc)
 where kind in ('ready','collected');
create or replace function public.guard_pickup_event() returns trigger language plpgsql
security invoker set search_path = '' as $event$
declare o public.orders%rowtype; owner_uid text;
begin
  if tg_op <> 'INSERT' then raise exception 'PICKUP_EVENT_APPEND_ONLY'; end if;
  select * into strict o from public.orders where id = new.order_id;
  if o.create_intent_hash is null or new.revision is distinct from o.revision then raise exception 'PICKUP_EVENT_REVISION_INVALID'; end if;
  select owner_id into strict owner_uid from public.shops where id = o.shop_id;
  if (new.kind in ('created', 'customer_cancelled') and new.actor_uid is distinct from o.user_id)
    or (new.kind not in ('created', 'customer_cancelled') and new.actor_uid is distinct from owner_uid) then
    raise exception 'PICKUP_EVENT_ACTOR_INVALID';
  end if;
  if not ((new.kind = 'created' and o.revision = 0 and o.status = 'pending' and o.payment_status = 'unpaid')
    or (new.kind = 'accepted' and o.status = 'preparing' and o.payment_status = 'unpaid')
    or (new.kind = 'ready' and o.status = 'ready_for_pickup' and o.payment_status = 'unpaid')
    or (new.kind in ('merchant_rejected', 'customer_cancelled') and o.status = 'cancelled' and o.payment_status = 'unpaid')
    or (new.kind = 'payment_confirmed' and o.status = 'ready_for_pickup' and o.payment_status = 'paid')
    or (new.kind = 'collected' and o.status = 'collected' and o.payment_status = 'paid')) then
    raise exception 'PICKUP_EVENT_STATE_INVALID';
  end if;
  if new.kind in ('ready','collected') then new.recipient_uid := o.user_id;
  else new.recipient_uid := null; end if;
  new.occurred_at := statement_timestamp();
  if new.kind in ('merchant_rejected', 'customer_cancelled') then
    if length(btrim(coalesce(new.details->>'reason', ''))) not between 1 and 500 then raise exception 'PICKUP_REASON_REQUIRED'; end if;
    new.details := jsonb_build_object('reason', btrim(new.details->>'reason'));
  elsif new.kind = 'payment_confirmed' then
    new.details := jsonb_build_object('amount', o.total_price, 'currency', 'ZAR', 'method', o.payment_method);
  else new.details := '{}'::jsonb;
  end if;
  return new;
end;
$event$;

create or replace function public.guard_pickup_push_recipient() returns trigger language plpgsql
security invoker set search_path = '' as $recipient$
begin
  if tg_op = 'UPDATE' and row(new.event_id, new.subscription_id) is distinct from row(old.event_id, old.subscription_id) then
    raise exception 'PICKUP_PUSH_TARGET_IMMUTABLE';
  end if;
  if not exists (select 1 from public.pickup_order_events e
    join public.pickup_push_subscriptions s on s.user_id = e.recipient_uid
    where e.id = new.event_id and s.id = new.subscription_id and e.kind in ('ready','collected')) then
    raise exception 'PICKUP_PUSH_RECIPIENT_INVALID';
  end if;
  return new;
end;
$recipient$;

create or replace function public.pickup_order_command(p_uid text, p_order_id uuid, p_action text,
  p_command_id uuid, p_expected_revision bigint, p_reason text default null, p_payment_method text default null,
  p_handover_confirmed boolean default false)
returns jsonb language plpgsql security invoker set search_path = '' as $command$
declare o public.orders%rowtype; e public.pickup_order_events%rowtype; owner_uid text;
  h text; k text; target text;
begin
  if current_user not in ('service_role', 'postgres') then raise exception 'PICKUP_SERVER_AUTHORITY_REQUIRED'; end if;
  if p_uid is null or btrim(p_uid) = '' or p_command_id is null or p_expected_revision is null
    or p_expected_revision < 0 or p_expected_revision > 9007199254740990 then raise exception 'INVALID_COMMAND'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  select owner_id into owner_uid from public.shops where id = o.shop_id for share;
  if (p_action = 'cancel' and o.user_id is distinct from p_uid)
    or (p_action <> 'cancel' and owner_uid is distinct from p_uid) then raise exception 'FORBIDDEN'; end if;
  if o.delivery_type is distinct from 'collection' or o.create_intent_hash is null then raise exception 'PICKUP_CONTRACT_REQUIRED'; end if;
  k := case p_action when 'accept' then 'accepted' when 'ready' then 'ready' when 'reject' then 'merchant_rejected'
    when 'cancel' then 'customer_cancelled' when 'confirm_payment' then 'payment_confirmed' when 'collect' then 'collected' end;
  if k is null then raise exception 'INVALID_COMMAND'; end if;
  -- Hash only normalized semantic input, including actual actor, order and explicit confirmations.
  h := encode(sha256(convert_to(jsonb_build_object('uid',p_uid,'order',p_order_id,'action',p_action,
    'revision',p_expected_revision,'reason',btrim(p_reason),'method',p_payment_method,'handover',p_handover_confirmed)::text,'UTF8')),'hex');
  select * into e from public.pickup_order_events where order_id = o.id and command_id = p_command_id;
  if found then
    if e.actor_uid is distinct from p_uid or e.kind is distinct from k or e.command_hash is distinct from h
      then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return jsonb_build_object('order',to_jsonb(o),'event',to_jsonb(e),'replayed',true);
  end if;
  if o.revision is distinct from p_expected_revision then raise exception 'ORDER_STATE_CHANGED'; end if;
  if o.delivery_status is distinct from 'none' or o.rider_id is not null or o.lat is not null or o.lng is not null
    or o.payment_status is null or o.status is null or o.status in ('collected','cancelled')
    or not ((o.status in ('pending','preparing') and o.payment_status = 'unpaid')
      or (o.status = 'ready_for_pickup' and o.payment_status in ('unpaid','paid'))) then
    raise exception 'INVALID_ORDER_TRANSITION';
  end if;
  target := o.status;
  if p_action = 'accept' and o.status = 'pending' then target := 'preparing';
  elsif p_action = 'ready' and o.status = 'preparing' then target := 'ready_for_pickup';
  elsif p_action in ('reject','cancel') and o.status = 'pending' then
    if length(btrim(coalesce(p_reason,''))) not between 1 and 500 then raise exception 'INVALID_CANCELLATION'; end if;
    target := 'cancelled';
  elsif p_action = 'confirm_payment' and o.status = 'ready_for_pickup' and o.payment_status = 'unpaid' then
    if p_payment_method is null or p_payment_method not in ('cash','card_machine') then raise exception 'INVALID_PAYMENT_METHOD'; end if;
  elsif p_action = 'collect' and o.status = 'ready_for_pickup' and o.payment_status = 'paid' then
    if p_handover_confirmed is distinct from true then raise exception 'HANDOVER_CONFIRMATION_REQUIRED'; end if;
    target := 'collected';
  else raise exception 'INVALID_ORDER_TRANSITION'; end if;
  if (p_action <> 'confirm_payment' and p_payment_method is not null)
    or (p_action not in ('reject','cancel') and p_reason is not null)
    or (p_action <> 'collect' and p_handover_confirmed is distinct from false) then raise exception 'INVALID_COMMAND'; end if;
  update public.orders set status = target, revision = revision + 1, updated_at = statement_timestamp(),
    payment_status = case when p_action = 'confirm_payment' then 'paid' else payment_status end,
    payment_method = case when p_action = 'confirm_payment' then p_payment_method else payment_method end
    where id = o.id returning * into o;
  insert into public.pickup_order_events(order_id,revision,command_id,command_hash,kind,actor_uid,details)
    values(o.id,o.revision,p_command_id,h,k,p_uid,case when p_action in ('reject','cancel')
      then jsonb_build_object('reason',btrim(p_reason)) else '{}'::jsonb end) returning * into e;
  if p_action in ('ready','collect') then
    insert into public.pickup_push_outbox(event_id,subscription_id)
      select e.id,s.id from public.pickup_push_subscriptions s where s.user_id = o.user_id and s.revoked_at is null;
  end if;
  return jsonb_build_object('order',to_jsonb(o),'event',to_jsonb(e),'replayed',false);
end;
$command$;

create or replace function public.pickup_claim_push(p_uid text)
returns jsonb language plpgsql security invoker set search_path = '' as $claim$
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
      or not ((e.kind = 'ready' and o.status = 'ready_for_pickup') or (e.kind = 'collected' and o.status = 'collected')) then
      update public.pickup_push_outbox set state = 'abandoned',lease_until = null where id = j.id;
      continue;
    end if;
    update public.pickup_push_outbox set state = 'sending', attempts = attempts+1,
      lease_until = statement_timestamp() + interval '30 seconds' where id = j.id returning * into j;
    return jsonb_build_object('id',j.id,'attempts',j.attempts,'lease_until',j.lease_until,
      'event_id',e.id,'order_id',o.id,'kind',e.kind,'token',s.fcm_token);
  end loop;
  return null;
end;
$claim$;

create or replace function public.pickup_push_sendable(p_uid text,p_job uuid,p_attempt integer,p_lease timestamptz,p_token text)
returns boolean language sql security invoker set search_path = '' as $sendable$
  select current_user in ('service_role','postgres') and exists (
    select 1 from public.pickup_push_outbox q join public.pickup_order_events e on e.id=q.event_id
    join public.orders o on o.id=e.order_id join public.shops sh on sh.id=o.shop_id
    join public.pickup_push_subscriptions s on s.id=q.subscription_id
    where q.id=p_job and q.attempts=p_attempt and q.lease_until=p_lease and q.lease_until>statement_timestamp()
      and q.state='sending' and s.revoked_at is null and s.fcm_token=p_token and s.user_id=e.recipient_uid
      and ((e.kind='ready' and o.status='ready_for_pickup') or (e.kind='collected' and o.status='collected')) and (e.recipient_uid=p_uid or sh.owner_id=p_uid));
$sendable$;
commit;
