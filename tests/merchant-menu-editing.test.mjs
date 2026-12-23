import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {menuWritesUnavailable} from "../src/services/merchantMenuPolicy.ts";
const ui=readFileSync("src/components/MenuManagement.tsx","utf8"),api=readFileSync("src/services/MerchantApi.ts","utf8");
test("editing defaults closed and only verified capability permits controls",()=>{assert.equal(menuWritesUnavailable(),true);assert.equal(menuWritesUnavailable({approval_status:"approved",menu_editing_enabled:true}),false);assert.equal(menuWritesUnavailable({approval_status:"pending",menu_editing_enabled:true}),true);});
test("menu saves use authoritative API only and no legacy Firebase/database write",()=>{assert.match(ui,/await MerchantApi.writeMenuItem/);assert.doesNotMatch(ui,/supabase\.from\("menu_items"\)|createFirestoreMenuItem|updateFirestoreMenuItem/);assert.match(api,/\/api\/v1\/merchant\/menu\/item/);assert.match(api,/validateMerchantMenu/);});
test("unsupported controls are disabled and item creation has a stable ID",()=>{assert.match(ui,/newMenuId\.current=crypto.randomUUID\(\)/);assert.match(ui,/Photo changes are unavailable/);assert.match(ui,/Existing stock:/);assert.match(ui,/Existing dietary information/);assert.doesNotMatch(ui,/id="unlimitedStock"/);});
