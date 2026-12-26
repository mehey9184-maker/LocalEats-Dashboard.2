import test from 'node:test';
import assert from 'node:assert/strict';
import * as presentation from '../src/services/merchantPickupPresentation.ts';
const ready={id:'abcdefgh-1234',delivery_type:'collection',status:'ready',pickup_status:'ready_for_pickup',payment_status:'unpaid',payment_method:'cash',total_price:85,revision:2};

test('payment method describes customer selection only while unpaid and actual method after confirmation',()=>{
 assert.equal(presentation.pickupPaymentMethodLabel(ready),'Customer chose: Cash');
 assert.equal(presentation.pickupPaymentMethodLabel({...ready,payment_method:'card_machine'}),'Customer chose: Card machine');
 assert.equal(presentation.pickupPaymentMethodLabel({...ready,payment_status:'paid',payment_method:'card_machine',revision:3}),'Paid by: Card machine');
 assert.equal(presentation.pickupPaymentMethodLabel({...ready,payment_method:'online'}),'Customer payment choice unavailable');
 assert.equal(presentation.pickupPaymentMethodLabel({...ready,payment_status:'paid',payment_method:null}),'Recorded payment method unavailable');
 assert.equal(presentation.pickupPaymentMethodLabel({...ready,delivery_type:'delivery'}),null);
});
test('confirmation names reference, authoritative amount and actual cash/card method; changed method is disclosed',()=>{
 const confirm=presentation.pickupPaymentConfirmationPrompt(ready,'cash',false);
 assert.match(confirm,/#abcdefgh/);assert.match(confirm,/R 85\.00/);assert.match(confirm,/Cash/);assert.doesNotMatch(confirm,/Customer chose/);
 const card=presentation.pickupPaymentConfirmationPrompt(ready,'card_machine',false);
 assert.match(card,/Card machine/);assert.match(card,/Customer chose Cash/);assert.match(card,/R 85\.00/);assert.match(card,/actually received payment/);
 assert.match(presentation.pickupPaymentConfirmationPrompt({...ready,payment_method:'card_machine'},'cash',true),/TEST SHOP/);
 assert.equal(presentation.pickupPaymentConfirmationPrompt({...ready,total_price:'85'},'cash',false),null);
 assert.equal(presentation.pickupPaymentConfirmationPrompt({...ready,total_price:-1},'cash',false),null);
 assert.equal(presentation.pickupPaymentConfirmationPrompt({...ready,payment_status:'paid'},'cash',false),null);
});
test('collection timestamp uses verified terminal pickup lifecycle, in SAST, without guessing for legacy or invalid records',()=>{
 const now=Date.parse('2026-12-26T22:20:00Z');
 const collected={...ready,status:'completed',pickup_status:'collected',payment_status:'paid',revision:4,created_at:'2026-12-26T21:40:00Z',updated_at:'2026-12-26T22:03:00Z'};
 assert.equal(presentation.pickupCollectionLabel(collected,now),'Collected: 27 Dec 2026, 00:03 SAST');
 assert.equal(presentation.pickupCollectionLabel({...collected,revision:3},now),null);
 assert.equal(presentation.pickupCollectionLabel({...collected,updated_at:'invalid'},now),null);
 assert.equal(presentation.pickupCollectionLabel({...collected,completed_at:'2026-12-26T21:59:00Z'},now),'Collected: 26 Dec 2026, 23:59 SAST');
 assert.equal(presentation.pickupCollectionLabel({...collected,updated_at:undefined},now),null);
 assert.equal(presentation.pickupCollectionLabel({...collected,pickup_status:'cancelled'},now),null);
});
