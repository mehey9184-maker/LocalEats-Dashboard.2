#!/usr/bin/env bash
# Loopback ONLY; no deployment, real provider credentials, or egress.
set -Eeuo pipefail
test "$(ip -o link show | wc -l)" = 1
test -z "$(ip route show default)"
test -z "${CLOUDFLARE_API_TOKEN:-}${SUPABASE_SERVICE_ROLE_KEY:-}${FIREBASE_PRIVATE_KEY:-}"
wrangler="$1"
test -x "$wrangler"
tmp="$(mktemp -d)"; pid=
cleanup(){ local status=$?; if [[ "$status" != 0 ]]; then tail -n 100 "$tmp/wrangler.log" || true; fi; if [[ -n "$pid" ]]; then kill -- "-$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi; rm -rf "$tmp"; }
trap cleanup EXIT
start(){
 setsid "$wrangler" dev --local --ip 127.0.0.1 --port 8796 --persist-to "$tmp/store" -c tests/cloudflare/lean-mux.SYNTHETIC_ONLY.json -c tests/cloudflare/lean-a.SYNTHETIC_ONLY.json -c tests/cloudflare/lean-b.SYNTHETIC_ONLY.json >"$tmp/wrangler.log" 2>&1 &
 pid=$!
 for i in $(seq 1 50); do
  if curl --noproxy '*' --max-time 2 -fsS http://127.0.0.1:8796/ready >/dev/null 2>&1; then return 0; fi
  kill -0 "$pid" 2>/dev/null || break
  sleep 1
 done
 cat "$tmp/wrangler.log"; return 1
}
start
node --input-type=module <<'JS'
import assert from "node:assert/strict";
const start=Date.now(),base="http://127.0.0.1:8796";
let charged=0;
async function hit(i,path,token,method="GET",headers={},count=true){
 if(count)charged++;
 const r=await fetch(base+"/"+(i%2?"a":"b")+path,{method,headers:{...(token?{Authorization:"Bearer fb-"+token}:{}),...headers},signal:AbortSignal.timeout(6000)});
 const body=method==="OPTIONS"?null:await r.json();
 return {status:r.status,body,retry:r.headers.get("Retry-After"),cache:r.headers.get("Cache-Control")};
}
const batch=async(n,fn)=>{const out=[];for(let i=0;i<n;i+=16)out.push(...await Promise.all(Array.from({length:Math.min(16,n-i)},(_,j)=>fn(i+j))));return out};
function expect(x,status,code){assert.equal(x.status,status,JSON.stringify(x.body));if(code)assert.equal(x.body.code,code);if(status===429){assert.ok(Number(x.retry)>0);assert.equal(x.cache,"no-store");}}
expect(await hit(0,"/health"),200);expect(await hit(1,"/health"),200);
expect(await hit(0,"/health",null,"GET",{Origin:"https://untrusted.invalid"},false),403);
expect(await hit(0,"/health",null,"GET",{Origin:"https://www.localeatssa.co.za"},false),403);
expect(await hit(1,"/api/v1/orders",null,"OPTIONS",{Origin:"https://lean-preview.invalid","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"authorization,content-type"},false),204);
for(const [p,m] of [["/api/v1/orders","POST"],["/api/v1/orders/quote","POST"],["/api/v1/notifications","GET"]])expect(await hit(0,p,"merchant",m),503,"PREVIEW_READ_ONLY");
const owner=await batch(240,i=>hit(i,"/api/v1/merchant/shop",i%2?"alias":"merchant"));
owner.forEach(x=>{expect(x,200);assert.equal(x.body.shop.owner_id,"merchant");});
expect(await hit(1,"/api/v1/merchant/shop","alias","GET",{"X-UID":"other"}),429,"RATE_LIMITED");
expect(await hit(0,"/api/v1/merchant/shop","other","GET",{"X-UID":"merchant"}),404);
console.log("LEAN_WORKER_SHARED_ACTOR_CAP_AND_OWNERSHIP_PASS 240 approved, alias/forged actor denied");
const invalid=await batch(358,i=>hit(i,"/api/v1/merchant/shop","revoked"));
invalid.forEach(x=>expect(x,401));
// 240 valid + 1 actor limited + 1 other + 358 revoked = 600 Firebase verifications.
expect(await hit(1,"/api/v1/merchant/shop","revoked"),429,"RATE_LIMITED");
console.log("LEAN_WORKER_SHARED_AUTH_CAP_PASS 600 combined verifications");
const n=1200-charged;assert.ok(n>0);
(await batch(n,i=>hit(i,"/health"))).forEach(x=>expect(x,200));
expect(await hit(0,"/health"),429,"RATE_LIMITED");expect(await hit(1,"/health"),429,"RATE_LIMITED");
assert.ok(Date.now()-start<55000,"single window test did not finish before expiry");
console.log("LEAN_WORKER_SHARED_ALL_CAP_PASS 1200 admitted 2 denied across independent workers");
JS
echo "LEAN_LOCAL_WORKER_TEST_ONLY no real providers, no external calls, no hosted deployment"
