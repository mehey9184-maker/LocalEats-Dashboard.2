import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
const customer=false;
const root=process.cwd(), out=resolve(process.env.UX03B_ENABLE_SYNTHETIC_COMMANDS==='true'?'ux-03b-command-evidence':'ux-03b-readonly-evidence');
await mkdir(out,{recursive:true});
const origin='http://127.0.0.1:41719';
const enabled=process.env.UX03B_ENABLE_SYNTHETIC_COMMANDS==='true';
const uid=customer?'ux-fixture-customer':'ux-fixture-merchant', token='UX-FIXTURE-NOT-A-REAL-TOKEN';
const shopId='6f46296d-4815-43c4-a89d-11b0dcdabec5';
const adapterSource="const uxFixtureAuth=(()=>{if(location.origin!=="+JSON.stringify(origin)+"||!(window as any).__UX_SHELL_IDENTITY)throw Error('Synthetic identity is restricted to the isolated shell test');const user=(window as any).__UX_SHELL_IDENTITY;const currentUser={...user,getIdToken:async()=>"+JSON.stringify(token)+",getIdTokenResult:async()=>({token:"+JSON.stringify(token)+",claims:{}})};return {currentUser,authStateReady:async()=>{},onAuthStateChanged:(next:any)=>{let active=true;queueMicrotask(()=>{if(active){if(typeof next==='function')next(currentUser);else next.next(currentUser);}});return ()=>{active=false;}},onIdTokenChanged:(next:any)=>{let active=true;queueMicrotask(()=>{if(active){if(typeof next==='function')next(currentUser);else next.next(currentUser);}});return ()=>{active=false;}}};})();\n";
let adapted=0;
const plugin={name:'ux-test-only-identity-adapter',enforce:'pre',transform(code,id){
 if(id.split('?')[0]!==resolve(root,'src/lib/firebase.ts'))return null;
 const from=customer?'authInstance = getAuth(app);':'export const auth = getAuth(app);';
 const to=customer?'authInstance = uxFixtureAuth as unknown as Auth;':'export const auth = uxFixtureAuth as unknown as ReturnType<typeof getAuth>;';
 if(!code.includes(from))throw Error('Fixture boundary changed; do not bypass app ownership checks');
 code=code.replace(from,to);
 if(!customer){
  const fromRead='const snap = await getDoc(userDocRef);';
  if(!code.includes(fromRead))throw Error('Fixture profile boundary changed');
  // Keep the real session metadata projection; replace only the profile document read in the dev-server copy.
  code=code.replace(fromRead,"const snap = { exists:()=>true, data:()=>({full_name:'UX Fixture Merchant',phone:''}) };");
 }
 adapted++;
 return {code:adapterSource+code,map:null};
}};
const server=await createServer({root,server:{host:'127.0.0.1',port:41719,strictPort:true,hmr:false},plugins:[plugin],define:{'import.meta.env.VITE_LOCALEATS_API_URL':JSON.stringify(origin),'import.meta.env.VITE_PICKUP_ORDERING_ENABLED':JSON.stringify(String(enabled)),'import.meta.env.VITE_PROFILE_WRITES_ENABLED':'"false"','import.meta.env.VITE_MERCHANT_PREVIEW_READ_ONLY':'"true"'}});
let browser;const results=[];
try{
 await server.listen();browser=await chromium.launch({headless:true});
 const sizes=[[320,568],[390,844],[768,1024],[1440,900]];
 for(const [width,height] of sizes)for(const theme of ['light','dark'])for(const variant of ['open',...(width===320&&theme==='light'?['wrong-owner']:[])]){
  const c=await browser.newContext({viewport:{width,height},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block',permissions:[],timezoneId:'Africa/Johannesburg'});
  const reads=[],blocked=[],blockedReadTransports=[],mutations=[],errors=[];
  const orderId='ux-fixture-pickup-0001';
  const orderBase={id:orderId,shop_id:shopId,user_id:'ux-fixture-customer',customer_name:'Fixture Pickup Customer',product_name:'Fixture Kota',phone:'0700000000',address:'',city:'',delivery_type:'collection',delivery_status:'none',payment_status:'unpaid',payment_method:'cash',status:'pending',revision:1,total_price:50,service_fee:0,items:[{menu_item_id:'ux-fixture-menu',name:'Fixture Kota',quantity:2,unit_price:25,line_total:50,notes:'No chilli'}],created_at:new Date().toISOString(),updated_at:new Date().toISOString()};
  let order=null,readFailure=false,loseResponse=true,receipt=null;
  const commands=[];
  const foreign={...orderBase,id:'ux-fixture-foreign-9999',shop_id:'foreign-fixture-shop',customer_name:'Foreign Fixture Customer'};
  const snapshot=(status,payment='unpaid')=>({...orderBase,status,payment_status:payment,revision:status==='pending'?1:status==='preparing'?2:status==='ready_for_pickup'?(payment==='paid'?4:3):5,updated_at:new Date().toISOString()});
  await c.routeWebSocket('**/*',ws=>ws.close());
  await c.addInitScript(({uid,theme,variant,customer,shopId})=>{
   window.__UX_SHELL_IDENTITY={uid,email:'ux-fixture@example.invalid',displayName:customer?'UX Fixture Customer':'UX Fixture Merchant',emailVerified:true,isAnonymous:false,phoneNumber:null,metadata:{creationTime:'2026-01-01T00:00:00.000Z'}};
   localStorage.setItem('darkMode',String(theme==='dark'));
   if(variant==='kitchen')localStorage.setItem('localeats_kitchen_mode','true');
   if(customer)localStorage.setItem('cart',JSON.stringify([{id:'ux-fixture-menu',shopId,name:'Fixture Kota',quantity:1,price:25,selectedCustomizations:[]}]));
   Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(_ok,fail)=>fail?.({code:1,message:'Fixture denied'}),watchPosition:(_ok,fail)=>{fail?.({code:1,message:'Fixture denied'});return 1;},clearWatch:()=>{}}});
  },{uid,theme,variant,customer,shopId});
  const shop={id:shopId,owner_id:variant==='wrong-owner'?'ux-foreign-owner':'ux-fixture-merchant',name:'UX Fixture Kitchen',approval_status:'approved',is_active:variant!=='closed',availability_revision:1,category:'Kota',description:'Synthetic fixture only',location:'Fixture area',opening_time:'08:00',closing_time:'22:00',lat:-26,lng:28,latitude:-26,longitude:28};
  const menu={id:'ux-fixture-menu',shop_id:shopId,name:'Fixture Kota',price:25,is_available:true,image_url:''};
  await c.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url()),method=req.method(),p=u.pathname;
    if(method==='POST'&&u.origin==='https://firestore.googleapis.com'&&p==='/google.firestore.v1.Firestore/Listen/channel'){blockedReadTransports.push(p);return r.abort();}
    // Intercept only exact synthetic commands in a browser-only fixture. Never forward a POST.
    if(enabled&&method==='POST'&&u.origin===origin&&p.startsWith('/api/v1/merchant/orders/'+orderId+'/')){
      assert.equal(variant,'open');assert.equal(req.headers().authorization,'Bearer fb-'+token);
      const action=p.split('/').at(-1),body=req.postDataJSON();
      assert.ok(['accept','ready','payment-confirmation','collect'].includes(action));
      assert.match(body.command_id,/^[0-9a-f-]{36}$/i);
      const extra=action==='payment-confirmation'?['payment_method']:action==='collect'?['handover_confirmed']:[];
      assert.deepEqual(Object.keys(body).sort(),['command_id','expected_revision',...extra].sort());
      if(action==='payment-confirmation')assert.equal(body.payment_method,'cash');
      if(action==='collect')assert.equal(body.handover_confirmed,true);
      commands.push({action,body});
      if(receipt&&receipt.command_id===body.command_id){
        assert.deepEqual(body,commands.at(-2).body,'Explicit retry must replay identical command');
        return r.fulfill({status:200,json:{success:true,order,command_receipt:receipt,replayed:true}});
      }
      assert.equal(body.expected_revision,order.revision);
      const next={accept:['pending','unpaid','preparing','unpaid','accepted'],ready:['preparing','unpaid','ready_for_pickup','unpaid','ready'],'payment-confirmation':['ready_for_pickup','unpaid','ready_for_pickup','paid','payment_confirmed'],collect:['ready_for_pickup','paid','collected','paid','collected']}[action];
      assert.equal(order.status,next[0]);assert.equal(order.payment_status,next[1]);
      order={...order,status:next[2],payment_status:next[3],revision:order.revision+1,updated_at:new Date().toISOString(),...(action==='collect'?{completed_at:new Date().toISOString()}:{})};
      receipt={command_id:body.command_id,order_id:orderId,actor_uid:uid,kind:next[4],revision:order.revision};
      // Lose the first acceptance reply BEFORE persisting in the fixture inbox view;
      // hold old confirmed read until explicit retry to exercise same-intent recovery.
      if(action==='accept'&&loseResponse){loseResponse=false;return r.abort();}
      return r.fulfill({status:200,json:{success:true,order,command_receipt:receipt,replayed:false}});
    }
    if(!['GET','HEAD'].includes(method)){mutations.push(method+' '+u.origin+p);return r.abort();}
    if(u.origin===origin&&p.startsWith('/api/')){
      const pub=p==='/api/v1/catalog/shops'||p==='/api/v1/catalog/pickup-shops'||p==='/api/v1/catalog/shops/'+shopId+'/menu';
      const allowed=pub|| (customer?['/api/v1/profiles/me','/api/v1/orders','/api/v1/orders/history','/api/v1/notifications']:['/api/v1/merchant/shop','/api/v1/merchant/orders']).includes(p);
      if(!allowed){blocked.push(method+' '+p);return r.abort();}
      if(!pub&&req.headers().authorization!=='Bearer fb-'+token)return r.fulfill({status:401,json:{success:false,code:'UNAUTHORIZED'}});
      reads.push({path:p,authorized:req.headers().authorization==='Bearer fb-'+token});
      let payload={success:true};
      if(p.endsWith('/merchant/shop'))payload.shop=shop;
      else if(p.endsWith('/profiles/me'))payload.profile={user_id:uid,fullName:'UX Fixture Customer',email:'ux-fixture@example.invalid',phone:'',city:'Johannesburg',country:'South Africa',role:'customer',favorites:[]};
      else if(p.endsWith('/menu'))payload.menu_items=[menu];
      else if(p.endsWith('/shops')||p.endsWith('/pickup-shops'))payload.shops=[shop];
      else if(p.endsWith('/notifications'))payload.notifications=[];
      else {
        if(readFailure)return r.fulfill({status:503,json:{success:false,error:'Synthetic order service outage'}});
        const visibleOrder=enabled&&receipt?.kind==='accepted'&&commands.length===1?snapshot('pending'):order;
        payload.orders=visibleOrder?[visibleOrder,foreign]:[foreign];payload.has_more=false;
      }
      return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(payload)});
    }
    if(u.origin===origin&&!/^\/(?:auth|rest|functions|rpc)(?:\/|$)/.test(p))return r.continue();
    if(u.protocol==='data:'||u.protocol==='blob:')return r.continue();
    blocked.push(method+' '+u.origin+p);return r.abort();
  });
  const page=await c.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
  const capture=async state=>{
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame);});
    await page.waitForFunction(expected=>document.documentElement.classList.contains('dark')===expected,theme==='dark');
    const metrics=await page.evaluate(()=>{
      const box=e=>{const b=e.getBoundingClientRect();return{x:b.x,y:b.y,w:b.width,h:b.height,bottom:b.bottom}};
      const visible=e=>{const b=box(e),s=getComputedStyle(e);return b.w>0&&b.h>0&&s.visibility!=='hidden'&&s.display!=='none'};
      const label=e=>(e.getAttribute('aria-label')||e.getAttribute('title')||e.innerText||e.id||e.tagName).trim().slice(0,120);
      const fixed=[...document.querySelectorAll('body *')].filter(e=>visible(e)&&['fixed','sticky'].includes(getComputedStyle(e).position)).map(e=>({label:label(e),...box(e)}));
      const controls=[...document.querySelectorAll('button:not([disabled]),a[href],input:not([type=hidden]),[role=button]')].filter(visible).map(e=>{const b=box(e),x=b.x+b.w/2,y=b.y+b.h/2,hit=x>=0&&x<innerWidth&&y>=0&&y<innerHeight?document.elementFromPoint(x,y):null;return {label:label(e),...b,covered:!!hit&&hit!==e&&!e.contains(hit),cover:hit?label(hit):null}});
      const main=document.querySelector('main'), first=main?.firstElementChild;
      const banner=fixed.find(b=>b.label.toLowerCase().includes('store offline - not receiving orders'));
      return {viewport:{width:innerWidth,height:innerHeight},documentWidth:document.documentElement.scrollWidth,theme:document.documentElement.classList.contains('dark'),fixed,controls,main:main?box(main):null,mainFirst:first?box(first):null,offlineBanner:banner||null,offlineBannerOverlap:banner&&first?Math.max(0,banner.bottom-box(first).y):null,bodyText:document.body.innerText.slice(0,1500)};
    });
    const file=variant+'-'+state+'-'+width+'-'+theme+'.png';
    await page.screenshot({path:join(out,file),fullPage:true,animations:'disabled'});
    await page.screenshot({path:join(out,file.replace('.png','-viewport.png')),animations:'disabled'});
    results.push({width,height,theme,variant,state,file,metrics,reads:[...reads],blocked:[...new Set(blocked)],blockedReadTransports:[...blockedReadTransports],mutations:[...mutations],errors:[...errors],syntheticCommands:structuredClone(commands)});
    await writeFile(join(out,'results.json'),JSON.stringify(results,null,2));
  };
  try{
    await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
    if(variant==='wrong-owner'){
      await page.getByText("We couldn't verify your merchant shop.",{exact:true}).waitFor({timeout:25000});
      assert.equal(await page.getByRole('heading',{name:'Orders Management'}).count(),0);
      assert.equal(reads.filter(r=>r.path==='/api/v1/merchant/orders').length,0);
      await capture('ownership-denied');
    }else{
      await page.getByText('Sync & Verify Store Ownership',{exact:true}).waitFor({timeout:25000});
      await page.getByRole('button',{name:'Orders',exact:true}).click();
      const main=page.locator('main');
      await main.getByRole('heading',{name:'Orders Management',exact:true}).waitFor();
      const action=name=>main.getByRole('button',{name,exact:true});
      const refresh=()=>page.evaluate(()=>window.dispatchEvent(new Event('focus')));
      const check=async(name,shouldEnable=enabled)=>{
        const button=action(name);await button.first().waitFor({state:'visible'});
        assert.equal(await button.count(),1,name+' must render exactly one pickup action');
        await button.evaluate(async element=>{
          const card=element.closest('.order-card');
          if(!card)return;
          for(let frame=0;frame<60;frame++){
            const transform=getComputedStyle(card).transform;
            if(transform==='none')return;
            const matrix=new DOMMatrixReadOnly(transform);
            if(Math.abs(matrix.a-1)<0.001&&Math.abs(matrix.d-1)<0.001)return;
            await new Promise(requestAnimationFrame);
          }
          throw new Error('Order card entrance animation did not settle before action measurement.');
        });
        assert.equal(await button.isEnabled(),shouldEnable,name+' activation state');
        const geometry=await button.evaluate(element=>({box:element.getBoundingClientRect(),minHeight:Number.parseFloat(getComputedStyle(element).minHeight),offsetHeight:element.offsetHeight}));
        assert.equal(geometry.minHeight,44,'Pickup action CSS minimum height remains 44px');
        assert.ok(geometry.box.width>0&&geometry.box.height>=43.9&&geometry.offsetHeight>=44,'Pickup action visual height must remain 44px within subpixel layout tolerance');
        if(shouldEnable){await button.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));await button.click({trial:true});}
      };
      const absent=async name=>assert.equal(await action(name).count(),0,name+' must not appear at this stage');
      const noForeign=async()=>assert.equal(await page.getByText('Foreign Fixture Customer',{exact:true}).count(),0);
      await main.getByText('No verified real orders',{exact:true}).waitFor();
      await noForeign();await capture('empty');
       // Operational controls must be in-flow and genuinely actionable at every size/theme.
       const usable=async button=>{
         assert.equal(await button.count(),1,'Exactly one operational control');
         await button.waitFor({state:'visible'});
         assert.equal(await button.isEnabled(),true);await button.click({trial:true});
         const box=await button.boundingBox();assert.ok(box&&box.width>=43.9&&box.height>=43.9,'Operational control must be at least 44px in both dimensions');
       };
       const help=main.getByRole('button',{name:'Help & Tips',exact:true});
       await usable(help);assert.equal(await help.evaluate(e=>getComputedStyle(e).position==='fixed'),false);
       assert.equal(await page.getByTitle('Help & Tips',{exact:true}).count(),1);
       await help.click();await page.getByRole('heading',{name:'How LocalEats Works'}).waitFor();
       const closeHelp=page.getByRole('button',{name:'Close help guide',exact:true});await usable(closeHelp);await closeHelp.click();
       await page.getByRole('heading',{name:'How LocalEats Works'}).waitFor({state:'hidden'});
       if(width<768){await usable(main.getByTitle('Refresh Queue'));await usable(main.getByTitle('Toggle Extra Tools'));await usable(action('Current'));await usable(action('History'));}
       else{await usable(action('Refresh'));await usable(action('More tools'));await usable(action('Current Orders'));await usable(action('Order History'));await usable(action('Kitchen Mode OFF'));}
       await capture('operational-controls');
      // No push delivered: exercise the existing focus-triggered authoritative reconciliation.
      order=snapshot('pending');await refresh();
      await check('Accept → Preparing');await check('Reject order (reason required)');
      assert.equal(await main.getByRole('group',{name:'Pickup order actions',exact:true}).count(),1,'One pickup action group per real order');
      await absent('Confirm handover');await noForeign();
      await capture('missed-push-reconciled-pending');
      if(enabled){
        await action('Accept → Preparing').click();
        await action('Retry previous action').waitFor();
        assert.equal(commands.length,1);
        await capture('accept-response-lost');
        await refresh();
        await action('Retry previous action').waitFor();
        assert.equal(commands.length,1,'Refresh must not replay a mutation');
        await action('Retry previous action').click();
        await check('Mark Ready');assert.equal(commands.length,2);
      }else{order=snapshot('preparing');await refresh();await check('Mark Ready');}
      await absent('Confirm handover');await capture('preparing');
      readFailure=true;await refresh();
      await main.getByText(/Order list could not be verified/).waitFor();
      await action('Mark Ready').waitFor();await capture('stale-preparing');
      readFailure=false;
       // Preserve real retry action and require the enlarged target (no forced click).
       await usable(action('Retry order sync'));await action('Retry order sync').click();
      await main.getByText(/Order list could not be verified/).waitFor({state:'hidden'});
      await check('Mark Ready');
      if(enabled)await action('Mark Ready').click();else{order=snapshot('ready_for_pickup');await refresh();}
      await check('Confirm cash received');await check('Confirm card-machine payment');
      await absent('Confirm handover');await capture('ready-unpaid');
      if(enabled)await action('Confirm cash received').click();else{order=snapshot('ready_for_pickup','paid');await refresh();}
      await main.getByText('Paid · Awaiting handover',{exact:true}).waitFor();
      await check('Confirm handover');await absent('Confirm cash received');
      await capture('paid-not-collected');
      // Exercise the actual Kitchen Mode switch while the order still needs handover.
      if(width<768){await usable(main.getByTitle('Toggle Extra Tools'));await main.getByTitle('Toggle Extra Tools').click();await usable(action('Toggle'));await action('Toggle').click();}
      else await action('Kitchen Mode OFF').click();
      await page.waitForFunction(()=>localStorage.getItem('localeats_kitchen_mode')==='true');
      await check('Confirm handover');await capture('kitchen-paid-not-collected');
      if(enabled)await action('Confirm handover').click();else{order={...snapshot('collected','paid'),completed_at:new Date().toISOString()};await refresh();}
      await action('Confirm handover').waitFor({state:'hidden'});
      await capture('collected-active');
      await action(width<768?'History':'Order History').click();
      await main.getByText('Fixture Pickup Customer',{exact:true}).first().waitFor();
      await absent('Confirm handover');await noForeign();await capture('collected-history');
      assert.ok(reads.some(r=>r.path==='/api/v1/merchant/orders'&&r.authorized));
      assert.equal(commands.length,enabled?5:0,'Only intended synthetic commands allowed');
      assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>String(localStorage.getItem(k)).includes('Fixture Pickup Customer'))),false,'Order customer details not persisted in localStorage');
    }
    assert.deepEqual(mutations,[],'Unexpected blocked mutation attempt');assert.deepEqual(errors,[],'Unexpected runtime exception');
  }catch(e){await capture('blocked');throw e;}finally{await c.close();}
 }
 assert.ok(adapted>0,'Fixture auth boundary not loaded');console.log('UX_03B_ORDER_AUDIT_CAPTURED',results.length);
}finally{await browser?.close();await server.close();}
