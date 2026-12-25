import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {receiptText} from '../src/utils/receiptText.ts';
import {buildReceiptDocument,printReceiptDocument} from '../src/utils/receiptDocument.ts';

const source=readFileSync(new URL('../src/components/OrdersManagement.tsx',import.meta.url),'utf8');
// Test the actual shared implementation delegated to by both component handlers.
function captureReceipts(order, bulk) {
  assert.match(source,/printReceiptDocument\(buildReceiptDocument\(\[order\]/);
  assert.match(source,/printReceiptDocument\(buildReceiptDocument\(ordersToPrint/);
  let markup='',sandbox='';
  const doc={write(value){markup=value},close(){}};
  const iframe={style:{},contentWindow:{document:doc},setAttribute(name,value){if(name==='sandbox')sandbox=value},remove(){}};
  const page={createElement:()=>iframe,body:{appendChild(){}}};
  const previousTimeout=globalThis.setTimeout;
  try{
    globalThis.setTimeout=()=>0;
    printReceiptDocument(buildReceiptDocument([order],bulk?'58mm':'80mm',true,bulk,items=>items??[],()=>true),page);
  }finally{globalThis.setTimeout=previousTimeout;}
  return {markup,sandbox};
}

for(const bulk of [false,true]){
  test(`${bulk?'batch':'single'} receipt encodes every stored customer and item text and disables iframe scripts`,()=>{
    const payload='<img src=x onerror="window.parent.test=1"> & <script>bad()</script>';
    const order={id:payload,customer_name:payload,phone:payload,address:payload,city:payload,
      notes:payload,product_name:payload,items:[{name:payload,notes:payload,quantity:payload,price:25}],
      total_price:25,created_at:'2026-12-01T12:00:00Z'};
    for(const items of [order.items,[]]){
      const {markup,sandbox}=captureReceipts({...order,items},bulk);
      assert.ok(markup.includes(receiptText(payload)), 'literal escaped customer text is preserved');
      assert.ok(!markup.includes(payload),'no markup injection');
      assert.doesNotMatch(markup,/<(?:img|script)\b/i);
      assert.match(markup,/R25\.00/);
      assert.ok(sandbox.includes('allow-same-origin'),'parent may access print iframe');
      assert.ok(sandbox.includes('allow-modals'),'printing remains allowed');
      assert.doesNotMatch(sandbox,/\ballow-scripts\b/,'iframe scripts stay disabled');
    }
  });
}
test('verified print scope is tied to Firebase shop ownership and revoked before any logout await',()=>{
  const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
  assert.match(app,/const printMerchantUid = [\s\S]{0,420}merchantShopGate\.status === "ready"[\s\S]{0,300}currentShop\.owner_id === user\?\.id/);
  assert.match(app,/printSessionRef\.current === session && !controller\.signal\.aborted[\s\S]{0,150}firebaseAuth\.currentUser === printAuthUser/);
  assert.match(app,/const invalidatePrintSession = useCallback\(\(\) => \{[\s\S]{0,350}previous\?\.invalidate\(\);[\s\S]{0,100}setFailedPrints\(\[\]\)/);
  for(const handler of ['handleSignOut','handleForceLogout']){
    const start=app.indexOf(`const ${handler} =`);
    assert.ok(start>0);
    const body=app.slice(start,start+350);
    assert.ok(body.indexOf('invalidatePrintSession();')>=0);
    assert.ok(body.indexOf('await')===-1||body.indexOf('invalidatePrintSession();')<body.indexOf('await'));
  }
  assert.match(app,/getFailedPrint\(selectedJob\.id, session\)/);
  assert.match(app,/deleteFailedPrint\(job\.id, session\)/);
  assert.match(app,/const canContinue=\(\)=>session\.isCurrent\(\)&&findVerifiedPrintRow\(order.id\)===order/);
  assert.match(app,/printViaBluetooth\(bytes, canContinue\)/);
  assert.match(app,/printViaUSB\(bytes, canContinue\)/);
  assert.match(app,/key=\{orderReadScope \?\? "unverified"\}/);
  assert.doesNotMatch(app,/getFailedPrints\(\)/);
});
