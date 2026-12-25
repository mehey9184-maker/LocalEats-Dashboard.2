import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const marketing=readFileSync('src/components/Marketing.tsx','utf8');
const legal=readFileSync('src/components/LegalDocsModal.tsx','utf8');
test('More tools never fabricate food, location or readiness in generated drafts',()=>{
  assert.doesNotMatch(marketing,/"Kota Special"|"Township Store"|"WhatsApp Available"|"Best Kota & Township Meals"|Fresh hot Kotas|TO ORDER NOW|Prepared fresh to order/);
  assert.match(marketing,/No item selected|Browse the menu/);
  assert.match(marketing,/String\(i.id\) === customFeaturedItem/);
  assert.match(marketing,/value=\{item.id\}/);
});
test('Legal & Privacy is a truthful pickup draft, not legal acceptance or compliance proof',()=>{
  assert.match(legal,/Draft/);
  assert.match(legal,/South African attorney/);
  assert.match(legal,/Pickup only/i);
  assert.match(legal,/pay at (the )?shop/i);
  assert.doesNotMatch(legal,/POPIA Compliant|I Understand & Accept|privacy@localeatssa|99\.9%|do not sell|independent contractors|banking information for payouts/i);
});
