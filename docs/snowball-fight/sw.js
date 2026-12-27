// Keeps a copy of the game on the device, so solo play also works without internet.
// The newest version always wins when there is a connection. Change N when files are renamed or removed.
// The old address /manjeru/, where the Windows app starts, uses this file too: HERE is the address in use, HOME has the files.
const N = 6, HERE = self.registration.scope, HOME = new URL('/snowball-fight/', HERE).href, NAME = HERE === HOME ? 'snowball-fight-' : 'manjeru-', V = NAME + N;
const CORE = ['./', 'style.css', 'logo.webp', 'chars.webp', 'wear.webp', 'manifest.webmanifest', 'privacy.html', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['main', 'sim', 'map', 'props', 'body', 'world', 'geo', 'fx', 'kid', 'suits', 'goods', 'shop', 'audio', 'net', 'ui', 'share', 'save', 'input'].map(f => `js/${f}.js`),
  ...['three.module.min', 'three.core.min', 'peerjs.min'].map(f => `vendor/${f}.js`), ...[0, 1, 2, 3].map(i => `maps/${i}.webp`),
  ...['latin-500', 'latin-700', 'latin-800', 'ml-500', 'ml-700', 'ml-800'].map(f => `fonts/baloo-${f}.woff2`)].map(f => new URL(f, HOME).href); if (HERE !== HOME) CORE.push(HERE, HERE + 'manifest.webmanifest');
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(NAME) && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || !(u.href.startsWith(HERE) || u.href.startsWith(HOME))) return;
  const key = r.mode === 'navigate' && !u.pathname.endsWith('.html') ? HERE : r;
  if (/\/(vendor|fonts)\//.test(u.pathname)) { e.respondWith(caches.match(key, {ignoreSearch: true}).then(m => m || fetch(r))); return; } // these never change
  if (/\/music\/.*\.aac$/.test(u.pathname)) { e.respondWith(caches.open(V).then(async c => { const m = await c.match(key, {ignoreSearch: true}); if (m) return m; const a = await fetch(r); if (a.ok && a.status === 200) e.waitUntil(c.put(key, a.clone())); return a; })); return; } // a track is kept after it was played once
  e.respondWith(caches.open(V).then(async c => {
    const old = await c.match(key, {ignoreSearch: true}), net = fetch(r, {cache: 'no-cache'}).then(a => { if (a.ok && a.status === 200) c.put(key, a.clone()); return a; });
    if (!old) return net; let done; const slow = new Promise(s => { done = setTimeout(() => s(old), 3500); }); return Promise.race([net.catch(() => old), slow]).finally(() => clearTimeout(done));
  }));
});
