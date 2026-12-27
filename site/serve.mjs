// Shows the finished website the way the real server does, security rules included.
//   node site/serve.mjs [port] [--dir=folder]                 like server/Caddyfile
//   node site/serve.mjs [port] [--dir=folder] --github=/repo  like GitHub Pages: in a folder, with 404.html, without rules of its own
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
const args = process.argv.slice(2), opt = k => args.find(a => a.startsWith(`--${k}=`))?.split('=')[1], hub = opt('github'), port = Number(args.find(a => /^\d+$/.test(a)) ?? 8090);
const dist = resolve(opt('dir') ?? join(import.meta.dirname, 'dist')), caddy = readFileSync(join(import.meta.dirname, '../server/Caddyfile'), 'utf8'), [app, site] = [...caddy.matchAll(/Content-Security-Policy "([^"]+)"/g)].map(m => m[1]);
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.wasm': 'application/wasm', '.txt': 'text/plain', '.xml': 'application/xml', '.ico': 'image/x-icon' };
const file = f => existsSync(f) && statSync(f).isFile(), folder = f => existsSync(f) && statSync(f).isDirectory();
createServer((q, r) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), code = 200, more;
  if (hub) { if (p === hub) return r.writeHead(301, { location: `${hub}/` }).end(); if (!p.startsWith(`${hub}/`)) return r.writeHead(404).end('Not a page of this site'); p = p.slice(hub.length); more = { 'cache-control': 'max-age=600', 'access-control-allow-origin': '*' }; }
  const inApp = p === '/app' || p.startsWith('/app/'); let f = join(dist, p);
  if (hub && !file(f) && file(`${f}.html`)) f += '.html';
  if (folder(f)) { if (!p.endsWith('/')) return r.writeHead(hub ? 301 : 308, { location: `${hub ?? ''}${p}/` }).end(); f = join(f, 'index.html'); }
  if (!file(f)) { f = join(dist, inApp && !hub ? 'app/index.html' : '404.html'); code = inApp && !hub ? 200 : 404; }
  more ??= { 'content-security-policy': inApp ? app : site, 'x-content-type-options': 'nosniff', ...(inApp ? { 'cache-control': /^\/app\/(_expo\/static|assets)\//.test(p) ? 'public, max-age=31536000, immutable' : 'no-cache' } : {}) };
  const b = readFileSync(f), h = { 'content-type': T[extname(f)] ?? 'application/octet-stream', 'accept-ranges': 'bytes', ...more }, m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? '');
  if (m) { const a = +m[1], z = m[2] ? Math.min(+m[2], b.length - 1) : b.length - 1; return r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${z}/${b.length}`, 'content-length': z - a + 1 }).end(b.subarray(a, z + 1)); }
  r.writeHead(code, { ...h, 'content-length': b.length }).end(b);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}${hub ?? ''}/`));
