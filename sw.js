/* JARVIS OMEGA · Service Worker: Push-Mitteilungen */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'JARVIS', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'JARVIS OMEGA', { body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { for (const c of l) { if ('focus' in c) { c.navigate(url); return c.focus(); } } return self.clients.openWindow(url); }));
});

/* AETHRON · Schnellstart: unveränderliche Bibliotheken (Cesium 1.124, Schriften, lib/) aus dem Gerätespeicher,
   eigene Skripte sofort aus dem Speicher und im Hintergrund aktualisiert. Seiten, API und Kartenkacheln immer frisch. */
const STATIC = 'ae-static-1', CODE = 'ae-code-1';
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const immutable = /cesium\.com\/downloads\/cesiumjs\/releases\/\d/.test(r.url) || u.hostname === 'fonts.gstatic.com' || (u.origin === location.origin && /\/lib\//.test(u.pathname));
  const code = u.origin === location.origin && /\/v2\/.+\.(js|css)$/.test(u.pathname);
  if (immutable) e.respondWith(caches.open(STATIC).then(c => c.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }))));
  else if (code) e.respondWith(caches.open(CODE).then(c => c.match(r).then(hit => { const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => hit); return hit || net; })));
});
