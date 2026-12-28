// Optional extension to checkout-compat-disposable. The only HTTP target is the
// parent test's ephemeral Express process. No hosted credentials or app config.
import assert from 'node:assert/strict';
import path from 'node:path';
import {createRequire} from 'node:module';

const customerView = `
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {CheckoutScreen} from './src/screens/CheckoutScreen';
import {attachCartUnits} from './src/services/pickupCartRules';
import {PickupTrackingScreen} from './src/screens/PickupTrackingScreen';
import {OrderHistoryScreen} from './src/screens/OrderHistoryScreen';
import {customerPickupApi as api} from './src/services/customerPickup';
const shop={id:SHOP,name:'Fixture kitchen',address:'Tembisa',distance:0};
const uid='fixture-customer', noop=()=>{};
const common={signedIn:true,shops:[shop],error:false,refreshing:false};
function Journey(){
 const [cart,setCart]=useState(()=>attachCartUnits([],[{id:'fixture-meal',name:'Fixture meal',shopId:SHOP,price:35,quantity:2}]));
 window.basketSize=cart.length;
 const [rows,setRows]=useState(null),[history,setHistory]=useState(false);
 const [hidden,hide]=useState('');
 window.refresh=async (finished=false)=>{
   const data=finished?await api.orders():await api.activePickups();
   setRows(data.orders);
   setHistory(finished);
   return data.orders.map(o=>[o.id,o.status,o.payment_status]);
 };
 if(history)return <OrderHistoryScreen {...common} orders={rows} readOrder={api.order}/>;
 if(rows)return <PickupTrackingScreen {...common} orders={rows} hasPendingCancellation={()=>false}
   changesEnabled={true} isReadyAcknowledged={id=>id===hidden} onReadyReminder={id=>hide(id)}/>;
 return <CheckoutScreen shops={[shop]} cart={cart} setCart={setCart}
   session={{user:{id:uid}}} userProfile={{id:uid,fullName:'Fixture customer',phone:'0712345678'}}
   isOnline={true} userLocation={{lat:-26,lng:28}} triggerHaptic={noop}
   setCurrentScreen={screen=>{
     if(screen!=='order-tracking')throw Error('Expected tracking after recovery');
     window.refresh();
   }} setNotification={noop} onBack={noop} onConfirm={()=>window.refresh()}/>;
}
createRoot(document.getElementById('root')).render(<Journey/>);`;

const merchantView = `
import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {MerchantApi} from './src/services/MerchantApi';
import {PickupOrderActions} from './src/components/PickupOrderActions';
import {OrderReadFreshContext} from './src/services/merchantOrderReadContext';
function Inbox(){
 const [row,setRow]=useState(null);
 useEffect(()=>{
  const refresh=async()=>{
   const rows=await MerchantApi.getOrders(new AbortController().signal,()=>true);
   const current=rows.find(o=>o.id===window.ticket && o.shop_id===SHOP);
   if(!current)throw Error('Order missing from verified shop');
   setRow(current);
  };
  window.refresh=refresh;
  window.addEventListener('merchant-pickup-order-confirmed',refresh);
  return ()=>window.removeEventListener('merchant-pickup-order-confirmed',refresh);
 },[]);
 if(!row)return null;
 return <OrderReadFreshContext.Provider value={true}>
  <PickupOrderActions order={row}/>
 </OrderReadFreshContext.Provider>;
}
createRoot(document.getElementById('root')).render(<Inbox/>);`;

