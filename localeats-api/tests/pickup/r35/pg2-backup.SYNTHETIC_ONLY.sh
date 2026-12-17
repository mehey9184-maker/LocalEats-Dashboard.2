#!/usr/bin/env bash
# PG2: only the inherited synthetic source; no hosted connection, credentials or real backup.
set -Eeuo pipefail
umask 077
source_name="$1"
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../../../.." && pwd)"
[[ "$source_name" =~ ^localeats_pickup_r35_[0-9]+$ ]]
[[ "$(docker inspect -f '{{.HostConfig.NetworkMode}}' "$source_name")" == none ]]
[[ "$(docker inspect -f '{{index .Config.Labels "localeats.h2d1"}}' "$source_name")" == synthetic ]]
name="localeats_pg2_restore_$BASHPID"
tmp="$(mktemp -d)"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
docker run -d --name "$name" --rm --network none --label localeats.pg2=synthetic \
  -e POSTGRES_PASSWORD=isolated_pg2_only -e POSTGRES_DB=pg2_shape postgres:17-alpine >/dev/null
[[ "$(docker inspect -f '{{.HostConfig.NetworkMode}}' "$name")" == none ]]
ready=0
for retry in $(seq 1 45); do
 if docker logs "$name" 2>&1 | grep -q 'PostgreSQL init process complete; ready for start up.' &&
   docker exec "$name" psql -X -qAt -U postgres -d pg2_shape -c 'select 1' 2>/dev/null | grep -qx 1; then ready=1;break;fi
 sleep 1
