/* eslint-disable no-undef */
/*
 * DoodhTrack Firebase Cloud Messaging Service Worker
 *
 * Push notifications are only active after Firebase Web Push credentials
 * (apiKey, projectId, messagingSenderId, appId, VAPID key) are configured.
 * The host application sends the public Firebase web config to this worker
 * via postMessage({ type: 'INIT_FIREBASE', config: ... }) after startup.
 */

let firebaseInitialized = false;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'INIT_FIREBASE' && !firebaseInitialized) {
    const config = event.data.config;
    if (config && config.apiKey && config.projectId && config.messagingSenderId && config.appId) {
      try {
        importScripts('https://www.gstatic.com/firebasejs/11.1.0/firebase-app-compat.js');
        importScripts('https://www.gstatic.com/firebasejs/11.1.0/firebase-messaging-compat.js');
        firebase.initializeApp(config);
        const messaging = firebase.messaging();
        messaging.onBackgroundMessage((payload) => {
          const title = (payload.notification && payload.notification.title) || 'DoodhTrack';
          const options = {
            body: (payload.notification && payload.notification.body) || 'You have a delivery update.',
            icon: '/icon.svg',
            badge: '/icon.svg',
            data: payload.data || {},
          };
          self.registration.showNotification(title, options);
        });
        firebaseInitialized = true;
      } catch (err) {
        console.warn('[DoodhTrack SW] FCM initialization skipped:', err);
      }
    }
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
