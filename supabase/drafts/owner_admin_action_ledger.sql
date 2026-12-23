-- Draft only: no production migration or action execution.
-- Existing server must verify the Firebase token, active super-admin role,
-- exact configured owner UID and recent authentication before invoking begin.
-- Existing shop_approval_events remains untouched.
begin;
create table public.owner_admin_action_requests (
  request_id uuid primary key,
  actor_uid text not null references public.admin_users(firebase_uid) on delete restrict,
  target_uid text not null check (length(target_uid) between 1 and 128 and target_uid=btrim(target_uid)),
  action text not null check (action in ('block_account','unblock_account','send_password_reset')),
  reason_code text not null check (reason_code in ('security','account_support','access_restored','policy_violation')),
  requested_at timestamptz not null default now(),
  check(actor_uid<>target_uid)
);
create table public.owner_admin_action_results (
  request_id uuid primary key references public.owner_admin_action_requests(request_id) on delete restrict,
  outcome text not null check(outcome in ('succeeded','failed','uncertain')),
  recorded_at timestamptz not null default now()
);
create index owner_admin_action_requests_recent_idx on public.owner_admin_action_requests(requested_at desc,request_id);
create index owner_admin_action_requests_target_idx on public.owner_admin_action_requests(target_uid,requested_at desc,request_id);
alter table public.owner_admin_action_requests enable row level security;
alter table public.owner_admin_action_results enable row level security;
revoke all on public.owner_admin_action_requests,public.owner_admin_action_results from public,anon,authenticated,service_role;
-- Trusted API uses these invoker functions. No updates or deletes for service_role.
grant select,insert on public.owner_admin_action_requests,public.owner_admin_action_results to service_role;

create function public.begin_owner_admin_action(p_request_id uuid,p_actor_uid text,p_target_uid text,p_action text,p_reason_code text)
returns boolean language plpgsql security invoker set search_path='' as $action$
declare n integer;
begin
  if not exists(select 1 from public.admin_users where firebase_uid=p_actor_uid and role='super_admin' and is_active) then
    raise exception using errcode='LE403',message='ADMIN_NOT_AUTHORIZED';
  end if;
  -- Do not let the account-management feature target any administrator,
  -- including inactive ones. Recovery of privileged accounts is separate.
  if p_actor_uid=p_target_uid or exists(select 1 from public.admin_users where firebase_uid=p_target_uid) then
    raise exception using errcode='LE403',message='ADMIN_TARGET_PROTECTED';
  end if;
  -- Serialize claims for a target across concurrent transactions. A hash
  -- collision only delays an unrelated claim; it cannot grant access.
  perform pg_catalog.pg_advisory_xact_lock(174263,pg_catalog.hashtext(p_target_uid));
  if exists (
    select 1 from public.owner_admin_action_requests r
    left join public.owner_admin_action_results o using(request_id)
    where r.target_uid=p_target_uid and (o.request_id is null or o.outcome='uncertain')
  ) then return false; end if;
  insert into public.owner_admin_action_requests(request_id,actor_uid,target_uid,action,reason_code)
    values(p_request_id,p_actor_uid,p_target_uid,p_action,p_reason_code)
    on conflict(request_id) do nothing;
  get diagnostics n=row_count;
  return n=1;
end;
$action$;
create function public.finish_owner_admin_action(p_request_id uuid,p_actor_uid text,p_outcome text)
returns boolean language plpgsql security invoker set search_path='' as $finish$
declare n integer;
begin
  -- Record an outcome for the original request only. The initiating user's
  -- access may have been revoked during an external call; still record the
  -- already-attempted operation. Never retry a pending/uncertain action blindly.
  insert into public.owner_admin_action_results(request_id,outcome)
    select request_id,p_outcome from public.owner_admin_action_requests
    where request_id=p_request_id and actor_uid=p_actor_uid
    on conflict(request_id) do nothing;
  get diagnostics n=row_count;
  return n=1;
end;
$finish$;
revoke all on function public.begin_owner_admin_action(uuid,text,text,text,text),public.finish_owner_admin_action(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.begin_owner_admin_action(uuid,text,text,text,text),public.finish_owner_admin_action(uuid,text,text) to service_role;
commit;
