-- DRAFT ONLY. Requires separately authorized pg_cron, pg_net and Vault
-- setup plus pickup_due_push_recipients(). Does NOT install extensions,
-- schedule jobs, write secrets or contact a hosted API on installation.
-- Execute only as the reviewed scheduler database principal (postgres).
create function public.pickup_conditional_recovery_tick() returns text
language plpgsql security invoker set search_path='' as $function$
declare endpoint text; secret text;
begin
 if current_user <> 'postgres' then raise exception 'PICKUP_SCHEDULER_AUTHORITY_REQUIRED'; end if;
 if not pg_try_advisory_xact_lock(40262026,12023) then return 'busy'; end if;
 -- Check the already indexed outbox first. No Vault read or HTTP on idle.
 if jsonb_array_length(public.pickup_due_push_recipients())=0 then return 'idle'; end if;
 begin
  select decrypted_secret into strict endpoint from vault.decrypted_secrets
   where name='localeats_pickup_recovery_url';
  select decrypted_secret into strict secret from vault.decrypted_secrets
   where name='localeats_pickup_recovery_secret';
 exception when no_data_found or too_many_rows then
  raise exception 'PICKUP_RECOVERY_CONFIGURATION_UNAVAILABLE';
 end;
 if endpoint is null or endpoint !~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]*/api/v1/internal/pickup-recovery$'
    or secret is null or secret !~ '^[a-f0-9]{64}$'
 then raise exception 'PICKUP_RECOVERY_CONFIGURATION_UNAVAILABLE'; end if;
 begin
  perform net.http_post(url:=endpoint,body:='{}'::jsonb,
   headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||secret),
   timeout_milliseconds:=10000);
 exception when others then
  -- Do not expose provider request details, credentials or destination in errors.
  raise exception 'PICKUP_RECOVERY_DISPATCH_UNCONFIRMED';
 end;
 -- Queued means accepted by pg_net, NOT delivered by FCM.
 return 'queued';
end
$function$;
revoke all on function public.pickup_conditional_recovery_tick() from public,anon,authenticated,service_role;
grant execute on function public.pickup_conditional_recovery_tick() to postgres;

-- Deliberately no cron.schedule call. After staging and security review,
-- the approved job would invoke only this function, as postgres, and can
-- be paused without touching orders, outbox or provider state.
