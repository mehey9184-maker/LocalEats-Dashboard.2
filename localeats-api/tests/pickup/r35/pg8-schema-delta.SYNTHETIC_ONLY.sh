#!/usr/bin/env bash
# SYNTHETIC ONLY. Reconstruct catalog shape; never connect to hosted DB.
set -Eeuo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../../../.." && pwd)"
r34="$here/../r34"
archive="$repo/supabase/recovered_applied_readonly"
name="localeats_pg8_${BASHPID}"
tmp="$(mktemp -d)"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
docker run -d --rm --name "$name" --network none --label localeats.pg8=synthetic -e POSTGRES_PASSWORD=pg8_fixture_only -e POSTGRES_DB=pg8_reference postgres:17-alpine >/dev/null
test "$(docker inspect -f '{{.HostConfig.NetworkMode}}' "$name")" = none
p(){ docker exec -i "$name" psql -X -qAt -v ON_ERROR_STOP=1 -U postgres -d "$1" "${@:2}"; }
ready=0
for i in $(seq 1 45); do
 if docker logs "$name" 2>&1 | grep -q 'PostgreSQL init process complete; ready for start up.' && p pg8_reference -c 'SELECT 1' 2>/dev/null | grep -qx 1; then ready=1;break;fi
 sleep 1
done
test "$ready" = 1
test "$(p pg8_reference -c "SELECT current_setting('server_version_num')::int / 10000")" = 17
p pg8_reference < "$r34/baseline.SYNTHETIC_ONLY.sql"
for f in 20261030111305_pickup_launch_foundation 20261031073608_pickup_zero_fee 20261031073645_merchant_availability 20261101160331_pickup_payment_methods; do
 p pg8_reference < "$archive/$f.sql.txt"
