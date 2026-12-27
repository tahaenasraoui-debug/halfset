// Keeps the browser version on the device, so it opens without a connection. tools/offline.mjs fills in the list after a build.
// Every file goes in under the hash of what it holds, so an old copy is never mistaken for a new one. For the same reason the server is always asked (no-cache): some hosts let the browser reuse a file for minutes after it changed.
const FILES = {};
const STORE = 'halfset', BASE = new URL('./', location).pathname, PAGE = new URL('./index.html', location).href;
const keyOf = path => (Object.hasOwn(FILES, path) ? `${location.origin}${BASE}${path}?${FILES[path]}` : null), pathOf = url => (url.origin === location.origin && url.pathname.startsWith(BASE) ? decodeURIComponent(url.pathname.slice(BASE.length)) : null);

async function take(c, path) { const k = keyOf(path); if (!k || (await c.match(k))) return; const r = await fetch(BASE + path, { cache: 'no-cache' }); if (r.status !== 200) throw new Error(path); await c.put(k, r); }
// The page is kept together with the code it asks for. If one of them is missing nothing changes, and the next visit tries again.
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(STORE), r = await fetch(PAGE, { cache: 'no-cache' }), html = await r.clone().text(), code = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => pathOf(new URL(m[1], PAGE)));
  if (!code.length || code.some(p => !keyOf(p))) throw new Error('This page belongs to another version.');
  await Promise.all(code.map(p => take(c, p))); await c.put(`${PAGE}?${FILES['index.html']}`, r);
})()));
// The old version is gone from every tab by now, and so are its files.
self.addEventListener('activate', e => e.waitUntil((async () => {
  const c = await caches.open(STORE), now = new Set(Object.keys(FILES).map(keyOf)); for (const q of await c.keys()) if (!now.has(q.url)) await c.delete(q);
  await self.clients.claim();
})()));
// The app says what it has loaded so far. The code of every page is kept at once, pictures and food from the second visit on. Maps and the screenshot reader are large, so they are kept when they are used.
self.addEventListener('message', e => e.waitUntil((async () => {
  const { used = [], more = 0 } = e.data ?? {}, c = await caches.open(STORE), files = Object.keys(FILES), want = new Set([...used.map(u => pathOf(new URL(u))), ...(more > 0 ? files.filter(p => p.startsWith('_expo/')) : []), ...(more > 1 ? files.filter(p => !/^(map|ocr)\//.test(p)) : [])]);
  for (const p of want) if (p && p !== 'index.html') try { await take(c, p); } catch { return; }
})()));
self.addEventListener('fetch', e => {
  const q = e.request, path = pathOf(new URL(q.url)); if (q.method !== 'GET' || path === null || q.headers.has('range')) return;
  if (q.mode === 'navigate') return e.respondWith((async () => {
    // Fresh when there is a connection, kept when there is none or it takes too long.
    const had = await caches.match(`${PAGE}?${FILES['index.html']}`), net = fetch(q.url, { cache: 'no-cache', redirect: 'manual' }); if (!had) return net;
    return Promise.race([net, new Promise((_, no) => { setTimeout(no, 3000); })]).then(r => (r.ok || r.type === 'opaqueredirect' ? r : had), () => had);
  })());
  const k = keyOf(path); if (!k) return;
  e.respondWith((async () => { const c = await caches.open(STORE), had = await c.match(k); if (had) return had; const r = await fetch(q, { cache: 'no-cache' }); if (r.status === 200) e.waitUntil(c.put(k, r.clone())); return r; })());
});
