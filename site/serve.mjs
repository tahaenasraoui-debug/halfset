// Shows site/dist the way the real server does, security headers included. node site/serve.mjs [port]
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
const dist = join(import.meta.dirname, 'dist'), caddy = readFileSync(join(import.meta.dirname, '../server/Caddyfile'), 'utf8'), [app, site] = [...caddy.matchAll(/Content-Security-Policy "([^"]+)"/g)].map(m => m[1]);
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.wasm': 'application/wasm', '.txt': 'text/plain', '.xml': 'application/xml', '.ico': 'image/x-icon' };
const port = Number(process.argv[2] ?? 8090);
createServer((q, r) => {
  const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), inApp = p === '/app' || p.startsWith('/app/'); let f = join(dist, p), code = 200;
  if (existsSync(f) && statSync(f).isDirectory()) { if (!p.endsWith('/')) return r.writeHead(308, { location: `${p}/` }).end(); f = join(f, 'index.html'); }
  if (!existsSync(f)) { f = join(dist, inApp ? 'app/index.html' : '404.html'); code = inApp ? 200 : 404; }
  const b = readFileSync(f), h = { 'content-type': T[extname(f)] ?? 'application/octet-stream', 'content-security-policy': inApp ? app : site, 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes', ...(inApp ? { 'cache-control': /^\/app\/(_expo\/static|assets)\//.test(p) ? 'public, max-age=31536000, immutable' : 'no-cache' } : {}) }, m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? '');
  if (m) { const a = +m[1], z = m[2] ? Math.min(+m[2], b.length - 1) : b.length - 1; return r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${z}/${b.length}`, 'content-length': z - a + 1 }).end(b.subarray(a, z + 1)); }
  r.writeHead(code, { ...h, 'content-length': b.length }).end(b);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
