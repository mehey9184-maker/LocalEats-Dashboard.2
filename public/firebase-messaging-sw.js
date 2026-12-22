/* LocalEats merchant FCM worker. Separate scope from PWA offline worker.
 * These Firebase app identifiers are PUBLIC configuration, not credentials.
 */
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
async function showMerchantNotification(payload){
  // Data-only messages: never turn a synthetic connectivity check into an order.
  if(payload.data?.type==='merchant_push_test'){
    return self.registration.showNotification('LocalEats notification test',{
      body:'This is a test alert. No customer order or payment was created.',
      icon:'/logo.png',badge:'/logo.png',
      tag:'localeats-push-test-'+payload.data.test_id.slice(0,80),renotify:false,
      data:{type:'merchant_push_test'},
    }).then(()=>clients.matchAll({type:'window',includeUncontrolled:true})).then(tabs=>{
      for(const tab of tabs){
        if(new URL(tab.url).origin===self.location.origin)
          tab.postMessage({type:'merchant-push-test-system-created'});
      }
    });
  }
  if(payload.data?.type!=='pickup_new_order')return;
  return self.registration.showNotification('New pickup order received',{
    body:'A customer is waiting for your pickup confirmation. Tap to open Orders.',
    timestamp:Date.now(),
    icon:'/logo.png',badge:'/logo.png',
    tag:'localeats-new-order-'+String(payload.data.event_id||payload.data.order_id).slice(0,80),renotify:false,
    data:{type:'pickup_new_order'},
  });
}
