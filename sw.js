// Opens the program from the copy saved on the phone, so it works with no signal,
// and fetches any newer version in the background for the next time it opens.
// Only the page itself is kept here. Programs and changes are in the page's own storage.
const CACHE = 'program-1';
const SHELL = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png'];
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(names => Promise.all(names.filter(n => n.startsWith('program-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), font = FONTS.includes(url.origin);
  if (e.request.method !== 'GET' || !(font || url.href.startsWith(self.registration.scope))) return;
  const key = e.request.mode === 'navigate' ? self.registration.scope : e.request;
  const cache = caches.open(CACHE);
  const saved = cache.then(c => c.match(key));
  const fresh = saved.then(async hit => {
    if (font && hit) return hit; // font files never change
    const r = await (font ? fetch(e.request) : fetch(e.request.mode === 'navigate' ? key : e.request, { cache: 'no-cache' }));
    if (r.ok || r.type === 'opaque') await (await cache).put(key, r.clone());
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(saved.then(hit => hit || fresh));
});
