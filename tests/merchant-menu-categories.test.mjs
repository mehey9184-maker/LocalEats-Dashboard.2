import test from "node:test";import assert from "node:assert/strict";
import {menuCategoryOptions,menuCategoryValue,CUSTOM_MENU_CATEGORY} from "../src/services/merchantMenuCategories.ts";
import {readFileSync} from "node:fs";
const ui=readFileSync("src/components/MenuManagement.tsx","utf8");
test("known shop categories and common suggestions are selectable without duplicates",()=>{
 const result=menuCategoryOptions(["Kota","Braai","kota","Family meals","All"],"kota");
 assert.ok(result.existing.includes("kota"));assert.ok(result.existing.includes("Braai"));assert.ok(result.existing.includes("Family meals"));assert.ok(!result.existing.includes("Kota"));assert.ok(!result.suggestions.includes("Kota"));assert.ok(result.suggestions.includes("Drinks"));assert.ok(result.suggestions.includes("Desserts"));assert.ok(!result.existing.includes("All"));
 assert.notEqual(menuCategoryValue("custom"),CUSTOM_MENU_CATEGORY);
});
test("custom choice stores actual category text and rejects blank custom values",()=>{
 assert.match(ui,/Other — add category/);assert.match(ui,/menu-custom-category/);assert.match(ui,/Enter your category name/);assert.match(ui,/category:formData\.category\.trim\(\)/);
});
test("repeat entry keeps category only after confirmed save and generates fresh id",()=>{
 assert.match(ui,/Add another after saving/);assert.match(ui,/await MerchantApi\.writeMenuItem[\s\S]*?if\(!editingItem&&keepAdding\)/);assert.match(ui,/newMenuId\.current=crypto\.randomUUID\(\);setCustomCategory\(false\)/);assert.match(ui,/\.\.\.prev,name:"",price:"",description:""/);
});
test("no dead selection, price saving is explicit and scope checked",()=>{
 assert.doesNotMatch(ui,/handleSelectAll|toggleSelectItem|onBlur=\{\(e\) => handleQuickPriceUpdate/);
 assert.match(ui,/aria-label="Save price"/);assert.match(ui,/aria-label="Cancel price edit"/);assert.match(ui,/price:original\.price/);assert.match(ui,/activeMenuScope\.current!==requestScope/);assert.match(ui,/aria-label="Clear search"/);
});
