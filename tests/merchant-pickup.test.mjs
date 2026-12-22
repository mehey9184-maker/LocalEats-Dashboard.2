import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {receiptText} from '../src/utils/receiptText.ts';
import {isPickupOrder,requireOwnedShop,pickupState,mapApiOrder,pickupCommand,pickupMutationsDisabled,pickupPaymentLabel} from '../src/services/merchantPickupPolicy.ts';
import {hasKnownOrderFulfillment,isOrderCollection,isOrderDelivery,orderFulfillmentLabel} from '../src/services/merchantFulfillmentPolicy.ts';
const order={id:'o',shop_id:'shop-string',delivery_type:'collection',status:'pending',payment_status:'unpaid',revision:0,total_price:25,items:[{name:'Meal',quantity:1,unit_price:25,line_total:25}]};

test('pickup item presentation uses server prices and keeps named kitchen instructions',()=>{
 const items=[{menu_item_id:'m',name:'Kota',quantity:2,unit_price:12.5,line_total:25,notes:'No atchar'}];
 const mapped=mapApiOrder({...order,items});
 assert.equal(mapped.items[0].price,12.5);
 assert.equal(mapped.items[0].notes,'No atchar');
 assert.equal(mapped.notes,'Kota (2 ×): No atchar');
 assert.throws(()=>mapApiOrder({...order,items:[{...items[0],unit_price:NaN}]}));
 for(const invalid of [undefined,null,'Meal',{},[]]) assert.throws(()=>mapApiOrder({...order,items:invalid}));
 assert.match(mapApiOrder({...order,items,notes:'Call at counter'}).notes,/Call at counter/);
});

