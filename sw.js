// Only for iPhones older than iOS 18.4. Newer ones show the message themselves.
self.addEventListener('push', e => {
  const n = e.data.json().notification;
  e.waitUntil(self.registration.showNotification(n.title, { body: n.body, data: n.navigate }));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.openWindow(e.notification.data)); });
