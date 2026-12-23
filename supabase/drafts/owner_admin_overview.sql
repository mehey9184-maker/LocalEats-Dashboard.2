-- Draft: owner aggregate read only. No data change or activation.
-- Existing backend must verify non-revoked Firebase token, active role and
-- explicit configured owner ID before invoking. Service-role RPC only.
begin;
create function public.owner_admin_overview(p_actor_uid text,p_days integer)
returns jsonb language plpgsql stable security invoker set search_path='' as $overview$
declare
  v_now timestamptz:=pg_catalog.now();
  v_today date:=(v_now at time zone 'Africa/Johannesburg')::date;
  v_start date;
  v_from timestamptz;
  v_stats jsonb;
  v_series jsonb;
  v_shops jsonb;
  v_profiles bigint;
begin
  if not exists(select 1 from public.admin_users where firebase_uid=p_actor_uid and role='super_admin' and is_active) then
    raise exception using errcode='LE403',message='ADMIN_NOT_AUTHORIZED';
  end if;
  if p_days is null or p_days not in (7,30) then
    raise exception using errcode='LE422',message='INVALID_OVERVIEW_PERIOD';
  end if;
  v_start:=v_today-(p_days-1);
  v_from:=v_start::timestamp at time zone 'Africa/Johannesburg';
  select count(*) into v_profiles from public.profiles;
  select pg_catalog.jsonb_build_object('total',count(*),
    'approved_active',count(*) filter(where approval_status='approved' and is_active=true),
    'pending_review',count(*) filter(where approval_status='pending'))
  into v_shops from public.shops where archived_at is null;
  -- The existing created_at index bounds the time window. The authoritative
  -- managed collection marker excludes legacy and delivery records. Counts are
  -- based on creation cohort and current status, NOT status-transition time.
  with daily as materialized (
    select (created_at at time zone 'Africa/Johannesburg')::date as day,
      count(*) as n,
      count(*) filter(where status='pending') as pending,
      count(*) filter(where status='preparing') as preparing,
      count(*) filter(where status='ready_for_pickup') as ready,
      count(*) filter(where status='collected' and payment_status='paid') as collected_paid,
      count(*) filter(where status='cancelled') as cancelled
    from public.orders
    where created_at>=v_from and created_at<=v_now and delivery_type='collection'
       and create_intent_hash is not null and revision is not null
    group by 1
  )
  select pg_catalog.jsonb_build_object('total',coalesce(sum(n),0),'pending',coalesce(sum(pending),0),
    'preparing',coalesce(sum(preparing),0),'ready',coalesce(sum(ready),0),
    'collected_paid',coalesce(sum(collected_paid),0),'cancelled',coalesce(sum(cancelled),0),
    'other',coalesce(sum(n-pending-preparing-ready-collected_paid-cancelled),0)),
    pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('date',v_start+i,'orders',coalesce(n,0)) order by i)
  into v_stats,v_series
  from pg_catalog.generate_series(0,p_days-1) as day_number(i)
  left join daily on day=v_start+i;
  return pg_catalog.jsonb_build_object(
    'as_of',v_now,'days',p_days,'timezone','Africa/Johannesburg','period_start',v_start,'period_end',v_today,
    'profile_records',v_profiles,
    'registered_auth_accounts',null,'signup_series',null,
    'shops',v_shops,'orders',v_stats,'order_series',v_series
  );
end;
$overview$;
revoke all on function public.owner_admin_overview(text,integer) from public,anon,authenticated,service_role;
grant execute on function public.owner_admin_overview(text,integer) to service_role;
commit;