done
[[ "$ready" == 1 ]]
sql(){ docker exec -i -e PGOPTIONS='-c timezone=UTC -c statement_timeout=30000' "$1" psql -X -qAt -v ON_ERROR_STOP=1 -U postgres -d "$2" -c "$3"; }
expect(){ local got;got="$(sql "$1" "$2" "$3")";[[ "$got" == "$4" ]] || { echo "PG2 assertion expected=$4 actual=$got" >&2;exit 1; }; }
reject(){ if sql "$1" "$2" "$3" >"$tmp/reject.out" 2>"$tmp/reject.err";then echo "PG2 unexpected success" >&2;exit 1;fi;grep -q "$4" "$tmp/reject.err"; }
expect "$source_name" pickup_r35_lab "select current_setting('server_version_num')::int/10000" 17
expect "$name" pg2_shape "select current_setting('server_version_num')::int/10000" 17
# Recreate minimal known coordinate mismatch, not a full staging clone.
docker exec -i "$name" psql -X -v ON_ERROR_STOP=1 -U postgres -d pg2_shape < "$here/../r34/baseline.SYNTHETIC_ONLY.sql" >"$tmp/shape.log"
sql "$name" pg2_shape "alter table public.shops drop column lat,drop column lng,alter column latitude type double precision,alter column longitude type double precision;" >/dev/null
expect "$name" pg2_shape "select count(*) from information_schema.columns where table_schema='public' and table_name='shops' and column_name in ('lat','lng')" 0
expect "$name" pg2_shape "select count(*) from information_schema.columns where table_schema='public' and table_name='shops' and column_name in ('latitude','longitude') and data_type='double precision'" 2
if docker exec -i "$name" psql -X -v ON_ERROR_STOP=1 -U postgres -d pg2_shape < "$repo/supabase/recovered_applied_readonly/20261030111305_pickup_launch_foundation.sql.txt" >"$tmp/shape-apply.log" 2>"$tmp/shape-apply.err";then echo PG2_UNEXPECTED_ARCHIVE_ACCEPTANCE;exit 1;fi
grep -q PICKUP_SHOP_COORDINATE_SCHEMA_MISMATCH "$tmp/shape-apply.err"
expect "$name" pg2_shape "select to_regclass('public.pickup_order_events') is null and to_regprocedure('public.pickup_create_order(text,text,jsonb)') is null" t
echo 'PG2_STAGE_SHAPE_COUNTEREXAMPLE_PASS absent_aliases=2 canonical_double_precision=2 archive_rejected_before_mutation=true'
# Full synthetic data and schema backup; independent container and independent database.
docker exec "$source_name" pg_dump -U postgres -d pickup_r35_lab -Fc > "$tmp/synthetic.dump"
test -s "$tmp/synthetic.dump"
sha256sum "$tmp/synthetic.dump" > "$tmp/checksum"
sha256sum -c "$tmp/checksum"
docker exec "$name" createdb -U postgres pg2_restore
expect "$name" pg2_restore "select count(*) from pg_tables where schemaname='public'" 0
# Full-database pg_dump uses the template's existing empty public schema (unlike filtered schema-only dump).
docker exec -i "$name" pg_restore -U postgres -d pg2_restore --exit-on-error --single-transaction < "$tmp/synthetic.dump"
sha256sum -c "$tmp/checksum"
# Deterministic all-table row count/digest, no row values in output. Compare all non-system schemas.
cat > "$tmp/fingerprint.sql" <<'SQL'
select format('select %L||''|''||count(*)||''|''||md5(coalesce(string_agg(to_jsonb(t)::text,E''\n'' order by to_jsonb(t)::text),'''')) from %I.%I t;',schemaname||'.'||tablename,schemaname,tablename)
from pg_tables where schemaname not in ('pg_catalog','information_schema') order by schemaname,tablename
\gexec
SQL
fingerprint(){ docker exec -i -e PGOPTIONS='-c timezone=UTC -c statement_timeout=30000' "$1" psql -X -qAt -v ON_ERROR_STOP=1 -U postgres -d "$2" < "$tmp/fingerprint.sql"; }
fingerprint "$source_name" pickup_r35_lab >"$tmp/source-data"
fingerprint "$name" pg2_restore >"$tmp/restored-data"
diff -u "$tmp/source-data" "$tmp/restored-data"
# Canonical schema-only dumps include grants, policies, triggers, constraints, indexes and functions.
# pg_dump's random session guard tokens are not schema; remove only those and version header comments.
schema(){ docker exec "$1" pg_dump -U postgres -d "$2" --schema-only | sed -E '/^\\(un)?restrict /d'; }
schema "$source_name" pickup_r35_lab >"$tmp/source-schema"
schema "$name" pg2_restore >"$tmp/restored-schema"
# PostgreSQL deparser flattens one binary AND group into its surrounding AND list after restore.
# Permit only these two exact deparsed representations, then compare every remaining schema byte.
# Validate the actual constraint on both sides, including invalid arrays and transaction rollback.
python3 - "$tmp/source-schema" "$tmp/restored-schema" <<'PY'
from pathlib import Path
import sys
src, dst = map(Path, sys.argv[1:])
old = "    ADD CONSTRAINT shops_pickup_payment_methods_valid CHECK (((pickup_payment_methods IS NULL) OR (((cardinality(pickup_payment_methods) >= 1) AND (cardinality(pickup_payment_methods) <= 2)) AND (array_ndims(pickup_payment_methods) = 1) AND (array_lower(pickup_payment_methods, 1) = 1) AND (array_position(pickup_payment_methods, NULL::text) IS NULL) AND (pickup_payment_methods <@ ARRAY['cash'::text, 'card_machine'::text]) AND ((cardinality(pickup_payment_methods) = 1) OR (pickup_payment_methods[1] <> pickup_payment_methods[2]))))) NOT VALID;"
new = "    ADD CONSTRAINT shops_pickup_payment_methods_valid CHECK (((pickup_payment_methods IS NULL) OR ((cardinality(pickup_payment_methods) >= 1) AND (cardinality(pickup_payment_methods) <= 2) AND (array_ndims(pickup_payment_methods) = 1) AND (array_lower(pickup_payment_methods, 1) = 1) AND (array_position(pickup_payment_methods, NULL::text) IS NULL) AND (pickup_payment_methods <@ ARRAY['cash'::text, 'card_machine'::text]) AND ((cardinality(pickup_payment_methods) = 1) OR (pickup_payment_methods[1] <> pickup_payment_methods[2]))))) NOT VALID;"
left, right = src.read_bytes(), dst.read_bytes()
old, new = old.encode(), new.encode()
assert left.count(old) == 1 and right.count(new) == 1, "unexpected payment constraint representation"
src.write_bytes(left.replace(old, new, 1))
PY
diff -u "$tmp/source-schema" "$tmp/restored-schema"
for target in "$source_name:pickup_r35_lab" "$name:pg2_restore"; do
 container="${target%:*}";db="${target#*:}"
 expect "$container" "$db" "select not convalidated from pg_constraint where conrelid='public.shops'::regclass and conname='shops_pickup_payment_methods_valid'" t
 for val in "ARRAY['cash']" "ARRAY['card_machine']" "ARRAY['cash','card_machine']" "NULL::text[]"; do
  sql "$container" "$db" "begin;update public.shops set pickup_payment_methods=$val where id='my-kota-synthetic';rollback" >/dev/null
 done
 for val in "ARRAY['cash','cash']" "ARRAY['cash','online_card']" "ARRAY[]::text[]" "ARRAY['cash',NULL::text]" "ARRAY[['cash','card_machine']]" "'[0:0]={cash}'::text[]"; do
  reject "$container" "$db" "begin;update public.shops set pickup_payment_methods=$val where id='my-kota-synthetic';rollback" shops_pickup_payment_methods_valid
 done
done
echo 'PG2_PAYMENT_CONSTRAINT_EQUIVALENCE_PASS exact_deparse_pair=matched valid_cases=4 invalid_cases=6 per_database=true'
expect "$name" pg2_restore "select rolbypassrls and not rolcanlogin from pg_roles where rolname='service_role'" t
expect "$name" pg2_restore "select count(*) from pg_roles where rolname in ('anon','authenticated') and not rolbypassrls and not rolcanlogin" 2
expect "$name" pg2_restore "select count(*) from (values ('anon'),('authenticated')) r(role) cross join (values ('public.orders'),('public.pickup_order_events'),('public.pickup_push_outbox')) t(tbl) where has_table_privilege(r.role,t.tbl,'SELECT,INSERT,UPDATE,DELETE')" 0
echo 'PG2_FULL_SYNTHETIC_RESTORE_PASS data_digest=equal schema_acl_rls_trigger_index_function=equal roles=reconstructed'
cat "$tmp/restored-data"
# Same committed authority, no cross-account replay, new mutation rolled back.
key='00000000-0000-4000-8000-000000009201'
create="select public.pickup_create_order('synthetic-customer',repeat('9',64),r34_fixture.make_record('$key'::uuid))"
expect "$name" pg2_restore "set role service_role;$create->>'replayed'" true
expect "$name" pg2_restore "select status||':'||payment_status||':'||revision from public.orders where idempotency_key='$key'" collected:paid:4
reject "$name" pg2_restore "set role service_role;select public.pickup_create_order('synthetic-customer-2',repeat('9',64),r34_fixture.make_record('$key'::uuid))" IDEMPOTENCY_CONFLICT
reject "$name" pg2_restore "set role anon;$create" 'permission denied'
rollback_key='00000000-0000-4000-8000-000000009299'
create_rollback="select public.pickup_create_order('synthetic-customer',repeat('8',64),r34_fixture.make_record('$rollback_key'::uuid))"
expect "$name" pg2_restore "begin;set local role service_role;$create_rollback->>'replayed';rollback" false
fingerprint "$name" pg2_restore > "$tmp/after-rollback"
diff -u "$tmp/source-data" "$tmp/after-rollback"
# Model stage's fail-closed trigger fence (not its actual deployed DDL).
sql "$name" pg2_restore "create function public.pg2_fixture_hard_off() returns trigger language plpgsql as 'begin raise exception ''PG2_FIXTURE_WRITES_DISABLED''; end';create trigger pg2_hard_off before insert or update or delete on public.orders for each row execute function public.pg2_fixture_hard_off();create trigger pg2_hard_off before insert or update or delete on public.pickup_order_events for each row execute function public.pg2_fixture_hard_off();create trigger pg2_hard_off before insert or update or delete on public.pickup_push_outbox for each row execute function public.pg2_fixture_hard_off();" >/dev/null
reject "$name" pg2_restore "set role service_role;$create_rollback" PG2_FIXTURE_WRITES_DISABLED
fingerprint "$name" pg2_restore >"$tmp/after-fence"
diff -u "$tmp/source-data" "$tmp/after-fence"
# Corrupt archive: a different empty DB must remain empty after rejected restore.
docker exec "$name" createdb -U postgres pg2_corrupt
head -c 16 "$tmp/synthetic.dump" > "$tmp/truncated.dump"
if docker exec -i "$name" pg_restore -U postgres -d pg2_corrupt --exit-on-error --single-transaction <"$tmp/truncated.dump" >"$tmp/corrupt.log" 2>&1;then echo PG2_CORRUPT_ARCHIVE_ACCEPTED;exit 1;fi
expect "$name" pg2_corrupt "select to_regclass('public.orders') is null" t
fingerprint "$source_name" pickup_r35_lab >"$tmp/source-final"
diff -u "$tmp/source-data" "$tmp/source-final"
echo 'PG2_ROLLBACK_AND_FAIL_CLOSED_PASS replay=true foreign=denied anon=denied transaction_rollback=exact hard_off=denied corrupt_restore=denied source_unchanged=true'
