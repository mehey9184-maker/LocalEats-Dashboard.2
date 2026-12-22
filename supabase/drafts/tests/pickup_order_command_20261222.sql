CREATE OR REPLACE FUNCTION public.pickup_order_command(p_uid text, p_order_id uuid, p_action text, p_command_id uuid, p_expected_revision bigint, p_reason text DEFAULT NULL::text, p_payment_method text DEFAULT NULL::text, p_handover_confirmed boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
  if p_action = 'ready' then
    insert into public.pickup_push_outbox(event_id,subscription_id)
      select e.id,s.id from public.pickup_push_subscriptions s where s.user_id = o.user_id and s.revoked_at is null;
  end if;
  return jsonb_build_object('order',to_jsonb(o),'event',to_jsonb(e),'replayed',false);
end;
$function$

