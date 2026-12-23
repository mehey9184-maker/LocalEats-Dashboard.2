import test from "node:test";
import assert from "node:assert/strict";
import {createOverviewCache} from "../lib/adminOverviewCache.js";
test("two scoped periods, coalescing, TTL, force, local invalidation and owner changes",async()=>{
 let now=0,reads=0;
 const cache=createOverviewCache<number>(30_000,()=>now);
 const load=async()=>++reads;
 const trio=await Promise.all([cache.read("owner",7,false,load),cache.read("owner",7,false,load),cache.read("owner",7,false,load)]);
 assert.deepEqual(trio,[1,1,1]);assert.equal(reads,1);
 assert.equal(await cache.read("owner",30,false,load),2);
 assert.equal(await cache.read("owner",7,false,load),1);
 assert.equal(await cache.read("owner",7,true,load),3);
 now=30_001;assert.equal(await cache.read("owner",7,false,load),4);
 cache.invalidate();assert.equal(await cache.read("owner",7,false,load),5);
 assert.equal(await cache.read("new-owner",7,false,load),6);
 assert.equal(await cache.read("owner",7,false,load),7);
});
test("invalidated in-flight result cannot re-populate cache, provider errors never cached or replace truth",async()=>{
 let now=0;const cache=createOverviewCache<number>(30_000,()=>now);
 let resolveOld:(v:number)=>void=()=>{};
 const pending=cache.read("owner",7,false,()=>new Promise<number>(r=>{resolveOld=r}));
 await Promise.resolve();cache.invalidate();
 assert.equal(await cache.read("owner",7,false,async()=>2),2);resolveOld(1);assert.equal(await pending,1);
 assert.equal(await cache.read("owner",7,false,async()=>3),2);
 now=30_001;await assert.rejects(cache.read("owner",7,false,async()=>{throw Error("unavailable")}),/unavailable/);
 assert.equal(await cache.read("owner",7,false,async()=>4),4);
});
test("clock rollback and Johannesburg midnight invalidate even a fresh snapshot",async()=>{
 let now=Date.parse("2026-12-23T21:59:58Z"),n=0;const cache=createOverviewCache<number>(30_000,()=>now);
 assert.equal(await cache.read("owner",7,false,async()=>++n),1);
 now+=3000;assert.equal(await cache.read("owner",7,false,async()=>++n),2);
 now-=1000;assert.equal(await cache.read("owner",7,false,async()=>++n),3);
});
