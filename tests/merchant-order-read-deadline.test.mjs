import test from 'node:test';
import assert from 'node:assert/strict';
import {createMerchantOrderReadCoordinator} from '../src/services/merchantOrderRecovery.ts';
const defer=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});return {resolve,reject,promise}};
const scope='merchant:shop';
test('never-settling read releases single-flight on deadline and genuine Retry can succeed', {timeout:500},async()=>{
 const reader=createMerchantOrderReadCoordinator({timeoutMs:20});reader.activate(scope);const old=defer();let signal,calls=0;
 const first=reader.refresh(scope,(s)=>{signal=s;calls++;return old.promise});
 assert.equal(reader.refresh(scope,()=>{throw Error('duplicate')}),first);
 const failed=await first;assert.equal(failed.kind,'failed');assert.match(String(failed.error),/timed out/i);assert.equal(signal.aborted,true);assert.equal(calls,1);
 const recovered=await reader.refresh(scope,async()=>[{id:'verified-retry'}]);assert.equal(recovered.kind,'fresh');assert.equal(reader.isCurrent(scope,recovered),true);assert.equal(reader.isCurrent(scope,failed),false);
 old.resolve([{id:'late-old'}]);await Promise.resolve();assert.equal(reader.isCurrent(scope,recovered),true);
});
test('scope switch immediately aborts and releases even a permanently hung read, no late state may apply', {timeout:500},async()=>{
 const reader=createMerchantOrderReadCoordinator({timeoutMs:10000});reader.activate(scope);let signal;const old=reader.refresh(scope,s=>{signal=s;return new Promise(()=>{})});await Promise.resolve();reader.activate('merchant:other-shop');
 assert.equal(signal.aborted,true);assert.equal((await old).kind,'stale');const next=await reader.refresh('merchant:other-shop',async()=>[{id:'other'}]);assert.equal(reader.isCurrent('merchant:other-shop',next),true);
 reader.activate(scope);assert.equal(reader.isCurrent('merchant:other-shop',next),false);
});
test('deferred operation never starts after immediate context invalidation; settled result cannot supersede a newer attempt', {timeout:500},async()=>{
 const reader=createMerchantOrderReadCoordinator({timeoutMs:20});reader.activate(scope);let invoked=false;const old=reader.refresh(scope,async()=>{invoked=true;return []});reader.activate(null);assert.equal((await old).kind,'stale');assert.equal(invoked,false);
 reader.activate(scope);const first=await reader.refresh(scope,async()=>[]);assert.equal(reader.isCurrent(scope,first),true);
 const next=reader.refresh(scope,async()=>[{id:'new'}]);assert.equal(reader.isCurrent(scope,first),false);const current=await next;assert.equal(reader.isCurrent(scope,current),true);
});

test('confirmed action invalidates an earlier snapshot in the SAME scope; a stale caller cannot invalidate a replacement shop', {timeout:500},async()=>{
 const reader=createMerchantOrderReadCoordinator({timeoutMs:10000});reader.activate(scope);
 const held=defer();let signal;const earlier=reader.refresh(scope,s=>{signal=s;return held.promise;});await Promise.resolve();
 assert.equal(reader.invalidate(scope),true);assert.equal(signal.aborted,true);assert.equal((await earlier).kind,'stale');
 const confirmed=await reader.refresh(scope,async()=>[{id:'same-order',revision:2}]);assert.equal(confirmed.kind,'fresh');assert.equal(reader.isCurrent(scope,confirmed),true);
 held.resolve([{id:'same-order',revision:1}]);await Promise.resolve();assert.equal(reader.isCurrent(scope,confirmed),true);
 reader.activate('merchant:replacement');const replacement=await reader.refresh('merchant:replacement',async()=>[{id:'different'}]);
 assert.equal(reader.invalidate(scope),false);assert.equal(reader.isCurrent('merchant:replacement',replacement),true);
});
