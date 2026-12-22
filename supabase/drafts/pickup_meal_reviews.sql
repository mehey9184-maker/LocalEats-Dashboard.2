-- DRAFT ONLY: apply only after separate release/schema review, never by default.
-- Reviews are independent of authoritative order/payment transitions.
begin;
create table public.pickup_meal_reviews (
  order_id uuid primary key references public.orders(id) on delete restrict,
  status text not null check(status in ('later','skipped','submitted')),
  available_at timestamptz,
  rating smallint check(rating between 1 and 5),
  comment text check(length(comment)<=300),
  updated_at timestamptz not null default statement_timestamp(),
  check ((status='later' and available_at is not null and rating is null and comment is null)
    or (status='skipped' and available_at is null and rating is null and comment is null)
    or (status='submitted' and available_at is null and rating is not null))
);
alter table public.pickup_meal_reviews enable row level security;
revoke all on public.pickup_meal_reviews from public, anon, authenticated;
grant select,insert,update on public.pickup_meal_reviews to service_role;

-- Invoker-only RPC: the API authenticates Firebase UID, then the query checks
-- ownership and genuine paid collection event. No direct client grants or secret.
create function public.pickup_meal_review_prompt(p_uid text)
returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
  select jsonb_build_object('order_id',o.id,'restaurant_name',s.name,
    'collected_at',e.occurred_at,
    'available_at',greatest(e.occurred_at+interval '20 minutes',coalesce(r.available_at,e.occurred_at)))
  from public.orders o
  join public.pickup_order_events e on e.order_id=o.id and e.kind='collected'
  join public.shops s on s.id=o.shop_id
  left join public.pickup_meal_reviews r on r.order_id=o.id
  where p_uid is not null and length(btrim(p_uid))>0
    and o.user_id=p_uid and o.delivery_type='collection' and o.status='collected' and o.payment_status='paid'
    and e.occurred_at>=statement_timestamp()-interval '7 days'
    and e.occurred_at<=statement_timestamp()
    and s.name is not null and length(btrim(s.name))>0
    and (r.order_id is null or r.status='later')
  order by greatest(e.occurred_at+interval '20 minutes',coalesce(r.available_at,e.occurred_at)),o.id
  limit 1;
$$;

create function public.pickup_meal_review_action(
  p_uid text,p_order_id uuid,p_action text,p_rating integer default null,p_comment text default null
) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare
  collected_time timestamptz; previous public.pickup_meal_reviews%rowtype;
  now_at timestamptz:=statement_timestamp(); clean_comment text; new_status text; next_at timestamptz;
begin
  if p_action is null or p_action not in ('later','skip','submit') or
     (p_action='submit' and (p_rating is null or p_rating<1 or p_rating>5 or length(coalesce(p_comment,''))>300)) or
     (p_action<>'submit' and (p_rating is not null or p_comment is not null)) then
    raise exception 'INVALID_REVIEW';
  end if;
  clean_comment:=nullif(btrim(p_comment),'');
  -- Serialize review choices per order without requiring update permission on orders.
  -- Collected/paid are terminal order facts; review writes remain independent.
  select e.occurred_at into collected_time
  from public.orders o join public.pickup_order_events e on e.order_id=o.id and e.kind='collected'
  where o.id=p_order_id and o.user_id=p_uid and o.delivery_type='collection'
    and o.status='collected' and o.payment_status='paid'
    and e.occurred_at<=now_at and e.occurred_at>=now_at-interval '7 days';
  if not found then raise exception 'REVIEW_NOT_ELIGIBLE'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_order_id::text, 137));
  select * into previous from public.pickup_meal_reviews where order_id=p_order_id;
  if found and previous.status in ('submitted','skipped') then
    if (previous.status='submitted' and p_action='submit' and previous.rating=p_rating and previous.comment is not distinct from clean_comment)
       or (previous.status='skipped' and p_action='skip') then
      return jsonb_build_object('status',previous.status,'available_at',previous.available_at);
    end if;
    raise exception 'REVIEW_FINAL';
  end if;
  if now_at<collected_time+interval '20 minutes' then raise exception 'REVIEW_NOT_DUE'; end if;
  if previous.status='later' and previous.available_at>now_at then
    if p_action='later' then
      -- An uncertain response retried during this hour returns exactly the same date.
      return jsonb_build_object('status','later','available_at',previous.available_at);
    end if;
    raise exception 'REVIEW_NOT_DUE';
  end if;
  new_status:=case p_action when 'later' then 'later' when 'skip' then 'skipped' else 'submitted' end;
  next_at:=case when p_action='later' then now_at+interval '1 hour' else null end;
  insert into public.pickup_meal_reviews(order_id,status,available_at,rating,comment,updated_at)
  values(p_order_id,new_status,next_at,case when p_action='submit' then p_rating else null end,
    case when p_action='submit' then clean_comment else null end,now_at)
  on conflict(order_id) do update set status=excluded.status,available_at=excluded.available_at,
    rating=excluded.rating,comment=excluded.comment,updated_at=excluded.updated_at;
  return jsonb_build_object('status',new_status,'available_at',next_at);
end;
$$;

revoke all on function public.pickup_meal_review_prompt(text) from public, anon, authenticated;
revoke all on function public.pickup_meal_review_action(text,uuid,text,integer,text) from public, anon, authenticated;
grant execute on function public.pickup_meal_review_prompt(text) to service_role;
grant execute on function public.pickup_meal_review_action(text,uuid,text,integer,text) to service_role;
commit;