done
p pg8_reference < "$here/pg7-verify-six.SYNTHETIC_ONLY.sql"
p postgres -c 'CREATE DATABASE pg8_shape'
p pg8_shape < "$here/pg8-stage-shape.SYNTHETIC_ONLY.sql"
# Two independent synthetic instances from a shape BEFORE fences are installed.
p postgres -c 'CREATE DATABASE pg8_fenced TEMPLATE pg8_shape'
p postgres -c 'CREATE DATABASE pg8_operational TEMPLATE pg8_shape'
p pg8_fenced < "$here/pg8-stage-fences.SYNTHETIC_ONLY.sql"
fences(){ p "$1" -c "SELECT count(*) FROM pg_trigger WHERE tgname IN ('l3_n8o_orders_hard_off','l3_n8o_events_hard_off','l3_n8o_outbox_hard_off') AND tgenabled='O' AND md5(pg_get_functiondef(tgfoid))='d27253a41bccd5b4210dac2c2a4363c1'"; }
test "$(fences pg8_fenced)" = 3
test "$(fences pg8_operational)" = 0
# Generate only missing operational definitions from independently replayed archival sources.
# Retain original stage helpers, constraints, canonical coordinates, RLS, all three fences.
expected="'pickup_create_order','pickup_order_command','pickup_claim_push','pickup_push_sendable','pickup_finish_push','merchant_set_availability','guard_pickup_order','guard_pickup_event','require_pickup_fact_event','guard_pickup_push_recipient','guard_pickup_subscription','pickup_shop_availability_guard'"
test "$(p pg8_reference -c "SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ($expected)")" = 12
test "$(p pg8_shape -c "SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ($expected)")" = 0
{
 echo 'BEGIN; SET LOCAL lock_timeout = '\''5s'\''; SET LOCAL statement_timeout = '\''30s'\'';'
 # No CREATE OR REPLACE against existing routines: exact missing-name gate inside transaction.
 echo "DO \$\$ BEGIN IF EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ($expected,'merchant_set_pickup_payment_methods','pickup_payment_method_guard')) THEN RAISE EXCEPTION 'PG8_DELTA_COLLISION'; END IF; END \$\$;"
 p pg8_reference -c "SELECT pg_get_functiondef(oid)||';' FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ($expected) ORDER BY proname"
 p pg8_reference -c "SELECT format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION %s TO service_role;',oid::regprocedure,oid::regprocedure) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ($expected) ORDER BY proname"
 # Add essential archived checks not present in observed stage (none replace an existing check).
 p pg8_reference -c "SELECT format('ALTER TABLE public.%I ADD CONSTRAINT %I %s NOT VALID;',c.relname,'pg8_'||co.conname,regexp_replace(pg_get_constraintdef(co.oid),' NOT VALID$','')) FROM pg_constraint co JOIN pg_class c ON c.oid=co.conrelid WHERE c.relnamespace='public'::regnamespace AND co.contype='c' AND ((c.relname='orders' AND co.conname='pickup_managed_order_shape') OR (c.relname='pickup_order_events' AND pg_get_constraintdef(co.oid) LIKE '%recipient_uid%') OR (c.relname='pickup_push_subscriptions' AND pg_get_constraintdef(co.oid) LIKE '%revoked_at%') OR (c.relname='pickup_push_outbox' AND (pg_get_constraintdef(co.oid) LIKE '%lease_until%' OR pg_get_constraintdef(co.oid) LIKE '%sent_at%'))) ORDER BY c.relname,co.conname"
 p pg8_reference -c "SELECT pg_get_triggerdef(oid)||';' FROM pg_trigger WHERE NOT tgisinternal AND tgname IN ('guard_pickup_order','guard_pickup_event','require_pickup_fact_event','guard_pickup_push_recipient','guard_pickup_subscription','pickup_shop_availability') ORDER BY tgname"
 # Restore archival event append-only and exact outbox/subscription write grants. Shop/menu UPDATE limited to necessary columns; test-only.
 cat <<'SQL'
REVOKE ALL ON public.pickup_order_events,public.pickup_push_outbox,public.pickup_push_subscriptions FROM service_role;
GRANT SELECT,INSERT ON public.pickup_order_events TO service_role;
GRANT SELECT,INSERT,UPDATE ON public.pickup_push_outbox,public.pickup_push_subscriptions TO service_role;
GRANT UPDATE(is_active,availability_override_until,availability_revision) ON public.shops TO service_role;
GRANT UPDATE(is_available) ON public.menu_items TO service_role;
SQL
 # Exact absent payment-method block: assert archive transaction boundaries; no historical foundation replay.
 test "$(head -n1 "$archive/20261101160331_pickup_payment_methods.sql.txt")" = 'begin;'
 test "$(tail -n1 "$archive/20261101160331_pickup_payment_methods.sql.txt")" = 'commit;'
 sed '1d;$d' "$archive/20261101160331_pickup_payment_methods.sql.txt"
 echo 'COMMIT;'
} > "$tmp/delta.sql"
# Strict catalog snapshot for rollback: no data exported, local synthetic schema only.
schema_hash(){
 docker exec "$name" pg_dump -U postgres -d "$1" --schema-only --schema=public | sed '/^\\restrict /d;/^\\unrestrict /d' | sha256sum | cut -d' ' -f1
}
before="$(schema_hash pg8_fenced)"
sed '$s/^COMMIT;$/ROLLBACK;/' "$tmp/delta.sql" | p pg8_fenced
test "$before" = "$(schema_hash pg8_fenced)"
test "$(fences pg8_fenced)" = 3
echo PG8_SCHEMA_DELTA_ROLLBACK_EXACT_PASS
p pg8_fenced < "$tmp/delta.sql"
p pg8_operational < "$tmp/delta.sql"
test "$(fences pg8_fenced)" = 3
test "$(fences pg8_operational)" = 0
for db in pg8_fenced pg8_operational; do
 p "$db" < "$here/pg7-verify-six.SYNTHETIC_ONLY.sql"
 test "$(p "$db" -c "SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ($expected,'merchant_set_pickup_payment_methods','pickup_payment_method_guard') AND NOT prosecdef AND has_function_privilege('service_role',oid,'EXECUTE') AND NOT has_function_privilege('anon',oid,'EXECUTE') AND NOT has_function_privilege('authenticated',oid,'EXECUTE') AND NOT EXISTS (SELECT 1 FROM aclexplode(coalesce(proacl,acldefault('f',proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')")" = 14
 test "$(p "$db" -c "SELECT count(*) FROM pg_constraint WHERE conname LIKE 'pg8_%'")" = 5
 test "$(p "$db" -c "SELECT count(*) FROM pg_trigger WHERE tgname IN ('guard_pickup_order','guard_pickup_event','require_pickup_fact_event','guard_pickup_push_recipient','guard_pickup_subscription','pickup_shop_availability','pickup_payment_method_before_insert') AND tgenabled='O'")" = 7
 test "$(p "$db" -c "SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relname IN ('orders','shops','menu_items','pickup_order_events','pickup_push_outbox','pickup_push_subscriptions') AND relrowsecurity")" = 6
 test "$(p "$db" -c "SELECT has_table_privilege('service_role','public.pickup_order_events','UPDATE') OR has_table_privilege('service_role','public.pickup_order_events','DELETE') OR has_table_privilege('service_role','public.pickup_push_outbox','DELETE')")" = f
 test "$(p "$db" -c "SELECT has_column_privilege('service_role','public.shops','owner_id','UPDATE') OR has_column_privilege('service_role','public.menu_items','price','UPDATE')")" = f
done
# Replay must now fail atomically without changing shape or fences.
after="$(schema_hash pg8_fenced)"
if p pg8_fenced < "$tmp/delta.sql" > "$tmp/second.log" 2>&1; then exit 1; fi
grep -q PG8_DELTA_COLLISION "$tmp/second.log"
test "$after" = "$(schema_hash pg8_fenced)"
echo PG8_DELTA_COLLISION_FENCES_PRIVILEGES_PASS
# Synthetic fixture ID/label substitution only, keep inherited assertions and expected prices unchanged.
adapt(){
 sed -e 's/my-kota-synthetic/stg-test-shop-mykota/g' \
     -e 's/shop-closed-synthetic/stg-test-shop-closed/g' \
     -e 's/shop-pending-synthetic/stg-test-shop-pending/g' \
     -e 's/kota-synthetic-25/stg-test-item-kota25/g' \
     -e 's/synthetic-merchant/stg-test-owner-merchant/g' \
     -e 's/Synthetic My-Kota/STAGING TEST My-Kota/g' \
     -e 's/Closed Fake Shop/STAGING TEST Closed Shop/g' \
     -e 's/Unapproved Fake Shop/STAGING TEST Pending Shop/g' \
     -e 's/  lat,lng,latitude,longitude/  latitude,longitude/' \
     -e "s/'approved',-26.0100,28.1900,$/'approved',/" \
     -e "s/'pending',-26.0100,28.1900,$/'pending',/" "$1"
}
adapt "$r34/fixtures.SYNTHETIC_ONLY.sql" >"$tmp/fixture.sql"
for db in pg8_fenced pg8_operational; do
 p "$db" < "$tmp/fixture.sql"
 p "$db" -c 'GRANT USAGE ON SCHEMA r34_fixture TO service_role'
done
# Test valid RPC as the service role; hard-off must remain even after routines are restored.
p pg8_fenced -c "SET ROLE service_role; SELECT public.merchant_set_pickup_payment_methods('stg-test-owner-merchant','stg-test-shop-mykota',ARRAY['cash'],NULL)" >/dev/null
if p pg8_fenced -c "SET ROLE service_role; SELECT public.pickup_create_order('synthetic-customer',repeat('a',64),r34_fixture.make_record('00000000-0000-4000-8000-000000008910'::uuid))" > "$tmp/hardoff.log" 2>&1; then exit 1; fi
grep -q L3_N8O_STAGING_PICKUP_WRITES_DISABLED "$tmp/hardoff.log"
test "$(fences pg8_fenced)" = 3
test "$(p pg8_fenced -c 'SELECT (SELECT count(*) FROM orders)+(SELECT count(*) FROM pickup_order_events)+(SELECT count(*) FROM pickup_push_outbox)')" = 0
echo PG8_FENCED_VALID_RPC_DENIED_ZERO_ROWS_PASS
# Completely separate fabricated operational DB, never had stage fences. No stage fence disabled.
for f in "$here/payment-pre-e2e.SYNTHETIC_ONLY.sql" "$r34/checkout-e2e.SYNTHETIC_ONLY.sql" "$here/payment-post-e2e.SYNTHETIC_ONLY.sql"; do
 { echo 'SET ROLE service_role;'; adapt "$f"; } | p pg8_operational
done
test "$(p pg8_operational -c 'SELECT count(*) FROM orders')" = 3
test "$(p pg8_operational -c 'SELECT count(*) FROM pickup_order_events')" = 8
test "$(p pg8_operational -c 'SELECT count(*) FROM pickup_push_outbox')" = 1
# Geography patch already reviewed; apply only exact source in independent fake db.
p pg8_operational < "$repo/supabase/drafts/pickup_geographic_parity_h2d1.sql"
# Stage's location field is NOT NULL and minimum length; the unchanged inherited
# geography test runs separately on original archive. A stage-shaped test
# preserves these constraints and adds valid-label/radius assertions.
p pg8_operational <<'SQL'
BEGIN;
DO $geo$
DECLARE label text; r jsonb; shop text:='stg-test-shop-mykota';
BEGIN
 BEGIN UPDATE public.shops SET location=NULL WHERE id=shop; RAISE EXCEPTION 'PG8_NULL_LOCATION_ACCEPTED';
 EXCEPTION WHEN not_null_violation THEN NULL; END;
 BEGIN UPDATE public.shops SET location='' WHERE id=shop; RAISE EXCEPTION 'PG8_EMPTY_LOCATION_ACCEPTED';
 EXCEPTION WHEN check_violation THEN NULL; END;
 FOREACH label IN ARRAY ARRAY['Cosmo City','Soweto','Pretoria','Tembisa'] LOOP
  UPDATE public.shops SET location=label WHERE id=shop;
  r:=public.pickup_create_order('synthetic-customer',repeat('c',64),r34_fixture.make_record(gen_random_uuid(),25,25,0,shop,(-26.0100+3.999/6371*180/pi())::numeric,28.1900));
  IF (r->'order'->>'total_price')::numeric IS DISTINCT FROM 25 THEN RAISE EXCEPTION 'PG8_STAGE_PRICE_CHANGED'; END IF;
  BEGIN PERFORM public.pickup_create_order('synthetic-customer',repeat('d',64),r34_fixture.make_record(gen_random_uuid(),25,25,0,shop,(-26.0100+4.001/6371*180/pi())::numeric,28.1900));
   RAISE EXCEPTION 'PG8_OUTSIDE_ACCEPTED';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%OUTSIDE_PICKUP_RADIUS%' THEN RAISE; END IF; END;
 END LOOP;
END $geo$;
ROLLBACK;
SQL
echo PG8_CANONICAL_COORDINATES_GEOGRAPHY_PASS
echo PG8_STAGE_SHAPE_OPERATIONAL_SERVICE_ROLE_LIFECYCLE_PASS
