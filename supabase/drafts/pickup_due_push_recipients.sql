-- DRAFT ONLY — no cron, trigger, schema deployment or public browser access.
-- Select a bounded due slice; existing recipient-scoped claim RPC keeps the
-- lock, lease, retry count and sendability authority. No tokens are returned.
create function public.pickup_due_push_recipients() returns jsonb
language plpgsql security invoker set search_path = '' as $function$
declare recipients jsonb;
begin
 if current_user not in ('service_role','postgres') then raise exception 'PICKUP_SERVER_AUTHORITY_REQUIRED'; end if;
 with due as materialized (
  select q.event_id,q.next_attempt_at,q.id
  from public.pickup_push_outbox q
  where q.state in ('pending','sending') and q.next_attempt_at <= statement_timestamp()
    and (q.lease_until is null or q.lease_until <= statement_timestamp())
  order by q.next_attempt_at,q.id limit 10
 ), eligible as (
  select e.recipient_uid,min(d.next_attempt_at) as first_due
  from due d join public.pickup_order_events e on e.id=d.event_id
  where e.kind='ready' and e.recipient_uid is not null
  group by e.recipient_uid
  order by first_due,e.recipient_uid limit 5
 )
 select coalesce(jsonb_agg(recipient_uid order by first_due,recipient_uid),'[]'::jsonb)
 into recipients from eligible;
 return recipients;
end;
$function$;
revoke all on function public.pickup_due_push_recipients() from public,anon,authenticated;
grant execute on function public.pickup_due_push_recipients() to service_role;
