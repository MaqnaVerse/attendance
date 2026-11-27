/* MAQNA Attendance — service worker (untuk "Install app" di Android + notifikasi telefon).
   Halaman pembungkus + ikon disimpan supaya app boleh dibuka; data sebenar sentiasa dari internet (Google Apps Script).
   Tiada sambungan → paparkan offline.html. Tukar VERSION bila fail di sini dikemas kini. */
const VERSION = 'maqna-v2';
const SHELL = ['./', './index.html', './offline.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-192.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;   // Google / data: terus ke internet
  if (req.mode === 'navigate') {
    // halaman: sentiasa dari internet (versi terkini)
    e.respondWith(fetch(req).catch(() => caches.match('./offline.html')));   // app perlukan internet — tanpa talian tunjuk offline.html
    return;
  }
  e.respondWith(caches.match(req).then(r => r || fetch(req)));
});

/* Notifikasi telefon (Firebase Cloud Messaging → Web Push). Server hantar mesej "data" sahaja:
   { title, body, tab, tag }. iPhone wajib tunjuk notifikasi untuk setiap push — jadi sentiasa showNotification. */
self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (err) { p = { data: { body: e.data ? e.data.text() : '' } }; }
  const d = p.data || {}, n = p.notification || {};
  const title = d.title || n.title || 'MAQNA Attendance';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || n.body || '',
    icon: './icons/icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { tab: d.tab || '' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const tab = (e.notification.data && e.notification.data.tab) || '';
  const scope = new URL(self.registration.scope).pathname;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(w => new URL(w.url).pathname.indexOf(scope) === 0);
    if (c) { c.postMessage({ maqnaTab: tab }); return c.focus(); }
    return self.clients.openWindow('./?source=push' + (tab ? '&tab=' + encodeURIComponent(tab) : ''));
  }));
});
