-- SYNTHETIC ONLY: six exact signatures; fail if any client/public execute access.
DO $pg7$
DECLARE s text; p oid; o record;
BEGIN
 FOREACH s IN ARRAY ARRAY[
 'public.pickup_create_order(text,text,jsonb)',
 'public.pickup_order_command(text,uuid,text,uuid,bigint,text,text,boolean)',
 'public.pickup_claim_push(text)',
 'public.pickup_push_sendable(text,uuid,integer,timestamptz,text)',
 'public.pickup_finish_push(text,uuid,integer,timestamptz,boolean,boolean)',
 'public.merchant_set_availability(text,text,boolean,boolean,bigint)'
 ] LOOP
  p := to_regprocedure(s);
  IF p IS NULL THEN RAISE EXCEPTION 'PG7_MISSING %',s; END IF;
  SELECT * INTO o FROM pg_proc WHERE oid=p;
  IF o.prosecdef OR NOT has_function_privilege('service_role',p,'EXECUTE')
    OR has_function_privilege('anon',p,'EXECUTE') OR has_function_privilege('authenticated',p,'EXECUTE')
    OR EXISTS(SELECT 1 FROM aclexplode(coalesce(o.proacl,acldefault('f',o.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')
    THEN RAISE EXCEPTION 'PG7_UNSAFE_ACL %',s;
  END IF;
  RAISE NOTICE 'PG7_ROUTINE_PASS % digest=%',s,encode(sha256(convert_to(pg_get_functiondef(p),'UTF8')),'hex');
 END LOOP;
END $pg7$;
