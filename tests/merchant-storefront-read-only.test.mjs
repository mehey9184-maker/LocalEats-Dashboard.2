import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const shop=readFileSync('src/components/ShopProfile.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
test('Storefront cannot mutate legacy records, upload or update location',()=>{
  assert.doesNotMatch(shop,/from ["'].*(?:firebase|supabase)["']|updateFirestoreShop|uploadImageToFirebaseStorage|localStorage|onLocationSelect=|getCurrentPosition|fetch\(/);
  assert.match(shop,/Read-only/);
  assert.match(shop,/Save Changes/);
  assert.match(shop,/type="button"\s+disabled\s+className=[^\n]+\n\s*>\s*Save Changes/);
  assert.doesNotMatch(shop,/Saved Successfully|Shop profile updated successfully|verified that/);
});
test('dashboard opening never writes legacy heartbeat or claims readiness from timestamp',()=>{
  assert.doesNotMatch(app,/Shop Live Heartbeat & Inactivity Tracker|\.update\(\{ updated_at: timeNow \}\)|verified that your online storefront is active and ready for orders/);
});
