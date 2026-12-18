#!/usr/bin/env bash
# NO HOSTED CONNECTION; fabricate only. This is not a migration or a restore of user data.
set -Eeuo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../../../.." && pwd)"
archive="$repo/supabase/recovered_applied_readonly"
name=localeats_pg7_$BASHPID
tmp="$(mktemp -d)"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
docker run -d --rm --name "$name" --network none --label localeats.pg7=synthetic -e POSTGRES_PASSWORD=synthetic_ci_only -e POSTGRES_DB=pg7_lab postgres:17-alpine >/dev/null
test "$(docker inspect -f '{{.HostConfig.NetworkMode}}' "$name")" = none
p(){ docker exec -i "$name" psql -X -v ON_ERROR_STOP=1 -qAt -U postgres -d "$1" "${@:2}"; }
ready=0
for i in $(seq 1 45); do
 if docker logs "$name" 2>&1 | grep -q 'PostgreSQL init process complete; ready for start up.' && p pg7_lab -c 'SELECT 1' 2>/dev/null | grep -qx 1; then ready=1; break; fi
 sleep 1
done
test "$ready" = 1
test "$(p pg7_lab -c "SELECT current_setting('server_version_num')::int / 10000")" = 17
p pg7_lab < "$here/../r34/baseline.SYNTHETIC_ONLY.sql"
# Independent minimal stage-shaped counterexample; not a clone of hosted schema.
p postgres -c 'CREATE DATABASE pg7_stage_shape TEMPLATE pg7_lab'
for f in 20261030111305_pickup_launch_foundation 20261031073608_pickup_zero_fee 20261031073645_merchant_availability 20261101160331_pickup_payment_methods; do
 p pg7_lab < "$archive/$f.sql.txt"
done
p pg7_lab < "$here/pg7-verify-six.SYNTHETIC_ONLY.sql"
echo PG7_SIX_ARCHIVED_ROUTINES_ACL_PASS
p pg7_stage_shape <<'SQL'
ALTER TABLE public.shops DROP COLUMN lat, DROP COLUMN lng;
ALTER TABLE public.shops ALTER COLUMN latitude TYPE double precision, ALTER COLUMN longitude TYPE double precision;
REVOKE UPDATE ON public.shops, public.menu_items FROM service_role;
ALTER TABLE public.orders ADD COLUMN delivery_type text, ADD COLUMN payment_status text, ADD COLUMN create_intent_hash text, ADD COLUMN revision bigint;
CREATE TABLE public.pickup_order_events (id uuid);
CREATE TABLE public.pickup_push_outbox (id uuid);
CREATE FUNCTION public.pg7_fixture_hard_off() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RAISE EXCEPTION 'PG7_FIXTURE_HARD_OFF'; END$$;
CREATE TRIGGER pg7_hard_off BEFORE INSERT OR UPDATE OR DELETE ON orders FOR EACH ROW EXECUTE FUNCTION pg7_fixture_hard_off();
CREATE TRIGGER pg7_hard_off BEFORE INSERT OR UPDATE OR DELETE ON pickup_order_events FOR EACH ROW EXECUTE FUNCTION pg7_fixture_hard_off();
CREATE TRIGGER pg7_hard_off BEFORE INSERT OR UPDATE OR DELETE ON pickup_push_outbox FOR EACH ROW EXECUTE FUNCTION pg7_fixture_hard_off();
SQL
reject(){
 if p pg7_stage_shape < "$archive/20261030111305_pickup_launch_foundation.sql.txt" >"$tmp/reject" 2>&1; then
   echo PG7_UNEXPECTED_REPLAY_SUCCESS; exit 1
 fi
 cat "$tmp/reject"
 grep -q "$1" "$tmp/reject"
}
reject PICKUP_SHOP_COORDINATE_SCHEMA_MISMATCH
# Shape-only thought experiment in the synthetic database: NOT a proposed hosted change.
p pg7_stage_shape -c 'ALTER TABLE public.shops ADD COLUMN lat double precision, ADD COLUMN lng double precision'
reject PICKUP_SERVICE_PRIVILEGES_REQUIRED
# Restore legacy fixture grants solely to expose the next collision.
p pg7_stage_shape -c 'GRANT UPDATE ON public.shops, public.menu_items TO service_role'
reject 'column "delivery_type" of relation "orders" already exists'
test "$(p pg7_stage_shape -c "SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('pickup_create_order','pickup_order_command','pickup_claim_push','pickup_push_sendable','pickup_finish_push','merchant_set_availability')")" = 0
test "$(p pg7_stage_shape -c "SELECT count(*) FROM pg_trigger WHERE tgname='pg7_hard_off' AND tgenabled='O'")" = 3
for tbl in orders pickup_order_events pickup_push_outbox; do
 if p pg7_stage_shape -c "INSERT INTO public.$tbl DEFAULT VALUES" >"$tmp/reject" 2>&1; then exit 1; fi
 grep -q PG7_FIXTURE_HARD_OFF "$tmp/reject"
done
echo PG7_STAGE_SHAPE_NONREPLAYABLE_FENCES_INTACT
