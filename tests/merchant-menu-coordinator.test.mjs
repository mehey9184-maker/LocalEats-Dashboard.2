import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {selectMerchantMenuSnapshot} from "../src/services/merchantMenuSnapshot.ts";
const scope="owner:shop",rows=[{id:"meal",price:25}];
test("verified same-shop rows shared; failed or mismatched scopes never show another shop's rows",()=>{
 const snapshot={scope,state:"ready",items:rows};
 assert.equal(selectMerchantMenuSnapshot(scope,snapshot).items,rows);
 assert.deepEqual(selectMerchantMenuSnapshot("other:shop",snapshot).items,[]);
 assert.equal(selectMerchantMenuSnapshot("other:shop",snapshot).state,"loading");
 assert.deepEqual(selectMerchantMenuSnapshot(scope,{...snapshot,state:"failed"}).items,[]);
});
test("menu editor has no duplicate poll or catalog request; authoritative App owns coordinator",()=>{
 const editor=readFileSync("src/components/MenuManagement.tsx","utf8");
 const app=readFileSync("src/App.tsx","utf8");
 assert.doesNotMatch(editor,/MerchantApi\.getMenuItems\(|setInterval\(refresh,120_000\)/);
 assert.match(app,/MerchantApi\.getMenuItems\(/);
 assert.match(app,/window\.addEventListener\("merchant-menu-confirmed",refresh\)/);
 assert.match(editor,/selectMerchantMenuSnapshot\(/);
});
