/// <reference lib="webworker" />
import { createMerchantStaticRelease,merchantStaticAssetPath } from "./utils/merchantStaticRelease";
import { version } from "../package.json";
declare const self: ServiceWorkerGlobalScope & {__WB_MANIFEST:Array<string|{url:string;revision?:string|null}>};
declare const __MERCHANT_APP_BUILD_ID__: string;
const manifest=self.__WB_MANIFEST;
const releases=createMerchantStaticRelease({origin:self.location.origin,storage:caches,network:fetch,manifest,release:{build:__MERCHANT_APP_BUILD_ID__,version}});
// Installed candidates wait. Only the explicit verified Merchant activation
// message below may skip waiting; natural activation when all old tabs close is safe.
self.addEventListener("install",event=>event.waitUntil(releases.install()));
self.addEventListener("activate",event=>event.waitUntil(releases.activate().then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const {request}=event,url=new URL(request.url);
 if(request.method!=="GET"||url.origin!==self.location.origin)return;
 if(request.mode==="navigate"&&(url.pathname==="/"||url.pathname==="/index.html"))event.respondWith(releases.navigate(request));
 else if(!url.search&&merchantStaticAssetPath(url.pathname))event.respondWith(releases.asset(request));
});
// Never interpret Firebase notification-worker state as a Merchant release.
self.addEventListener("message",event=>{
 const port=event.ports[0],type=event.data?.type;
 if(!port)return;
 if(type==="merchant-app-build"){
  event.waitUntil(releases.status().then(status=>port.postMessage({type,build:status?.selected.release.build??null,previous:status?.previous===true,currentBuild:status?.current.build??null})).catch(()=>port.postMessage({type,build:null})));return;
 }
 if(type==="merchant-app-stage"){
  event.waitUntil(releases.stagedInfo().then(record=>port.postMessage({type,build:record?.release.build??null})).catch(()=>port.postMessage({type,build:null})));return;
 }
 if(type!=="merchant-verify-candidate"&&type!=="merchant-activate-build")return;
 if(event.data?.build!==__MERCHANT_APP_BUILD_ID__){port.postMessage({type,status:"failed"});return;}
 event.waitUntil((async()=>{
  try{
   await releases.verifyStaged(progress=>port.postMessage({type,status:"progress",...progress}));
   if(type==="merchant-verify-candidate"){port.postMessage({type,status:"verified",build:__MERCHANT_APP_BUILD_ID__});return;}
   // Other open tabs might contain an unsaved menu or a running order command.
   // Refuse explicit takeover until the requesting Merchant is the only window.
   const source=event.source;
   const clients=await self.clients.matchAll({type:"window",includeUncontrolled:true});
   if(!source||!("id" in source)||clients.length!==1||clients[0].id!==source.id){
    port.postMessage({type,status:"tabs-open"});return;
   }
   await self.skipWaiting();
   port.postMessage({type,status:"activating",build:__MERCHANT_APP_BUILD_ID__});
  }catch{port.postMessage({type,status:"failed"});}
 })());
});

// Handle Push Events
self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {
    title: 'New Notification!',
    body: 'You have a new update.',
  };

  const options = {
    body: data.body,
    icon: '/pwa-icon-192.png',
    badge: '/notification-badge.png',
    vibrate: [200, 100, 200, 100, 200, 100, 200],
    data: {
      url: data.url || '/',
    },
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

// Handle Notification Click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const urlToOpen = new URL(event.notification.data.url, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // Check if there is already a window/tab open with the target URL
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      // If not, open a new window/tab
      if (self.clients.openWindow) {
        return self.clients.openWindow(urlToOpen);
      }
    })
  );
});

// Handle Service Worker Background Sync for Offline Mutations
// eslint-disable-next-line @typescript-eslint/no-explicit-any
self.addEventListener('sync', (event: any) => {
  if (event.tag === 'sync-offline-updates' || event.tag === 'localeats-offline-queue') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: 'TRIGGER_OFFLINE_SYNC' });
        });
      })
    );
  }
});
