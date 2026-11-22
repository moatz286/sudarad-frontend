importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyA7-ICBCiLnXD_lGA7FNqAFzPwgGgJkgkg',
  authDomain: 'sudarad-6cc9f.firebaseapp.com',
  projectId: 'sudarad-6cc9f',
  storageBucket: 'sudarad-6cc9f.firebasestorage.app',
  messagingSenderId: '287157809879',
  appId: '1:287157809879:web:a8dbdc9708b149bfadb692',
});

const messaging = firebase.messaging();

// Handle background messages
messaging.onBackgroundMessage((payload) => {
  const { title, body, icon } = payload.notification ?? {};
  self.registration.showNotification(title ?? 'Sudarad', {
    body: body ?? '',
    icon: icon ?? '/favicon.svg',
    badge: '/favicon.svg',
    data: payload.data ?? {},
  });
});

// Open app or focus existing tab on notification click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // data.path is what the backend sends (data.url is the older name). Only
  // same-origin in-app paths are followed; anything else falls back to '/'.
  const raw = event.notification.data?.path ?? event.notification.data?.url ?? '/';
  const url = typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      return clients.openWindow(url);
    }),
  );
});
