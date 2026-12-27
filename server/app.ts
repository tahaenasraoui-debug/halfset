import { argon2, createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import { deletePage, deletedPage, codePage, privacyPage } from './pages.ts';

export interface Options {
  db: string; /** 32 random bytes, kept outside the database. */ key: Buffer;
  mail: (to: string, subject: string, text: string) => Promise<void>;
  now?: () => number; /** Only behind a proxy that sets X-Forwarded-For itself. */ trustProxy?: boolean;
  /** Websites allowed to call the API. Phone apps do not need this. */ origins?: string[];
  log?: (line: string) => void; contact?: string;
}
const zip = promisify(gzip), unzip = promisify(gunzip);
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const RULES = { idle: 90 * DAY, life: 365 * DAY, code: 15 * MIN, tries: 5, /** Ten years of daily training and about 14 foods a day fit in this. */ doc: 16 * 1024 * 1024, parts: 500_000, small: 4096, unzipped: 24 * 1024 * 1024, /** Wrong or right, per hour, from networks the owner never used. High, so that shutting someone out takes hundreds of addresses. */ guesses: 1000, /** Most that half-sent uploads, or half-read downloads, may hold in memory. */ held: 64 * 1024 * 1024 };
class Fail extends Error { status: number; code: string; wait?: number; constructor(status: number, code: string, wait?: number) { super(code); this.status = status; this.code = code; this.wait = wait; } }

const sha = (x: string) => createHash('sha256').update(x).digest('hex');
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/* Passwords. Argon2id at an OWASP setting. A few at a time, so a flood of sign-ins cannot use up the memory. */
const hashRaw = (pw: string, salt: Buffer) => new Promise<Buffer>((ok, no) => argon2('argon2id', { message: pw, nonce: salt, parallelism: 1, tagLength: 32, memory: 19456, passes: 2 }, (e, k) => (e ? no(e) : ok(Buffer.from(k)))));
const queue = (max: number, line: number) => { let running = 0; const waiting: (() => void)[] = []; return async <T>(f: () => Promise<T>): Promise<T> => {
  if (running >= max) { if (waiting.length >= line) throw new Fail(503, 'busy', 5); await new Promise<void>(r => waiting.push(r)); } else running++;
  try { return await f(); } finally { const n = waiting.shift(); if (n) n(); else running--; }
}; };
const slot = queue(4, 100), heavy = queue(2, 60);
const hash = async (pw: string) => { const salt = randomBytes(16); return `argon2id$19456$2$1$${salt.toString('base64')}$${(await slot(() => hashRaw(pw, salt))).toString('base64')}`; };
const DUMMY = `argon2id$19456$2$1$${randomBytes(16).toString('base64')}$${randomBytes(32).toString('base64')}`;
const check = async (pw: string, stored: string | undefined) => { const p = (stored ?? DUMMY).split('$'), got = await slot(() => hashRaw(pw, Buffer.from(p[4], 'base64'))); return timingSafeEqual(got, Buffer.from(p[5], 'base64')) && !!stored; };

const COMMON = ['password', 'passwort', 'motdepasse', 'contrasena', 'qwerty', 'azerty', 'letmein', 'welcome', 'iloveyou', 'admin', 'monkey', 'dragon', 'football', 'baseball', 'sunshine', 'princess', 'superman', 'batman', 'trustno', 'changeme', 'abc', 'asdf', 'zxcv', 'halfset', 'correcthorsebatterystaple', 'secret', 'login', 'master', 'hello', 'test'];
/** Length does most of the work. This catches long passwords that are still among the first guesses. */
export function weak(pw: string, email: string): boolean {
  const raw = pw.toLowerCase().replace(/[\s_.,!-]/g, ''), n = [...pw].length;
  if (new Set(raw).size < 5 || /^(.{1,8})\1+.{0,7}$/u.test(raw) || (/^\d+$/.test(raw) && n < 20)) return true;
  let s = raw.replace(/@/g, 'a').replace(/0/g, 'o').replace(/\$/g, 's').replace(/3/g, 'e').replace(/1/g, 'i'), hit = false;
  for (const w of [email.split('@')[0].replace(/[\s_.,!-]/g, ''), ...COMMON]) if (w.length >= 3 && s.includes(w)) { hit = true; s = s.split(w).join(''); }
  // A common word with only digits, symbols or a letter or two around it.
  return hit && s.replace(/[\x20-\x60\x7b-\x7f]/g, '').length < 4;
}
const emailOf = (x: unknown): string => { const e = typeof x === 'string' ? x.normalize('NFKC').trim().toLowerCase() : ''; if (e.length > 254 || !/^[^\s@<>"',;:\\()[\]\u0000-\u001f\u007f]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/u.test(e)) throw new Fail(400, 'email'); return e; };
const passOf = (x: unknown): string => { if (typeof x !== 'string' || x.length > 256) throw new Fail(400, 'password'); return x.normalize('NFKC'); };
const newPass = (x: unknown, email: string): string => { const p = passOf(x); if ([...p].length < 15) throw new Fail(400, 'short'); if (weak(p, email)) throw new Fail(400, 'common'); return p; };
/** Four million bytes of "{}" would take hundreds of megabytes once parsed, so objects are counted first. */
const parts = (b: Buffer) => { let n = 0; for (let i = 0; i < b.length; i++) if (b[i] === 123 || b[i] === 91) n++; return n; };
/** "2001:db8::a" and "2001:0db8:0:0::b" are one home. */
export const homeOf = (a: string): string => { const [x, y] = a.split('::'), l = x ? x.split(':') : [], r = y ? y.split(':') : [], all = a.includes('::') ? [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill('0'), ...r] : l; return all.slice(0, 4).map(p => (parseInt(p, 16) || 0).toString(16)).join(':'); };
const codeOf = (x: unknown): string => (typeof x === 'string' ? x.replace(/\D/g, '').slice(0, 20) : '');

export function createApp(o: Options) {
  if (o.key.length !== 32) throw new Error('The data key must be 32 bytes.');
  const now = o.now ?? Date.now, log = o.log ?? (() => {});
  const dataKey = createHmac('sha256', o.key).update('halfset data v1').digest(), codeKey = createHmac('sha256', o.key).update('halfset codes v1').digest();
  const db = new DatabaseSync(o.db);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON; PRAGMA busy_timeout=3000; PRAGMA synchronous=NORMAL;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, pass TEXT NOT NULL, created INTEGER NOT NULL, rev INTEGER NOT NULL DEFAULT 0, doc BLOB) STRICT;
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, device TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL) STRICT;
    CREATE INDEX IF NOT EXISTS s_user ON sessions(user);
    CREATE TABLE IF NOT EXISTS tickets(id TEXT PRIMARY KEY, email TEXT NOT NULL, kind TEXT NOT NULL, hash TEXT NOT NULL, pass TEXT, until INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0) STRICT;
    CREATE TABLE IF NOT EXISTS hits(k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL) STRICT;`);
  const q = <T = Record<string, any>>(sql: string) => { const s = db.prepare(sql); return { get: (...a: any[]) => s.get(...a) as T | undefined, all: (...a: any[]) => s.all(...a) as T[], run: (...a: any[]) => s.run(...a) }; };
  const Q = {
    user: q('SELECT id,email,pass,created,rev FROM users WHERE email=?'), byId: q('SELECT id,email,pass,created,rev FROM users WHERE id=?'), doc: q('SELECT rev,doc FROM users WHERE id=?'), addUser: q('INSERT INTO users(id,email,pass,created) VALUES(?,?,?,?)'), setPass: q('UPDATE users SET pass=? WHERE id=?'), delUser: q('DELETE FROM users WHERE id=?'),
    put: q('UPDATE users SET doc=?, rev=rev+1 WHERE id=? AND rev=?'),
    addS: q('INSERT INTO sessions VALUES(?,?,?,?,?,?)'), getS: q('SELECT * FROM sessions WHERE hash=?'), seen: q('UPDATE sessions SET seen=? WHERE hash=?'), listS: q('SELECT id,device,created,seen,hash FROM sessions WHERE user=? ORDER BY seen DESC'), delS: q('DELETE FROM sessions WHERE hash=?'), delSid: q('DELETE FROM sessions WHERE id=? AND user=?'), delAll: q('DELETE FROM sessions WHERE user=?'), delOther: q('DELETE FROM sessions WHERE user=? AND hash<>?'),
    setC: q('INSERT INTO tickets VALUES(?,?,?,?,?,?,0)'), getC: q('SELECT * FROM tickets WHERE id=? AND email=? AND kind=?'), tryC: q('UPDATE tickets SET tries=tries+1 WHERE id=?'), delC: q('DELETE FROM tickets WHERE email=? AND kind=?'), delCs: q('DELETE FROM tickets WHERE email=?'),
    hit: q('INSERT INTO hits VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN until<=? THEN 1 ELSE n+1 END, until=CASE WHEN until<=? THEN excluded.until ELSE until END RETURNING n, until'), getH: q('SELECT n, until FROM hits WHERE k=?'), setH: q('INSERT INTO hits VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET n=excluded.n, until=excluded.until'), delH: q('DELETE FROM hits WHERE k=?'),
  };
  /* Keys in the rate table are hashed, so it never holds an address or an email in the clear. */
  const keyed = (...x: string[]) => createHmac('sha256', codeKey).update(x.join('|')).digest('base64url').slice(0, 24);
  /** True when this is still within the limit. */
  const under = (what: string, who: string, max: number, span: number) => { const t = now(), r = Q.hit.get(keyed(what, who), t + span, t, t)!; return r.n <= max; };
  const limit = (what: string, who: string, max: number, span: number) => { if (!under(what, who, max, span)) throw new Fail(429, 'slow', Math.ceil(span / 1000)); };
  /* Wrong passwords slow down whoever is guessing: free up to 5, then 2, 4, 8 seconds and so on, at most 15 minutes. It counts per email and network,
     so a stranger cannot lock the owner out. Real and unknown emails act the same. */
  const gate = (key: string) => { const r = Q.getH.get(key); if (r && r.n >= 5 && r.until > now()) throw new Fail(429, 'slow', Math.ceil((r.until - now()) / 1000)); };
  const miss = (key: string) => { const r = Q.getH.get(key), n = (r && r.until > now() - DAY ? r.n : 0) + 1; Q.setH.run(key, n, n < 5 ? now() : now() + Math.min(15 * MIN, 2 ** (n - 4) * 1000)); };
  /* Networks the owner has signed in from. They keep working while someone else is guessing or asking for codes. */
  const trust = (email: string, net: string) => { Q.setH.run(keyed('ok', email, net), 1, now() + 90 * DAY); Q.delH.run(keyed('fail', email, net)); };
  const trusted = (email: string, net: string) => (Q.getH.get(keyed('ok', email, net))?.until ?? 0) > now();
  /** A few emails an hour for each network, and a ceiling on what all strangers together can send to one inbox. */
  const mayMail = (email: string, net: string) => { if (!under('mail', `${email}|${net}`, 5, HOUR) || (!trusted(email, net) && !under('mails', email, 15, HOUR))) throw new Fail(429, 'mails', 3600); };

  const send = (to: string, subject: string, text: string) => { setImmediate(() => { o.mail(to, subject, text).catch(() => log('mail failed')); }); };
  /** The code goes to the inbox and the ticket to whoever asked. Both are needed, so nobody can use up or replace a code someone else asked for. */
  const mailCode = (email: string, kind: string, pass: string | null, subject: string, text: (c: string) => string, deliver = true): string => {
    const c = String(randomInt(0, 10 ** 10)).padStart(10, '0'), ticket = randomBytes(18).toString('base64url');
    Q.setC.run(sha(ticket), email, kind, createHmac('sha256', codeKey).update(`${kind}|${email}|${ticket}|${c}`).digest('hex'), pass, now() + RULES.code);
    if (deliver) send(email, subject, text(`${c.slice(0, 5)} ${c.slice(5)}`));
    return ticket;
  };
  const ticketOf = (x: unknown): string => (typeof x === 'string' && /^[\w-]{24}$/.test(x) ? x : '-');
  /** Uses a code up. A wrong one counts, and after five the code is dead. */
  const useCode = (email: string, kind: string, ticket: string, code: string) => {
    const id = sha(ticket), r = Q.getC.get(id, email, kind), got = createHmac('sha256', codeKey).update(`${kind}|${email}|${ticket}|${code}`).digest('hex');
    if (r) Q.tryC.run(id);
    if (!r || r.until <= now() || r.tries >= RULES.tries || !same(got, r.hash)) throw new Fail(400, 'code');
    Q.delC.run(email, kind); return r;
  };
  const deviceOf = (x: unknown) => (typeof x === 'string' ? x.replace(/[^\p{L}\p{N} .,'()+-]/gu, '').trim().slice(0, 40) : '') || 'Unknown device';
  const open = (user: string, device: unknown) => {
    const token = randomBytes(32).toString('base64url'), t = now();
    Q.addS.run(sha(token), randomUUID(), user, deviceOf(device), t, t);
    // Twenty devices is plenty. The ones unused the longest go first.
    for (const s of Q.listS.all(user).slice(20)) Q.delS.run(s.hash);
    return token;
  };
  const who = (req: IncomingMessage) => {
    const m = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? ''), h = m && sha(m[1]), s = h ? Q.getS.get(h) : undefined, t = now();
    if (!s || !h) throw new Fail(401, 'signin');
    if (t - s.seen > RULES.idle || t - s.created > RULES.life) { Q.delS.run(h); throw new Fail(401, 'signin'); }
    if (t - s.seen > HOUR) Q.seen.run(t, h);
    limit('api', s.user, 600, 10 * MIN);
    return { hash: h, user: Q.byId.get(s.user)! };
  };
  const busy = new Set<string>();
  /** Still the same sign-in and the same password after the slow part. */
  const still = (w: { hash: string; user: Record<string, any> }) => { if (!Q.getS.get(w.hash) || Q.byId.get(w.user.id)?.pass !== w.user.pass) throw new Fail(401, 'signin'); };
  /** The password again, for a phone that is already signed in. Only its own wrong tries slow it down. */
  const again = async (w: { hash: string; user: Record<string, any> }, pw: unknown) => { const k = keyed('fail', w.hash); gate(k); miss(k); if (!(await check(passOf(pw), w.user.pass))) throw new Fail(403, 'wrong'); still(w); Q.delH.run(k); };
  const seal = async (user: string, doc: string) => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', dataKey, iv).setAAD(Buffer.from(`1|${user}`)), z = await zip(doc); return Buffer.concat([Buffer.from([1]), iv, c.update(z), c.final(), c.getAuthTag()]); };
  const unseal = async (user: string, b: Uint8Array) => { const x = Buffer.from(b), d = createDecipheriv('aes-256-gcm', dataKey, x.subarray(1, 13), { authTagLength: 16 }).setAAD(Buffer.from(`1|${user}`)).setAuthTag(x.subarray(-16)); return (await unzip(Buffer.concat([d.update(x.subarray(13, -16)), d.final()]), { maxOutputLength: RULES.unzipped })).toString(); };
  const erase = (u: Record<string, any>) => { Q.delCs.run(u.email); Q.delUser.run(u.id); db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); };

  const ip = (req: IncomingMessage) => {
    let a = req.socket.remoteAddress ?? '';
    // The last entry is the one our own proxy added. Anything before it can be made up.
    if (o.trustProxy) a = String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim() || a;
    a = a.replace(/^::ffff:/, '');
    // One home gets a whole /64 of IPv6 addresses, so they count as one.
    return a.includes(':') ? homeOf(a) : a;
  };
  /* Large transfers share a fixed amount of memory. When it runs out, the one that has been hanging the longest is cut off, so stalled ones never keep others out. */
  const pool = () => { const all = new Map<object, { size: number; user: string; cut: () => void }>(); let sum = 0; return {
    add: (k: object, user: string, cut: () => void) => { all.set(k, { size: 0, user, cut }); },
    grow: (k: object, by: number) => { const x = all.get(k); if (!x) return; x.size += by; sum += by; for (const [o, y] of all) { if (sum <= RULES.held) break; if (o === k) continue; drop(o); y.cut(); } },
    drop: (k: object) => drop(k), of: (user: string) => [...all].filter(([, x]) => x.user === user),
  }; function drop(k: object) { const x = all.get(k); if (x) { sum -= x.size; all.delete(k); } } };
  const ups = pool(), downs = pool();
  const read = async (req: IncomingMessage, max: number, got?: (n: number) => void): Promise<Buffer> => {
    if (Number(req.headers['content-length'] ?? 0) > max) throw new Fail(413, 'big');
    const parts: Buffer[] = []; let n = 0;
    for await (const c of req) { n += (c as Buffer).length; if (n > max) throw new Fail(413, 'big'); parts.push(c as Buffer); got?.((c as Buffer).length); }
    return Buffer.concat(parts);
  };
  const json = async (req: IncomingMessage, max = RULES.small): Promise<Record<string, unknown>> => {
    if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) throw new Fail(415, 'type');
    let x: unknown; try { x = JSON.parse((await read(req, max)).toString('utf8')); } catch (e) { throw e instanceof Fail ? e : new Fail(400, 'json'); }
    if (typeof x !== 'object' || !x || Array.isArray(x)) throw new Fail(400, 'json');
    return x as Record<string, unknown>;
  };
  const form = async (req: IncomingMessage) => { if (!/^application\/x-www-form-urlencoded\b/i.test(req.headers['content-type'] ?? '')) throw new Fail(415, 'type'); return new URLSearchParams((await read(req, RULES.small)).toString('utf8')); };
  type Out = { status?: number; body?: unknown; html?: string; raw?: string; /** Whose data this is, for large replies. */ to?: string };
  // Unknown emails get the same work and the same reply, only no email.
  const goodbye = (to: string) => send(to, 'Your Halfset account is deleted', 'Your account and everything saved online are gone. Data on your phone stays until you delete it there.');
  const askDelete = (email: string, net: string) => { mayMail(email, net); const u = Q.user.get(email); return mailCode(email, 'delete', null, 'Delete your Halfset account', c => `Your code to delete your Halfset account is ${c}. It works for 15 minutes.\n\nDeleting removes your email, password and everything saved online. It cannot be undone.\n\nIf you did not ask for this, ignore this email. Nothing happens without the code.`, !!u); };

  const routes: Record<string, (req: IncomingMessage, id: string) => Promise<Out>> = {
    'GET /healthz': async () => { db.prepare('SELECT 1').get(); return { body: { ok: true } }; },
    'GET /privacy': async () => ({ html: privacyPage(o.contact) }),
    'GET /delete-account': async () => ({ html: deletePage() }),
    'POST /delete-account': async req => {
      limit('web', ip(req), 20, HOUR); const f = await form(req), email = emailOf(f.get('email')), code = codeOf(f.get('code'));
      if (!f.has('code')) return { html: codePage(email, askDelete(email, ip(req))) };
      const ticket = ticketOf(f.get('ticket'));
      try { useCode(email, 'delete', ticket, code); } catch { return { status: 400, html: codePage(email, ticket, true) }; }
      const u = Q.user.get(email); if (u) { erase(u); goodbye(email); } return { html: deletedPage() };
    },
    // Sign-up says the same thing and does the same work whether or not the email is known.
    'POST /v1/signup': async req => {
      limit('signup', ip(req), 20, HOUR); const b = await json(req), email = emailOf(b.email), pw = newPass(b.password, email), net = ip(req); mayMail(email, net); const h = await hash(pw), known = Q.user.get(email); let ticket = randomBytes(18).toString('base64url');
      if (known) send(email, 'You already have a Halfset account', 'Someone, probably you, tried to create a Halfset account with this email. You already have one, so sign in instead. If you forgot the password, choose "Forgot password" in the app.\n\nIf it was not you, you can ignore this email.');
      else ticket = mailCode(email, 'signup', h, 'Your Halfset code', c => `Your code is ${c}. Type it in the app to finish creating your account. It works for 15 minutes.\n\nIf you did not ask for this, ignore this email and no account is created.`);
      return { status: 202, body: { ticket } };
    },
    // Needs the password again, so nobody can plant their own password in an account someone else confirms.
    'POST /v1/confirm': async req => {
      limit('code', ip(req), 60, HOUR); const b = await json(req), email = emailOf(b.email), pw = passOf(b.password), ticket = ticketOf(b.ticket), r = Q.getC.get(sha(ticket), email, 'signup'), right = await check(pw, r?.pass ?? undefined);
      const c = useCode(email, 'signup', ticket, right ? codeOf(b.code) : 'x');
      if (Q.user.get(email)) throw new Fail(400, 'code');
      const id = randomUUID(); Q.addUser.run(id, email, c.pass, now()); trust(email, ip(req)); return { status: 201, body: { token: open(id, b.device), email } };
    },
    'POST /v1/signin': async req => {
      limit('signin', ip(req), 60, 15 * MIN); const b = await json(req), email = emailOf(b.email), pw = passOf(b.password), net = ip(req), k = keyed('fail', email, net); gate(k);
      // Guesses spread over many networks. Only ones the owner never used are held back.
      if (!under('guess', `${email}${trusted(email, net) ? `|${net}` : ''}`, RULES.guesses, HOUR)) throw new Fail(429, 'slow', 3600);
      // Counted before the slow part, so many guesses at once cannot slip through together.
      miss(k); const u = Q.user.get(email), good = await check(pw, u?.pass); if (!good || !Q.byId.get(u!.id) || Q.byId.get(u!.id)!.pass !== u!.pass) throw new Fail(401, 'wrong');
      trust(email, net); return { body: { token: open(u!.id, b.device), email } };
    },
    'POST /v1/reset': async req => {
      limit('reset', ip(req), 20, HOUR); const email = emailOf((await json(req)).email);
      mayMail(email, ip(req)); const u = Q.user.get(email), ticket = mailCode(email, 'reset', null, 'Reset your Halfset password', c => `Your code to choose a new password is ${c}. It works for 15 minutes.\n\nIf you did not ask for this, ignore this email. Your password stays the same.`, !!u);
      return { status: 202, body: { ticket } };
    },
    'POST /v1/reset/confirm': async req => {
      limit('code', ip(req), 60, HOUR); const b = await json(req), email = emailOf(b.email), pw = newPass(b.password, email); useCode(email, 'reset', ticketOf(b.ticket), codeOf(b.code));
      const h = await hash(pw), u = Q.user.get(email); if (!u) throw new Fail(400, 'code');
      Q.setPass.run(h, u.id); Q.delAll.run(u.id); trust(email, ip(req));
      send(email, 'Your Halfset password was changed', 'Your password was just changed and every device was signed out. If this was not you, reset it again now and check who can read this inbox.'); return { status: 204 };
    },
    'GET /v1/me': async req => { const w = who(req); return { body: { email: w.user.email, created: w.user.created, devices: Q.listS.all(w.user.id).map(s => ({ id: s.id, device: s.device, created: s.created, seen: s.seen, here: s.hash === w.hash })) } }; },
    'POST /v1/signout': async req => { Q.delS.run(who(req).hash); return { status: 204 }; },
    'DELETE /v1/devices/:id': async (req, id) => { if (!Q.delSid.run(id, who(req).user.id).changes) throw new Fail(404, 'gone'); return { status: 204 }; },
    'POST /v1/password': async req => {
      const w = who(req), b = await json(req), pw = newPass(b.password, w.user.email); await again(w, b.old); const h = await hash(pw); still(w);
      Q.setPass.run(h, w.user.id); Q.delOther.run(w.user.id, w.hash);
      send(w.user.email, 'Your Halfset password was changed', 'Your password was just changed and your other devices were signed out. If this was not you, choose "Forgot password" in the app now.'); return { status: 204 };
    },
    'DELETE /v1/account': async req => { const w = who(req), b = await json(req); await again(w, b.password); erase(w.user); goodbye(w.user.email); return { status: 204 }; },
    'GET /v1/data': async req => { const { user } = who(req); return heavy(async () => { const d = Q.doc.get(user.id); if (!d) throw new Fail(401, 'signin'); return { to: user.id, raw: `{"rev":${d.rev},"doc":${d.doc ? await unseal(user.id, d.doc) : 'null'}}` }; }); },
    // Only accepted on top of the version the phone has seen, so two phones never overwrite each other.
    'PUT /v1/data': async req => {
      const { user } = who(req); limit('put', user.id, 60, 10 * MIN); const rev = /^"?(\d{1,15})"?$/.exec(req.headers['if-match'] ?? ''); if (!rev) throw new Fail(428, 'rev');
      if (busy.has(user.id)) throw new Fail(503, 'busy', 5);
      busy.add(user.id); ups.add(req, user.id, () => req.destroy()); let sealed: Buffer;
      try {
        if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) throw new Fail(415, 'type');
        const raw = await read(req, RULES.doc, n => ups.grow(req, n)); if (parts(raw) > RULES.parts) throw new Fail(413, 'big');
        sealed = await heavy(async () => { let b: any; try { b = JSON.parse(raw.toString('utf8')); } catch { throw new Fail(400, 'json'); } if (b?.v !== 1 || !Array.isArray(b.sessions) || !Array.isArray(b.runs)) throw new Fail(400, 'doc'); return seal(user.id, JSON.stringify(b)); });
      } finally { busy.delete(user.id); ups.drop(req); }
      const n = Q.put.run(sealed, user.id, Number(rev[1])).changes; if (!n) throw new Fail(409, 'old'); return { body: { rev: Number(rev[1]) + 1 } };
    },
  };

  const handler = async (req: IncomingMessage, res: ServerResponse) => {
    const t0 = performance.now(); let name = 'none';
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    const origin = req.headers.origin;
    if (origin && o.origins?.includes(origin)) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); }
    const end = (out: Out) => { res.statusCode = out.status ?? 200; if (out.html !== undefined) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(out.html); } else if (out.raw !== undefined || out.body !== undefined) { res.setHeader('Content-Type', 'application/json; charset=utf-8'); 
      const text = Buffer.from(out.raw ?? JSON.stringify(out.body));
      if (out.to && !res.destroyed) {
        // Two at a time per account, and a minute to read each.
        for (const [k, x] of downs.of(out.to).slice(0, -1)) { downs.drop(k); x.cut(); }
        const late = setTimeout(() => res.destroy(), MIN); late.unref(); downs.add(res, out.to, () => res.destroy()); res.on('close', () => { clearTimeout(late); downs.drop(res); }); downs.grow(res, text.length);
      }
      res.end(text); } else res.end(); };
    try {
      const path = (req.url ?? '/').split('?')[0], m = /^\/v1\/devices\/([\w-]{36})$/.exec(path), key = `${req.method === 'HEAD' ? 'GET' : req.method} ${m ? '/v1/devices/:id' : path}`;
      if (req.method === 'OPTIONS' && origin && o.origins?.includes(origin)) { res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE'); res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type, if-match'); res.setHeader('Access-Control-Max-Age', '600'); return end({ status: 204 }); }
      const f = Object.hasOwn(routes, key) ? routes[key] : undefined; if (!f) throw new Fail(404, 'none');
      name = key; end(await f(req, m?.[1] ?? ''));
    } catch (e) {
      const f = e instanceof Fail ? e : new Fail(500, 'server');
      if (!(e instanceof Fail)) log(`error ${name} ${(e as Error).name}`);
      if (f.wait) res.setHeader('Retry-After', String(f.wait));
      // Stop reading a body that is too large instead of taking it all in.
      if (f.status === 413) res.setHeader('Connection', 'close');
      if (!res.headersSent) end(name.endsWith('/delete-account') ? { status: f.status, html: deletePage(f.status === 429 ? 'Too many tries. Wait an hour, or try from a phone or Wi-Fi you have signed in from before.' : 'Check the email address and try again.') } : { status: f.status, body: { error: f.code } }); else res.destroy();
    } finally { log(`${name} ${res.statusCode} ${Math.round(performance.now() - t0)}ms`); }
  };
  const clean = () => { const t = now(); db.prepare('DELETE FROM tickets WHERE until<?').run(t); db.prepare('DELETE FROM hits WHERE until<?').run(t - DAY); db.prepare('DELETE FROM sessions WHERE seen<? OR created<?').run(t - RULES.idle, t - RULES.life); };
  return { handler, clean, close: () => db.close(), db };
}
