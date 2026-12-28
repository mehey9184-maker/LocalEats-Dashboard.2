import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {build} from "esbuild";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import * as wait from "../src/services/pickupNoShow.ts";

const bundle=await build({entryPoints:["src/components/MerchantAvailabilityNotice.tsx"],platform:"node",packages:"external",format:"cjs",bundle:true,write:false});
const mod={exports:{}};
new Function("require","exports","module",bundle.outputFiles[0].text)(createRequire(import.meta.url),mod.exports,mod);
const notice=(props)=>renderToStaticMarkup(React.createElement(mod.exports.MerchantAvailabilityNotice,props));
test("closed shop cannot promise to enable checkout when opening",()=>{
 const off=notice({orderingEnabled:false});
 assert.match(off,/Pickup ordering paused/);assert.match(off,/Open shop only/);assert.doesNotMatch(off,/Go online now/);
 assert.match(notice({orderingEnabled:true}),/Go online now/);
 assert.match(notice({}),/Pickup ordering paused/);
});
test("long unpaid waits use the last status timestamp in SAST, never invented payment or times",()=>{
 const now=Date.parse("2026-12-27T21:32:00Z");
 const row={status:"ready_for_pickup",payment_status:"unpaid",updated_at:"2026-12-22T18:31:00Z"};
 assert.match(wait.pickupWaitLabel(row,now),/22 Dec.*20:31 SAST/);
 assert.match(wait.pickupWaitLabel({...row,updated_at:now-12*60000},now),/12 min/);
 assert.equal(wait.pickupWaitLabel({...row,payment_status:"paid"},now),null);
 assert.equal(wait.pickupWaitLabel({...row,updated_at:"bad"},now),null);
 assert.equal(wait.pickupWaitLabel({...row,updated_at:now+3600000},now),null);
});
test("open shop still explains a checkout pause and never offers a second opening action",()=>{
 const off=notice({available:true,orderingEnabled:false});
 assert.match(off,/Open for browsing · Pickup ordering paused/);
 assert.doesNotMatch(off,/<button|Store closed/);
 assert.equal(notice({available:true,orderingEnabled:true}),"");
});