export async function runPickupBrowser({base,root,customerPath,pilotShop,setup}){
 assert.equal(process.env.PICKUP_TEST_ISOLATED,'1');
 assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
 const customerRoot=path.resolve(path.dirname(customerPath),'../..');
 const require=createRequire(customerPath);
 const {chromium}=require('playwright');
 const {build}=require('esbuild');
 const errors=[],requests=[],dialogs=[];
 let dropPayment=false,dropCreate=false;
 const paymentCommands=[];
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--disable-dev-shm-usage']});
 const oldOrigin=process.env.MERCHANT_DASHBOARD_ORIGIN;
 process.env.MERCHANT_DASHBOARD_ORIGIN=base;
 async function mount(role,resolveDir,contents){
  const bundle=await build({
   stdin:{contents,resolveDir,loader:'tsx'},bundle:true,write:false,platform:'browser',jsx:'automatic',
   define:{'import.meta.env':JSON.stringify({VITE_LOCALEATS_API_URL:base,VITE_PICKUP_ORDERING_ENABLED:'true'}),SHOP:JSON.stringify(pilotShop)},
   plugins:[{name:'synthetic-identity',setup(b){
    b.onResolve({filter:/^\.\.?\/(lib\/)?firebase$/},()=>({path:'identity',namespace:'local'}));
    b.onLoad({filter:/.*/,namespace:'local'},()=>({contents:
     "export const auth={currentUser:{uid:'fixture-"+role+"',isAnonymous:false,getIdToken:async()=>'fixture-"+role+"'}};"
    }));
   }}],
  });
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',async d=>{
   dialogs.push(d.message());
   if(d.type()==='prompt')await d.accept('Fixture kitchen closed');else await d.accept();
  });
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==base){errors.push('Unexpected external request');return route.abort();}
   if(u.pathname==='/fixture')return route.fulfill({contentType:'text/html',body:'<html><body><div id="root"></div></body></html>'});
   if(!u.pathname.startsWith('/api/v1/'))return route.abort();
   requests.push([role,route.request().method(),u.pathname]);
   const payment=u.pathname.endsWith('/payment-confirmation');
   if(payment)paymentCommands.push(route.request().postData());
   const create=u.pathname==='/api/v1/orders' && route.request().method()==='POST';
   if((payment && dropPayment) || (create && dropCreate)){
    if(payment)dropPayment=false;else dropCreate=false;
    const response=await route.fetch({maxRedirects:0});
    if(!response.ok())errors.push('Fixture could not persist the request');
    await response.dispose();
    return route.abort('connectionfailed');
   }
   return route.continue();
  });
  await page.goto(base+'/fixture');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  return page;
 }
 const action=(p,name)=>p.getByRole('button',{name,exact:true});
 const pages=[];
 try{
  const shop=await mount('merchant',root,merchantView);
  pages.push(shop);
  for(const mode of ['cash','card_machine','reject']){
   const buyer=await mount('customer',customerRoot,customerView);
   pages.push(buyer);
   const firstRequest=requests.length;
   await action(buyer,'Review order').click();
   const place=buyer.getByRole('button',{name:/Place order .*70\.00/});
   await place.waitFor();
   if(mode==='card_machine'){
    await buyer.getByLabel('Physical card machine',{exact:true}).check();
    await place.waitFor();
   }
   const quotes=requests.slice(firstRequest).filter(([,method,url])=>method==='POST'&&url.endsWith('/quote'));
   assert.equal(quotes.length,mode==='card_machine'?2:1);
   assert.equal(requests.slice(firstRequest).filter(([,method,url])=>method==='POST'&&!url.endsWith('/quote')).length,0);
   dropCreate=mode==='reject';
   const before=(await setup.query('select id from orders')).rows.map(o=>o.id);
   await place.click();
   if(mode==='reject'){
    await action(buyer,'Acknowledge previous order').waitFor();
    assert.equal(await place.count(),0);
    await action(buyer,'Acknowledge previous order').click();
   }else{
    await buyer.getByRole('heading',{name:'Order sent',exact:true}).waitFor();
    await action(buyer,'Back to Home').click();
   }
   await buyer.getByText('Waiting for the shop to accept.',{exact:true}).waitFor();
   assert.equal(await buyer.evaluate(()=>window.basketSize),0);
   assert.equal(requests.slice(firstRequest).filter(([,method,url])=>method==='POST'&&url==='/api/v1/orders').length,1);
   const created=(await setup.query('select id,total_price,payment_method from orders')).rows.filter(o=>!before.includes(o.id));
   assert.equal(created.length,1);
   const id=created[0].id;
   assert.equal(Number(created[0].total_price),70);
   assert.equal(created[0].payment_method,mode==='card_machine'?'card_machine':'cash');
   await shop.evaluate(id=>{window.ticket=id;return window.refresh();},id);
   await action(shop,'Accept order (starts preparing)').waitFor();
   const refresh=async(state,paid='unpaid')=>{
    const rows=await buyer.evaluate(()=>window.refresh());
    assert.deepEqual(rows,[[id,state,paid]]);
   };
   if(mode==='reject'){
    await action(shop,'Reject order (reason required)').click();
    await shop.getByText(/No payment recorded/).waitFor();
   }else{
    await action(shop,'Accept order (starts preparing)').click();
    await action(shop,'Mark Ready').waitFor();
    await refresh('preparing');
    await action(shop,'Mark Ready').click();
    const confirm=action(shop,mode==='cash'?'Confirm cash received':'Confirm card-machine payment');
    await confirm.waitFor();
    await refresh('ready_for_pickup');
    await action(buyer,'Got it').click();
    await buyer.getByText('Reminder hidden',{exact:true}).waitFor();
    assert.equal(await action(shop,'Confirm handover').count(),0);
    dropPayment=mode==='card_machine';
    await confirm.click();
    if(mode==='card_machine'){
     const retry=action(shop,'Retry payment confirmation');
     await shop.getByText(/Do not take payment again/).waitFor();
     await retry.waitFor();
     assert.match(await shop.locator('body').innerText(),/Do not take payment again/);
     assert.doesNotMatch(await shop.locator('body').innerText(),/Pay at shop:|Awaiting payment/);
     assert.equal(await confirm.count(),0);
     assert.equal(await action(shop,'Confirm handover').count(),0);
     await retry.click();
    }
    await action(shop,'Confirm handover').waitFor();
    await refresh('ready_for_pickup','paid');
    await buyer.getByText('Paid at shop',{exact:true}).waitFor();
    assert.doesNotMatch(await shop.locator('body').innerText(),/Pay at shop: R/);
    await action(shop,'Confirm handover').click();
    await shop.getByText(/Collected/).first().waitFor();
   }
   const rows=await buyer.evaluate(()=>window.refresh(true));
   const rejected=mode==='reject';
   assert.deepEqual(rows.find(o=>o[0]===id),[id,rejected?'cancelled':'collected',rejected?'unpaid':'paid']);
   const ticket=buyer.locator('article').filter({hasText:'#'+id.slice(0,8)});
   await ticket.waitFor();
   assert.doesNotMatch(await ticket.innerText(),/Pay at shop/);
   if(rejected)assert.match(await ticket.innerText(),/No payment recorded/);
   assert.equal((await setup.query('select count(*)::int n from orders')).rows[0].n,before.length+1);
   const events=await setup.query('select kind from public.pickup_order_events where order_id=$1 order by revision',[id]);
   assert.deepEqual(events.rows.map(row=>row.kind),rejected
    ? ['created','merchant_rejected']
    : ['created','accepted','ready','payment_confirmed','collected']);
   console.log('PASS connected browser',mode,'R70, exactly one new order, matching history, database events',events.rows.map(row=>row.kind).join(', '));
   await buyer.close();
  }
  assert.equal(dropPayment||dropCreate,false);
  assert.equal(paymentCommands.length,3);
  assert.equal(paymentCommands[1],paymentCommands[2],'The retry must use the same payment command and id');
  assert.deepEqual(errors,[]);
  assert.equal(dialogs.length,5);
  console.log('PASS two isolated browser sessions, real client actions and local API,',requests.length,'local requests, no external requests or page errors');
 }catch(error){
  for(const p of pages)if(!p.isClosed())console.error('Synthetic screen:',(await p.locator('body').innerText()).slice(0,600));
  console.error('Errors',errors.slice(0,3));
  throw error;
 }finally{
  await browser.close();
  if(oldOrigin===undefined)delete process.env.MERCHANT_DASHBOARD_ORIGIN;else process.env.MERCHANT_DASHBOARD_ORIGIN=oldOrigin;
 }
}
