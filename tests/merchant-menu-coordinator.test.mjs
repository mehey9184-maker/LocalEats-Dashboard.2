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
 assert.match(app,/MerchantApi\.getMenuItems\(menuReadShopId,force\)/);
 assert.match(app,/onRetryMenu=\{\(\)=>void fetchAllMenuItems\(true\)\}/);
 assert.match(app,/window\.addEventListener\("merchant-menu-confirmed",refresh\)/);
 assert.match(editor,/selectMerchantMenuSnapshot\(/);
});

test("real App producer and Menu editor consumer agree for exact scoped IDs",async()=>{
 const {merchantMenuScope}=await import("../src/services/merchantMenuSnapshot.ts");
 const app=readFileSync("src/App.tsx","utf8");
 const editor=readFileSync("src/components/MenuManagement.tsx","utf8");
 const producer=app.match(/const menuReadScope=(.*);/)[1];
 const consumer=editor.match(/const selectedMenuScope=(.*);/)[1];
 const user={id:"owner:west"}, shopId="shop:01";
 const scopeFromApp=Function("user","merchantShopGate","menuReadShopId","merchantMenuScope","return "+producer)(user,{status:"ready"},shopId,merchantMenuScope);
 const scopeFromEditor=Function("user","selectedMenuShopId","merchantMenuScope","return "+consumer)(user,shopId,merchantMenuScope);
 assert.equal(scopeFromApp,scopeFromEditor,"the ready App snapshot must not remain in loading forever");
 assert.equal(selectMerchantMenuSnapshot(scopeFromEditor,{scope:scopeFromApp,state:"ready",items:rows}).state,"ready");
 assert.equal(selectMerchantMenuSnapshot(scopeFromEditor,{scope:scopeFromApp,state:"failed",items:rows}).state,"failed");
 assert.equal(selectMerchantMenuSnapshot(scopeFromEditor,{scope:JSON.stringify(["owner","west:shop:01"]),state:"ready",items:rows}).items.length,0);
 assert.equal(typeof merchantMenuScope,"function");
 assert.notEqual(merchantMenuScope("owner:west","shop"),merchantMenuScope("owner","west:shop"));
 assert.equal(merchantMenuScope(null,"shop"),null);
 assert.equal(merchantMenuScope("owner",null),null);
});
