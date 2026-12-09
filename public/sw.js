// Trade Pursuit service worker: shows reminder notifications, handles their buttons
// (Done, Snooze) and opens the app when one is tapped. It doesn't cache pages.
const API = new URL(self.location).searchParams.get('api') || '/api';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  // iOS revokes permission for pushes that show nothing, so always show something
  e.waitUntil(self.registration.showNotification(d.title || 'Trade Pursuit', {
    body: d.body || 'You have a reminder',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    timestamp: Date.now(),
    actions: (d.actions || []).slice(0, 3), // shown on desktop and Android; iPhone opens the snooze sheet instead
    data: { url: d.url || '/todos', token: d.token || null },
  }));
});

const openApp = async (path) => {
  const url = new URL(path || '/todos', self.location.origin).href;
  const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const open = all.find((c) => c.url.startsWith(self.location.origin));
  if (open) { await open.focus(); return open.navigate(url).catch(() => open.postMessage({ type: 'open', url })); }
  return self.clients.openWindow(url);
};

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { url, token } = e.notification.data || {};
  if (e.action && token) {
    e.waitUntil(fetch(`${API}/push/action`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, action: e.action }) })
      .then((r) => (r.ok ? null : openApp(url)))
      .catch(() => openApp(url)));
    return;
  }
  e.waitUntil(openApp(url));
});
