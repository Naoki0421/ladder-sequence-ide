// ネットがあるときは新しいものを、ないときは前に開いたものを使う
const NAME = 'ladder-ide-2';
const FILES = ['./', 'index.html', 'engine.js', 'lessons.js', 'ui.js', 'qrcode.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ladder-ide-') && k !== NAME).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), font = u.hostname === 'fonts.gstatic.com' || u.hostname === 'fonts.googleapis.com';
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !font)) return;
  // ?v=… は版のしるし。しまうときは外して、いつも1つだけ残す
  const key = font ? e.request : u.origin + u.pathname;
  const net = () => fetch(e.request, font ? {} : { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(NAME).then(c => c.put(key, k)); } return r; });
  const old = () => caches.match(key);
  e.respondWith(font ? old().then(r => r || net()) : net().catch(() => old().then(r => r || Response.error())));
});
