'use strict';
// No fetch handler or page cache. Opening a reminder always loads the current tracker.
self.addEventListener('push', event => {
  const item = event.data?.json();
  if (!item || !item.title || !item.body || Date.now() >= item.until) return;
  event.waitUntil(self.registration.showNotification(item.title, {
    body: item.body, tag: 'fieldnote-' + item.tag,
    icon: new URL('assets/fieldnote-192.png', self.registration.scope).href,
    data: {date: item.date}
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const date = event.notification.data?.date;
  const link = new URL(self.registration.scope);
  link.hash = /^\d{4}-\d{2}-\d{2}$/.test(date) ? 'calendar/' + date : 'calendar';
  event.waitUntil(clients.openWindow(link.href));
});
