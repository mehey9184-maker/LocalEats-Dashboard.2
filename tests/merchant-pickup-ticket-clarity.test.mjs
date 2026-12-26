import test from 'node:test';import assert from 'node:assert/strict';
import {ticketItemSummary,ticketDayLabel,isNamedTestShop,terminalOnMerchantDay} from '../src/services/merchantPickupPresentation.ts';
const shop={id:"shop-my-kota-ivory-park",name:"My-Kota · TEST SHOP"};
const order={id:"fixture-1",shop_id:shop.id,delivery_type:"collection",product_name:"Kota",items:[{name:"Kota",quantity:2,unit_price:25,line_total:50},{name:"Juice",quantity:1,unit_price:10,line_total:10}]};
test('show authoritative quantity on every pickup ticket, never invent one from product summary',()=>{
 assert.equal(ticketItemSummary(order),'2 × Kota · 1 × Juice');
 assert.equal(ticketItemSummary({...order,items:[{name:'Kota',quantity:0}]}),'Item details unavailable');
 assert.equal(ticketItemSummary({...order,items:undefined}),'Item details unavailable');
 assert.equal(ticketItemSummary({...order,delivery_type:'delivery'}),'Kota');
});
test('test label requires exact named test shop identity and matching order',()=>{
 assert.equal(isNamedTestShop(shop,order),true);
 assert.equal(isNamedTestShop({id:'other',name:shop.name},order),false);
 assert.equal(isNamedTestShop({...shop,name:'My-Kota'},order),false);
 assert.equal(isNamedTestShop(shop,{...order,shop_id:'other'}),false);
});
test('South African today and earlier dates are explicit, including midnight boundary',()=>{
 const now=Date.parse('2026-12-26T22:20:00Z');
 assert.equal(ticketDayLabel('2026-12-26T22:03:00Z',now),'Today');
 assert.equal(ticketDayLabel('2026-12-26T21:59:00Z',now),'Earlier');
 assert.equal(ticketDayLabel('invalid',now),null);
});
test('fulfilled means collected today in Johannesburg, not an earlier order creation date or cancelled',()=>{
 const now=Date.parse('2026-12-26T22:20:00Z');
 const o={status:'completed',delivery_type:'collection',pickup_status:'collected',payment_status:'paid',revision:4,created_at:'2026-12-26T21:40:00Z',updated_at:'2026-12-26T22:03:00Z'};
 assert.equal(terminalOnMerchantDay(o,now),true);
 assert.equal(terminalOnMerchantDay({...o,status:'cancelled',pickup_status:'cancelled'},now),false);
 assert.equal(terminalOnMerchantDay({...o,updated_at:undefined},now),false);
 assert.equal(terminalOnMerchantDay({...o,revision:undefined},now),false);
 assert.equal(terminalOnMerchantDay({...o,delivery_type:'delivery'},now),false);
});
