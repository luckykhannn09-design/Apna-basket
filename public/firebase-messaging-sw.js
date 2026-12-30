/* Apna Basket Background Push & Lock-Screen New Order Alert Service Worker */
const CACHE_NAME = 'apna-basket-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(['/icon.svg', '/manifest.webmanifest']))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Handle standard Web Push / Firebase Cloud Messaging background payloads
self.addEventListener('push', (event) => {
  let payload = {
    title: '🔔 आपका नया ऑर्डर आया है! — Apna Basket',
    body: 'A customer just placed a new order. Tap to accept!',
    orderId: '',
    customerName: '',
    totalAmount: '',
  };

  if (event.data) {
    try {
      const json = event.data.json();
      const notif = json.notification || {};
      const data = json.data || {};
      payload = {
        title: notif.title || data.title || payload.title,
        body: notif.body || data.body || payload.body,
        orderId: data.orderId || '',
        customerName: data.customerName || '',
        totalAmount: data.totalAmount || '',
      };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icon.svg',
      badge: '/icon.svg',
      tag: payload.orderId ? `apna-order-${payload.orderId}` : 'apna-new-order',
      renotify: true,
      requireInteraction: true,
      vibrate: [400, 150, 400, 150, 600, 150, 400],
      data: {
        orderId: payload.orderId,
        actionUrl: `/?panel=seller&orderId=${encodeURIComponent(payload.orderId)}`,
      },
      actions: [
        { action: 'accept', title: 'Accept Order' },
        { action: 'view', title: 'View Order' },
      ],
    })
  );
});

// Handle messages from the foreground app to raise lock-screen notifications
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'APNA_NEW_ORDER_ALERT') {
    const { orderId, title, body } = event.data;
    self.registration.showNotification(title || 'New Order Alert — Apna Basket', {
      body: body || 'Tap to view and accept order',
      icon: '/icon.svg',
      badge: '/icon.svg',
      tag: `apna-order-${orderId || 'live'}`,
      renotify: true,
      requireInteraction: true,
      vibrate: [450, 150, 450, 150, 650],
      data: { orderId },
      actions: [
        { action: 'accept', title: 'Accept Order' },
        { action: 'view', title: 'View Order' },
      ],
    });
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const orderId = event.notification.data?.orderId || '';
  const action = event.action || 'view';
  const targetUrl = `/?panel=seller&orderId=${encodeURIComponent(orderId)}&action=${encodeURIComponent(action)}`;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({ type: 'APNA_ORDER_ACTION', orderId, action });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
