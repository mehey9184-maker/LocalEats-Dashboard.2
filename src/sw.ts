/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import { precacheAndRoute, matchPrecache } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { freshAppShell } from './utils/appUpdate';

declare const self: ServiceWorkerGlobalScope;
declare const __MERCHANT_APP_BUILD_ID__: string;
self.addEventListener("message", event=>{
  if(event.data?.type==="merchant-app-build"&&event.ports[0])event.ports[0].postMessage({type:"merchant-app-build",build:__MERCHANT_APP_BUILD_ID__});
});

// A reload/open must revalidate the application document. Keep the existing
// offline shell and hashed static assets; never intercept API requests.
registerRoute(({request, url, sameOrigin}) => sameOrigin && request.mode === 'navigate' &&
  (url.pathname === '/' || url.pathname === '/index.html'),
  ({request}) => freshAppShell(request, fetch, () => matchPrecache('/index.html')));

// Precache generated assets
precacheAndRoute(self.__WB_MANIFEST || []);

self.skipWaiting();
clientsClaim();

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
