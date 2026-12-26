import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { createApp } from './app.ts';

const e = process.env, live = e.NODE_ENV === 'production', stop = (m: string): never => { console.error(m); process.exit(1); };
const dir = e.DATA_DIR ?? join(import.meta.dirname, '.data'); process.umask(0o077); mkdirSync(dir, { recursive: true, mode: 0o700 });
function key(): Buffer {
  if (e.DATA_KEY) { const k = Buffer.from(e.DATA_KEY, 'base64'); return k.length === 32 ? k : stop('DATA_KEY must be 32 bytes in base64. Make one with: openssl rand -base64 32'); }
  if (live) stop('Set DATA_KEY. Make one with: openssl rand -base64 32. Keep a copy: without it the saved data cannot be read.');
  const f = join(dir, 'dev.key'); if (!existsSync(f)) { writeFileSync(f, randomBytes(32), { mode: 0o600 }); chmodSync(f, 0o600); } return readFileSync(f);
}
if (live && !(e.MAIL_URL && e.MAIL_KEY && e.MAIL_FROM)) stop('Set MAIL_URL, MAIL_KEY and MAIL_FROM so codes can be sent.');
if (live && !e.CONTACT) stop('Set CONTACT to the name and address of whoever runs this. The privacy page has to say it.');
if (e.MAIL_URL && !e.MAIL_URL.startsWith('https://')) stop('MAIL_URL must start with https://');
/** Works with email services that take { from, to, subject, text } and a bearer key, such as Resend. */
const mail = async (to: string, subject: string, text: string) => {
  if (!e.MAIL_URL) { console.log(`\n--- email to ${to}\n${subject}\n\n${text}\n---`); return; }
  const r = await fetch(e.MAIL_URL, { method: 'POST', headers: { authorization: `Bearer ${e.MAIL_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: e.MAIL_FROM, to: [to], subject, text }), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`mail ${r.status}`);
};
const app = createApp({ db: join(dir, 'halfset.db'), key: key(), mail, trustProxy: e.TRUST_PROXY === '1', origins: e.ALLOW_ORIGINS?.split(',').map((x: string) => x.trim()).filter(Boolean), log: l => console.log(new Date().toISOString(), l), contact: e.CONTACT });
const srv = createServer({ requestTimeout: 30000, headersTimeout: 10000, keepAliveTimeout: 10000, maxHeaderSize: 8192 }, (a, b) => { void app.handler(a, b); });
srv.maxConnections = 2000;
// Without a proxy in front there is no encryption, so only this machine can connect unless HOST says otherwise.
const port = Number(e.PORT ?? 8787), host = e.HOST ?? '127.0.0.1';
srv.listen(port, host, () => console.log(`Halfset server on http://${host}:${port}`));
const t = setInterval(app.clean, 3600000); t.unref();
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { srv.close(() => { app.close(); process.exit(0); }); setTimeout(() => process.exit(0), 5000).unref(); });
