// Isolated test only: start the Firestore emulator for demo-localeats-security.
// Install @firebase/rules-unit-testing + firebase into a disposable tool prefix.
// FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 RULES_TEST_MODULE_ROOT=/tmp/le-rules-test node --test tests/firestore-security-emulator.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const host=process.env.FIRESTORE_EMULATOR_HOST;
assert.match(host??'', /^127\.0\.0\.1:\d+$/, 'only local emulator allowed');
const req=createRequire(resolve(process.env.RULES_TEST_MODULE_ROOT||'.','package.json'));
const {initializeTestEnvironment,assertSucceeds,assertFails}=req('@firebase/rules-unit-testing');
const {doc,collection,query,where,getDoc,getDocs,setDoc,updateDoc,deleteField}=req('firebase/firestore');
const rules=readFileSync(process.env.RULES_FILE||'firestore.rules','utf8');
const env=await initializeTestEnvironment({projectId:'demo-localeats-security',firestore:{rules,host:'127.0.0.1',port:Number(host.split(':')[1])}});
const db=uid=>env.authenticatedContext(uid).firestore();
const order=(uid,id='order')=>doc(db(uid),'orders',id);
const profile=(uid,id)=>doc(db(uid),'rider_profiles',id);
const message=(uid,id)=>doc(db(uid),'chat_messages',id);
const chat={order_id:'order',shop_id:18,user_id:'customer',sender_id:'18',sender_type:'shop',content:'hello'};
const seed=async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async ctx=>{
 const d=ctx.firestore();
 await Promise.all([
  setDoc(doc(d,'shops','18'),{owner_id:'merchant',allow_external_riders:false}),
  setDoc(doc(d,'orders','order'),{shop_id:18,user_id:'customer',rider_id:'rider',delivery_status:'finding_rider',total_price:30,subtotal:30,payment_method:'cash',status:'pending'}),
  setDoc(doc(d,'orders','optional'),{shop_id:18,user_id:'customer',delivery_status:'finding_rider',total_price:30,status:'pending'}),
  setDoc(doc(d,'rider_profiles','rider'),{id:'rider',phone:'fictional',current_latitude:1,current_longitude:2,rating:5}),
  setDoc(doc(d,'rider_profiles','other-rider'),{id:'other-rider',phone:'fictional'}),
 ]);
});};
test('F001 immutable order fields cannot be removed, modified or added',async()=>{
 await seed();
 await assertFails(updateDoc(order('merchant'),{total_price:deleteField()}));
 await assertFails(updateDoc(order('customer'),{payment_method:deleteField()}));
 await assertFails(updateDoc(order('merchant'),{user_id:'stranger'}));
 await assertFails(updateDoc(order('merchant','optional'),{subtotal:1}));
 await assertSucceeds(updateDoc(order('merchant','optional'),{status:'preparing'}));
});
test('F002 order pool does not expose customers to unrelated accounts',async()=>{
 await seed();
 await assertFails(getDoc(order('stranger')));
 await assertFails(getDocs(query(collection(db('stranger'),'orders'),where('delivery_status','==','finding_rider'))));
 await assertSucceeds(getDoc(order('merchant')));
 await assertSucceeds(getDoc(order('customer')));
 await assertSucceeds(getDoc(order('rider')));
 await assertSucceeds(getDoc(order('merchant','optional')));
 await assertSucceeds(getDocs(query(collection(db('merchant'),'orders'),where('shop_id','==',18))));
 await assertSucceeds(getDocs(query(collection(db('customer'),'orders'),where('user_id','==','customer'))));
 await assertSucceeds(getDocs(query(collection(db('rider'),'orders'),where('rider_id','==','rider'))));
});
test('F003 merchant cannot change or delete server-managed delivery state',async()=>{
 await seed();
 await assertFails(updateDoc(order('merchant'),{delivery_status:'delivered'}));
 await assertFails(updateDoc(order('merchant'),{delivery_status:deleteField()}));
 await assertSucceeds(updateDoc(order('merchant'),{status:'preparing'}));
});
test('F004 private rider profiles readable only by their owner; identities and ratings immutable',async()=>{
 await seed();
 await assertFails(getDoc(profile('stranger','rider')));
 await assertFails(getDocs(collection(db('merchant'),'rider_profiles')));
 await assertSucceeds(getDoc(profile('rider','rider')));
 await assertFails(updateDoc(profile('rider','rider'),{rating:deleteField()}));
 await assertFails(updateDoc(profile('rider','rider'),{id:'other-rider'}));
 await assertFails(setDoc(profile('stranger','unused-other-uid'),{id:'stranger'}));
 await assertSucceeds(updateDoc(profile('rider','rider'),{status:'online'}));
});
test('F005 chat attribution must match participants and canonical order',async()=>{
 await seed();
 await assertFails(setDoc(message('customer','forged'),chat));
 await assertFails(setDoc(message('rider','forged-rider'),chat));
 await assertFails(setDoc(message('merchant','fake-shop'),{...chat,sender_id:'19'}));
 await assertFails(setDoc(message('merchant','fake-account'),{...chat,user_id:'other'}));
 await assertFails(setDoc(message('merchant','fake-shop-id'),{...chat,shop_id:19}));
 await assertSucceeds(setDoc(message('merchant','valid-shop'),chat));
 await assertSucceeds(setDoc(message('customer','valid-customer'),{...chat,sender_id:'customer',sender_type:'customer'}));
 await assertSucceeds(setDoc(message('rider','valid-rider'),{...chat,sender_id:'rider',sender_type:'rider'}));
 await assertFails(setDoc(message('stranger','invalid'),{...chat,sender_id:'stranger',sender_type:'customer'}));
});
test.after(async()=>{await env.cleanup()});
