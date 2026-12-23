// Device preference only. This stores one boolean locally, never an account,
// order, image, token, or server request. Serialize writes so the latest wins.
let pending=Promise.resolve();
export function syncNotificationDataSaver(enabled:boolean):void{
  if(typeof window==="undefined"||!("caches" in window))return;
  pending=pending.catch(()=>{}).then(async()=>{
    const cache=await window.caches.open("localeats-notification-settings-v1");
    await cache.put(new URL("/__localeats-notification-data-saver",window.location.origin),new Response(String(enabled)));
  }).catch(()=>{});
}
