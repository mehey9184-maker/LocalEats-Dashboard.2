#!/usr/bin/env bash
# Wrangler dev --local only, under separate loopback-only network namespace.
set -Eeuo pipefail
test "$(ip -o link show | wc -l)" = 1
test -z "$(ip route show default)"
test -z "${CLOUDFLARE_API_TOKEN:-}"
test -z "${SUPABASE_SERVICE_ROLE_KEY:-}"
test -z "${FIREBASE_SERVICE_ACCOUNT:-}"
wrangler="$1"
dir=tests/cloudflare
test -x "$wrangler"
pid=
first_pid=
cleanup(){ for p in "$pid" "$first_pid"; do if [[ -n "$p" ]]; then kill -- "-$p" 2>/dev/null || true; wait "$p" 2>/dev/null || true; fi; done; }
trap cleanup EXIT
start(){
 local config="$1" port="$2" log="$3"
 setsid "$wrangler" dev --local --ip 127.0.0.1 --port "$port" --config "$dir/$config" >"$log" 2>&1 &
 pid=$!
}
expect(){
 local path="$1" status="$2"; shift 2
 local actual
 actual="$(curl --noproxy '*' --max-time 5 -sS -o /tmp/pg7-response -w '%{http_code}' "$@" "http://127.0.0.1:$port$path")"
 test "$actual" = "$status" || { echo "PG7_EXPECTED=$status ACTUAL=$actual PATH=$path"; cat /tmp/pg7-response; return 1; }
}
wait_http(){
 for i in $(seq 1 35); do
  if curl --noproxy '*' --max-time 2 -sS -o /tmp/pg7-response "http://127.0.0.1:$port$1" 2>/dev/null; then return 0; fi
  kill -0 "$pid" 2>/dev/null || break
  sleep 1
 done
 return 1
}
port=8797
start pg7-control.json "$port" /tmp/pg7-control.log
if ! wait_http /probe; then cat /tmp/pg7-control.log; exit 1; fi
expect /probe 200
grep -q '"marker":"PG7_CONTROL"' /tmp/pg7-response
grep -q '"strict":true' /tmp/pg7-response
echo PG7_WORKER_EXPRESS_CONTROL_PASS
# A single isolated instance must enforce the original 1,200 all/min cap.
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
const started=Date.now();
// wait_http and expect each consumed one request.
for(let i=0;i<1198;i+=20){
 const n=Math.min(20,1198-i);
 const responses=await Promise.all(Array.from({length:n},()=>fetch('http://127.0.0.1:8797/probe')));
 for(const r of responses){assert.equal(r.status,200);await r.text();}
}
const denied=await fetch('http://127.0.0.1:8797/probe');
assert.equal(denied.status,429);
assert.equal((await denied.json()).code,'RATE_LIMITED');
assert.ok(Number(denied.headers.get('retry-after'))>0);
assert.ok(Date.now()-started<55000);
console.log('PG7_WORKER_CONTROL_1200_CAP_PASS');
JS
# A fresh separate workerd instance still admits a request while the first is exhausted.
# This diagnostic proves a process-local budget is NOT account-wide enforcement.
first_pid=$pid
port=8799
start pg7-control.json "$port" /tmp/pg7-control-second.log
if ! wait_http /probe; then cat /tmp/pg7-control-second.log; exit 1; fi
expect /probe 200
port=8797
expect /probe 429
echo PG7_CONTROL_INDEPENDENT_INSTANCE_LIMIT_SCOPE_PROVEN
cleanup; pid=; first_pid=
port=8798
start pg7-original.json "$port" /tmp/pg7-original.log
if ! wait_http /health; then
 cat /tmp/pg7-original.log
 echo PG7_ORIGINAL_WORKER_STARTUP_NOT_ACCEPTED
 exit 1
fi
expect /health 200
expect /health 403 -H 'Origin: https://untrusted.invalid'
expect /api/v1/orders 503 -X POST -H 'Content-Type: application/json' --data '{}'
grep -q PREVIEW_READ_ONLY /tmp/pg7-response
expect /api/v1/orders/quote 503 -X POST -H 'Content-Type: application/json' --data '{}'
expect /api/v1/notifications 503
expect /api/v1/notifications 503 -I
expect /api/v1/orders 503
expect /api/v1/merchant/orders 503
expect /api/v1/merchant/shop 401
expect /api/v1/merchant/shop 401 -H 'Authorization: Bearer invalid'
# Only fake tokens are sent; no Firebase credentials or provider access.
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
const started=Date.now();
const url='http://127.0.0.1:8798/api/v1/merchant/shop';
for(let i=0;i<600;i+=20){
 const n=Math.min(20,600-i);
 const responses=await Promise.all(Array.from({length:n},()=>fetch(url,{headers:{Authorization:'Bearer fb-pg7-synthetic-invalid'}})));
 for(const r of responses){assert.equal(r.status,401);await r.text();}
}
const denied=await fetch(url,{headers:{Authorization:'Bearer fb-pg7-synthetic-invalid'}});
assert.equal(denied.status,429);
assert.equal((await denied.json()).code,'RATE_LIMITED');
assert.ok(Number(denied.headers.get('retry-after'))>0);
assert.ok(Date.now()-started<55000);
const health=await fetch('http://127.0.0.1:8798/health');
assert.equal(health.status,200);
await health.text();
console.log('PG7_ORIGINAL_WORKER_AUTH_FAIL_CLOSED_600_CAP_PASS');
JS
echo PG7_ORIGINAL_WORKER_HEALTH_CORS_WRITE_FENCE_PASS
echo 'No Firebase credentials/provider access, distributed budget or hosted CPU claim.'
