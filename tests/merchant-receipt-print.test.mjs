import test from "node:test";
import assert from "node:assert/strict";
import {buildReceiptDocument,printReceiptDocument} from "../src/utils/receiptDocument.ts";
const order={id:"ONE",customer_name:"Guest",product_name:"Kota",total_price:25,created_at:"2026-12-24"};
const render=(orders,format,bulk=false)=>buildReceiptDocument(orders,format,true,bulk,()=>[],()=>false);
test("both print widths and batch order boundaries preserve receipt display",()=>{
 assert.match(render([order],"58mm"),/size: 58mm auto/);
 const batch=render([order,{...order,id:"TWO"}],"80mm",true);
 assert.match(batch,/size: 80mm auto/);
 assert.equal((batch.match(/GRAND TOTAL/g)||[]).length,2);
 assert.equal((batch.match(/class="page-break"/g)||[]).length,1);
 assert.match(batch,/Order ID: #LE-ONE/);
 assert.match(batch,/Order ID: #LE-TWO/);
});
test("sandbox still disables scripts; iframe is removed even if document unavailable",()=>{
 let removed=0,sandbox="";
 const iframe={style:{},contentWindow:{},setAttribute(k,v){sandbox=v},remove(){removed++}};
 const page={createElement:()=>iframe,body:{appendChild(){}}};
 assert.throws(()=>printReceiptDocument("receipt",page),/not available/);
 assert.equal(removed,1);
 assert.equal(sandbox,"allow-same-origin allow-modals");
});
