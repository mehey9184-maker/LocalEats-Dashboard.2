import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'vite';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0}});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
  const context=await browser.newContext({serviceWorkers:'block'});
  await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/tests/receipt-queue-fixture.html');
  const ownership=await page.evaluate(async()=>{
    const engine=await import('/src/utils/escPosEngine.ts');
    const session=(merchantUid,shopId)=>{
      const controller=new AbortController();
      return {scope:{merchantUid,shopId},signal:controller.signal,isCurrent:()=>!controller.signal.aborted,
        invalidate:()=>controller.abort()};
    };
    const A=session('merchant-A','shop-1'), B=session('merchant-B','shop-1'), otherShop=session('merchant-A','shop-2');
    const job=(id,customerName)=>({id,orderId:'synthetic-order',customerName,createdAt:'2026-01-01T00:00:00Z',binaryData:[1,2,3]});
    // Seed the deployed v1, unowned storage before exercising the migration.
    await new Promise((resolve,reject)=>{
      const request=indexedDB.open('localeats_print_queue_db',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('failed_prints',{keyPath:'id'});
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result,tx=db.transaction('failed_prints','readwrite');
        tx.objectStore('failed_prints').put({...job('legacy','legacy customer'),status:'failed'});
        tx.oncomplete=()=>{db.close();resolve()};
        tx.onerror=()=>reject(tx.error);
      };
    });
    const legacy=(await engine.getFailedPrints(A)).map(j=>j.id);
    // Stop early on the baseline (getFailedPrint is new); report the actual leak.
    if(legacy.length)return {legacy};
    await engine.queueFailedPrint(job('duplicate','shop 1 / merchant A'),A);
    await engine.queueFailedPrint(job('duplicate','shop 1 / merchant B'),B);
    await engine.queueFailedPrint(job('duplicate','shop 2 / merchant A'),otherShop);
    await engine.queueFailedPrint(job('b-only','only B'),B);
    const readNames=async s=>(await engine.getFailedPrints(s)).map(j=>j.customerName).sort();
    const accounts=[await readNames(A),await readNames(B),await readNames(otherShop)];
    const foreignJob=await engine.getFailedPrint('b-only',A);
    await engine.deleteFailedPrint('b-only',A);
    const BafterForeignDelete=await readNames(B);
    await engine.deleteFailedPrint('duplicate',A);
    const AafterOwnDelete=await readNames(A), BafterOwnDelete=await readNames(B);
    const pending=engine.queueFailedPrint(job('stale','should never persist'),A);
    A.invalidate();
    const staleRejected=await pending.then(()=>false,()=>true);
    const staleReadRejected=await engine.getFailedPrints(A).then(()=>false,()=>true);
    const staleDeleteRejected=await engine.deleteFailedPrint('duplicate',A).then(()=>false,()=>true);
    const reopenedA=await readNames(session('merchant-A','shop-1'));
    return {legacy,accounts,foreignJob:foreignJob??null,BafterForeignDelete,AafterOwnDelete,BafterOwnDelete,staleRejected,staleReadRejected,staleDeleteRejected,reopenedA};
  });
  assert.deepEqual(ownership.legacy,[],'Legacy unscoped receipts must not be visible after upgrade');
  assert.deepEqual(ownership.accounts,[['shop 1 / merchant A'],['only B','shop 1 / merchant B'],['shop 2 / merchant A']]);
  assert.equal(ownership.foreignJob,null);
  assert.deepEqual(ownership.BafterForeignDelete,['only B','shop 1 / merchant B']);
  assert.deepEqual(ownership.AafterOwnDelete,[]);
  assert.deepEqual(ownership.BafterOwnDelete,['only B','shop 1 / merchant B']);
  assert.equal(ownership.staleRejected,true);assert.equal(ownership.staleReadRejected,true);assert.equal(ownership.staleDeleteRejected,true);
  assert.deepEqual(ownership.reopenedA,[]);
  console.log('PASS real IndexedDB: migration purge, merchant/shop isolation, scoped deletion, stale-session fencing');
  const transfer=await page.evaluate(async()=>{
    const engine=await import('/src/utils/escPosEngine.ts');
    let bluetoothWrites=0,usbWrites=0,connects=0,opens=0,btResolve,usbResolve,usbClosed=0;
    let active=true;
    const isCurrent=()=>active;
    const fakeBt={requestDevice:()=>new Promise(resolve=>{btResolve=resolve})},
      fakeUsb={requestDevice:()=>new Promise(resolve=>{usbResolve=resolve})};
    Object.defineProperty(navigator,'bluetooth',{configurable:true,value:fakeBt});
    Object.defineProperty(navigator,'usb',{configurable:true,value:fakeUsb});
    const b=engine.printViaBluetooth(new Uint8Array([1]),isCurrent);
    active=false;
    btResolve({gatt:{connect:async()=>{connects++;return {getPrimaryServices:async()=>[{getCharacteristics:async()=>[{properties:{write:true},writeValue:async()=>{bluetoothWrites++}}]}]}}}});
    const bluetoothRejected=await b.then(()=>false,()=>true);
    active=true;
    const u=engine.printViaUSB(new Uint8Array([1]),isCurrent);
    active=false;
    usbResolve({opened:false,open:async()=>{opens++},selectConfiguration:async()=>{},configurations:[],claimInterface:async()=>{},transferOut:async()=>{usbWrites++},close:async()=>{usbClosed++}});
    const usbRejected=await u.then(()=>false,()=>true);
    return {bluetoothRejected,usbRejected,bluetoothWrites,usbWrites,connects,opens,usbClosed};
  });
  assert.equal(transfer.bluetoothRejected,true);assert.equal(transfer.usbRejected,true);
  assert.equal(transfer.bluetoothWrites,0);assert.equal(transfer.usbWrites,0);
  assert.equal(transfer.connects,0);assert.equal(transfer.opens,0);
  console.log('PASS account revoked during mocked Bluetooth/USB chooser: no device connect or receipt transmission');
  const working=await page.evaluate(async()=>{
    const engine=await import('/src/utils/escPosEngine.ts');
    let active=true,btChunks=[],usbTransfers=0,usbClosed=0;
    const bt=()=>({gatt:{connect:async()=>({getPrimaryServices:async()=>[{getCharacteristics:async()=>[{properties:{write:true},writeValue:async chunk=>btChunks.push(chunk.length)}]}]})}});
    const usb={opened:true,open:async()=>{},selectConfiguration:async()=>{},configurations:[{interfaces:[{interfaceNumber:5,alternates:[{interfaceClass:7,endpoints:[{direction:'out',type:'bulk',endpointNumber:2}]}]}]}],claimInterface:async()=>{},transferOut:async()=>{usbTransfers++},close:async()=>{usbClosed++}};
    Object.defineProperty(navigator,'bluetooth',{configurable:true,value:{requestDevice:async()=>bt()}});
    Object.defineProperty(navigator,'usb',{configurable:true,value:{requestDevice:async()=>usb}});
    await engine.printViaBluetooth(new Uint8Array(1025),()=>active);
    await engine.printViaUSB(new Uint8Array(1025),()=>active);
    let midStreamWrites=0;
    Object.defineProperty(navigator,'bluetooth',{configurable:true,value:{requestDevice:async()=>({gatt:{connect:async()=>({getPrimaryServices:async()=>[{getCharacteristics:async()=>[{properties:{write:true},writeValue:async()=>{midStreamWrites++;active=false}}]}]})}})}});
    const midStreamRejected=await engine.printViaBluetooth(new Uint8Array(1025),()=>active).then(()=>false,()=>true);
    return {btChunks,usbTransfers,usbClosed,midStreamWrites,midStreamRejected};
  });
  assert.deepEqual(working.btChunks,[512,512,1]);assert.equal(working.usbTransfers,1);assert.equal(working.usbClosed,1);
  assert.equal(working.midStreamRejected,true);assert.equal(working.midStreamWrites,1);
  console.log('PASS current-session hardware success and revoked mid-stream Bluetooth blocks remaining chunks (mock only)');
  const sandbox=await page.evaluate(()=>{
    // Mirror the actual receipt iframe sandbox. No physical print: verify the
    // parent can access and call a plain test replacement of the print method.
    const iframe=document.createElement('iframe');
    iframe.setAttribute('sandbox','allow-same-origin allow-modals');document.body.append(iframe);
    const doc=iframe.contentWindow.document;
    let called=0;
    doc.open();
    doc.write('<html><body><p>Order receipt</p><script>parent.receiptScriptExecuted=true<'+ '/script></body></html>');
    doc.close();
    const text=doc.body.textContent;
    iframe.contentWindow.print=()=>{called++};
    iframe.contentWindow.print();
    iframe.remove();
    return {text,called,scriptExecuted:window.receiptScriptExecuted===true};
  });
  assert.ok(sandbox.text.includes('Order receipt'));assert.equal(sandbox.called,1);assert.equal(sandbox.scriptExecuted,false);
  console.log('PASS real browser receipt sandbox: parent print access retained, child script execution blocked');
  await context.close();
} finally { await browser?.close(); await server.close(); }
