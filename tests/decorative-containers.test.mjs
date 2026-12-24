import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("src/components/MenuManagement.tsx keeps static content without the redundant frame", () => {
  const source = readFileSync(new URL("../src/components/MenuManagement.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("gap-4 px-1 py-2"));
  assert.ok(!source.includes("gap-4 bg-surface-container-lowest p-6 rounded-le-surface border border-outline-variant/15 shadow-xs"));
});

test("src/components/Marketing.tsx keeps static content without the redundant frame", () => {
  const source = readFileSync(new URL("../src/components/Marketing.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("text-xs leading-5 text-on-surface-variant"));
  assert.ok(!source.includes("rounded-xl bg-surface-container-low p-3 text-xs text-on-surface-variant"));
});

test("src/components/MerchantSubscriptionPlans.tsx keeps static content without the redundant frame", () => {
  const source = readFileSync(new URL("../src/components/MerchantSubscriptionPlans.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("text-xs text-on-surface-variant leading-5"));
  assert.ok(!source.includes("rounded-xl border border-outline-variant/15 p-3 text-xs text-on-surface-variant leading-5"));
});
