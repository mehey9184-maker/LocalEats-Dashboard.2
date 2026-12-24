/* LocalEats merchant FCM worker. Separate scope from PWA offline worker.
 * These Firebase app identifiers are PUBLIC configuration, not credentials.
 */
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const destination = new URL('/',self.location.origin);
  if(event.notification.data?.type==='pickup_new_order')destination.searchParams.set('tab','orders');
  event.waitUntil((async()=>{
    const tabs=await clients.matchAll({type:'window',includeUncontrolled:true});
    const existing=tabs.find(tab=>new URL(tab.url).origin===self.location.origin);
    if(existing){
      await existing.focus();
      if(event.notification.data?.type==='pickup_new_order') existing.postMessage({type:'merchant-pickup-order-push'});
      return;
    }
    await clients.openWindow(destination.href);
  })());
});

importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');
firebase.initializeApp({"apiKey":"AIzaSyBuX3QvWFTWSLoaEsMPE7TsQLEodAaFS1M","authDomain":"localeats-5e26e.firebaseapp.com","projectId":"localeats-5e26e","storageBucket":"localeats-5e26e.firebasestorage.app","messagingSenderId":"281496568360","appId":"1:281496568360:web:45557127bbd2a352bfeb1d"});
// Initialize FCM for subscription maintenance and foreground delivery. Its
// onBackgroundMessage callback is skipped whenever *any* client is visible.
// Handle our two existing data-only message types in the actual PushEvent so
// creating a system alert does not depend on that visibility classification.
// Leave notification-payload messages to the SDK (no duplicate display).
firebase.messaging();
self.addEventListener('push',event=>{
  let payload;
  try { payload=event.data?.json(); } catch { return; }
  if(!payload || payload.from!=='281496568360' || payload.notification)return;
  const id=payload.data?.type==='merchant_push_test'
    ? payload.data.test_id : payload.data?.event_id||payload.data?.order_id;
  if(typeof id!=='string'||!id.trim())return;
  event.waitUntil(showMerchantNotification(payload));
});
// Serialize authorization and display with sign-out across tabs and worker restarts.
const PUSH_STATE = 'localeats-merchant-push-state-v1';
async function withAuthorizedInstallation(data, display) {
  if(!self.navigator?.locks || typeof data?.installation_id!=='string')return;
  await self.navigator.locks.request(PUSH_STATE,async()=>{
    let state;
    try {
      const response=await self.caches.match('/__localeats-merchant-push-state',{cacheName:PUSH_STATE});
      state=await response?.json();
    }catch{return;}
    if(state?.enabled!==true || !state.uid || state.installation!==data.installation_id)return;
    await display();
  });
}
async function showMerchantNotification(payload){
  // Data-only messages: never turn a synthetic connectivity check into an order.
  if(payload.data?.type==='merchant_push_test'){
    return withAuthorizedInstallation(payload.data,()=>self.registration.showNotification('LocalEats notification test',{
      body:'This is a test alert. No customer order or payment was created.',
      icon:'/pwa-icon-192.png',badge:'/notification-badge.png',
      tag:'localeats-push-test-'+payload.data.test_id.slice(0,80),renotify:false,
      data:{type:'merchant_push_test'},
    }).then(()=>clients.matchAll({type:'window',includeUncontrolled:true})).then(tabs=>{
      for(const tab of tabs){
        if(new URL(tab.url).origin===self.location.origin)
          tab.postMessage({type:'merchant-push-test-system-created'});
      }
    }));
  }
  if(payload.data?.type!=='pickup_new_order')return;
  const shop=shopPushName(payload.data?.shop_name);
  return showBrandedShopPush('LocalEats · New pickup order',{
    body:shop?shop+' · A new pickup needs your confirmation.':'A new pickup needs your confirmation. Tap to view.',
    timestamp:Date.now(),
    icon:'/pwa-icon-192.png',badge:'/notification-badge.png',
    tag:'localeats-new-order-'+String(payload.data.event_id||payload.data.order_id).slice(0,80),renotify:false,
    data:{type:'pickup_new_order'},
  },payload.data);
}

// Only an approved, versioned image in LocalEats' own media account.
// Missing/unsupported photos leave a clear text notification, not a broken card.
function shopPushName(value) {
  if(typeof value!=='string'||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value))return '';
  const name=value.trim();
  return name && [...name].length<=48 ? name : '';
}
function shopPushCover(value) {
  if(self.navigator?.connection?.saveData===true||typeof value!=='string'||value.length>320)return undefined;
  return /^https:\/\/res\.cloudinary\.com\/qar6mljr\/image\/upload\/w_400,q_auto,f_auto\/v[0-9]{1,14}\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:jpg|jpeg|png|webp|avif)$/i.test(value)?value:undefined;
}
async function notificationDataSaver(){
  if(self.navigator?.connection?.saveData===true)return true;
  if(!self.caches)return false;
  const read=async()=>{try{
    const setting=await self.caches.match(new URL('/__localeats-notification-data-saver',self.location.origin),{cacheName:'localeats-notification-settings-v1'});
    return setting?await setting.text()==='true':false;
  }catch{return true}};
  // Cache failures/slow devices fall back to text, not delayed order alerts.
  if(typeof self.setTimeout!=='function')return read();
  let timer;try{return await Promise.race([read(),new Promise(resolve=>{timer=self.setTimeout(()=>resolve(true),250)})])}
  finally{if(timer!==undefined)self.clearTimeout(timer)}
}
async function showBrandedShopPush(title,options,data) {
  const image=shopPushCover(data?.shop_cover_url);
  const useImage=image && !(await notificationDataSaver());
  return withAuthorizedInstallation(data,async()=>{
    if(useImage){
      try { await self.registration.showNotification(title,{...options,image});return; }
      catch { /* The system may not support expanded image notifications. */ }
    }
    return self.registration.showNotification(title,options);
  });
}