test('receipt instructions remain literal text in generated HTML',()=>{
 assert.equal(receiptText('<img src=x onerror="alert(1)"> & no atchar'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; no atchar');
});
test('shop authority requires actual Firebase UID equality',()=>{
 assert.equal(requireOwnedShop({id:'s',owner_id:'u'},'u').id,'s');
 for(const uid of ['', 'other'])assert.throws(()=>requireOwnedShop({id:'s',owner_id:'u'},uid));
 assert.throws(()=>requireOwnedShop({id:'s'},'u'));
});
test('only persisted collection identifies pickup; historical unknown/delivery is not reclassified',()=>{
 assert.equal(isPickupOrder(order),true);assert.equal(isPickupOrder({order_type:'pickup'}),false);
 assert.equal(isPickupOrder({delivery_type:'delivery'}),false);
 const mapped=mapApiOrder({...order,status:'ready_for_pickup'});assert.equal(mapped.status,'ready');assert.equal(mapped.pickup_status,'ready_for_pickup');
 assert.throws(()=>mapApiOrder({...order,total_price:NaN}));
});

test('legacy delivery actions require an explicit persisted fulfillment type',()=>{
 const delivery={delivery_type:'delivery',order_type:'pickup',address:'Customer address'};
 const collection={delivery_type:'collection',order_type:'delivery',address:'Customer address'};
 assert.equal(isOrderDelivery(delivery),true);
 assert.equal(isOrderCollection(collection),true);
 assert.equal(hasKnownOrderFulfillment(delivery),true);
 assert.equal(hasKnownOrderFulfillment(collection),true);
 assert.equal(orderFulfillmentLabel(delivery),'Delivery');
 assert.equal(orderFulfillmentLabel(collection),'Collection');
 for(const delivery_type of [undefined,null,'pickup','unknown']){
  const order={delivery_type,order_type:'delivery',address:'looks like a delivery address',delivery_fee:5};
  assert.equal(isOrderDelivery(order),false);
  assert.equal(isOrderCollection(order),false);
  assert.equal(hasKnownOrderFulfillment(order),false);
  assert.equal(orderFulfillmentLabel(order),'Unavailable');
 }
 const workflow=readFileSync(new URL('../src/hooks/useOrderWorkflow.ts',import.meta.url),'utf8');
 const orders=readFileSync(new URL('../src/components/OrdersManagement.tsx',import.meta.url),'utf8');
 const sharedUtils=readFileSync(new URL('../src/utils.ts',import.meta.url),'utf8');
 assert.match(workflow,/if\(!hasKnownOrderFulfillment\(current\)\)/);
 assert.match(workflow,/if\(!isOrderDelivery\(orders\.find/);
 assert.match(orders,/Fulfillment type is unavailable/);
 assert.match(orders,/disabled=\{!isOrderDelivery\(order\) \|\| isLimitReached\}/);
 assert.match(sharedUtils,/order\?\.delivery_type === "delivery"/);
});

test('accept/ready commands preserve canonical status and concurrency contract',()=>{
 const accept=pickupCommand(order,'accept');assert.equal(accept.path,'accept');assert.equal(accept.body.expected_revision,0);
 assert.equal(pickupCommand({...order,status:'preparing',revision:1},'ready').path,'ready');
 assert.throws(()=>pickupCommand(order,'ready'));
 for(const status of ['cancelled','collected','unknown'])assert.throws(()=>pickupCommand({...order,status},'accept'));
 assert.throws(()=>pickupState({...order,payment_status:'paid'}));
});
test('independent payment and real handover required; no Collected-to-paid inference',()=>{
 const ready={...order,status:'ready_for_pickup',revision:2};
 assert.throws(()=>pickupCommand(ready,'collect',{handover_confirmed:true}));
 assert.equal(pickupCommand(ready,'confirm_payment',{payment_method:'card_machine'}).path,'payment-confirmation');
 assert.throws(()=>pickupCommand({...ready,payment_status:'paid'},'collect'));
 assert.equal(pickupCommand({...ready,payment_status:'paid'},'collect',{handover_confirmed:true}).path,'collect');
 assert.equal(pickupPaymentLabel({...ready,payment_method:'card_machine'}),'Unpaid · pay at shop');
 assert.equal(pickupPaymentLabel({...ready,payment_status:null}),'Payment status unavailable');
});
test('all pickup writes stop before transport and original entry is retained',()=>{
 let sent=false;assert.throws(()=>{pickupMutationsDisabled();sent=true;});assert.equal(sent,false);
 const service=readFileSync(new URL('../src/services/MerchantApi.ts',import.meta.url),'utf8');
 const start=service.indexOf('private static async sendPickupCommand');
 assert.ok(service.indexOf('pickupMutationsDisabled();',start)<service.indexOf('await fetch(',start));
 const entry=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');assert.match(entry,/import App from '.\/App.tsx'/);assert.doesNotMatch(entry,/PickupMerchantApp/);
 const workflow=readFileSync(new URL('../src/hooks/useOrderWorkflow.ts',import.meta.url),'utf8');assert.match(workflow,/Rider dispatch is available only for orders with persisted delivery_type=delivery/);
});

test('pickup rows with missing schema/state cannot be silently displayed as pending',()=>{
 assert.throws(()=>mapApiOrder({...order,revision:undefined}));
 assert.throws(()=>mapApiOrder({...order,status:'cancelled',payment_status:'paid'}));
});

test('command extras cannot override revision/identity and rejection needs a real reason',()=>{
 assert.throws(()=>pickupCommand(order,'accept',{expected_revision:99}));
 assert.throws(()=>pickupCommand(order,'reject'));
 assert.equal(pickupCommand(order,'reject',{reason:'Out of stock'}).body.expected_revision,0);
});
import {validateMerchantMenu,menuWritesUnavailable} from '../src/services/merchantMenuPolicy.ts';
test('authoritative menu rejects cross-shop and invalid prices, deduplicates real IDs',()=>{
 const item={id:'item',shop_id:'my-kota',name:'Kota',price:25,is_available:true};
 assert.deepEqual(validateMerchantMenu([item,item],'my-kota'),[item]);
 for(const row of [{...item,shop_id:'other'},{...item,price:NaN},{...item,price:-1}])assert.throws(()=>validateMerchantMenu([row],'my-kota'));
 assert.throws(()=>validateMerchantMenu([item,{...item,price:30}],'my-kota'));
 assert.equal(menuWritesUnavailable(),true);
});
test('historical payment method and completion never prove payment',()=>{
 for(const payment_method of ['online','card','cod','cash'])assert.equal(pickupPaymentLabel({payment_method,status:'completed'}),'Payment status unavailable');
 assert.equal(pickupPaymentLabel({payment_status:'paid',payment_method:'cash'}),'Paid');
 assert.equal(pickupPaymentLabel({payment_status:'unpaid',payment_method:'online'}),'Unpaid');
});

import {pickupAmountLabel} from '../src/services/merchantPickupPolicy.ts';
test('pickup payable display uses server total and fee without deriving tax or payment',()=>{
 const persisted={...order,total_price:25,service_fee:0,payment_method:'card_machine'};
 assert.equal(pickupAmountLabel(mapApiOrder(persisted)),'Pay at shop: R 25.00 · Pickup service fee: R 0.00');
 assert.equal(pickupAmountLabel({...persisted,total_price:50}),'Pay at shop: R 50.00 · Pickup service fee: R 0.00');
 assert.equal(pickupAmountLabel({...persisted,total_price:27.5,service_fee:2.5}),'Pay at shop: R 27.50 · Pickup service fee: R 2.50');
 assert.equal(pickupPaymentLabel(persisted),'Unpaid · pay at shop');
 assert.match(pickupAmountLabel({...persisted,service_fee:undefined}),/unavailable/);
 assert.throws(()=>pickupAmountLabel({...persisted,total_price:NaN}));
});
