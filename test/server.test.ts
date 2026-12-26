import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { type AddressInfo, connect, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp, homeOf, RULES, weak } from '../server/app.ts';

let srv: Server, app: ReturnType<typeof createApp>, url = '', t = 1.8e12, dir = '', mails: { to: string; subject: string; text: string }[] = [], logs: string[] = [];
const PW = 'green kettle 9 rivers', PW2 = 'slow purple ladder 44', KEY = randomBytes(32);
const start = async () => { app = createApp({ db: join(dir, 'x.db'), key: KEY, now: () => t, trustProxy: true, origins: ['https://ok.example'], log: l => logs.push(l), mail: async (to, subject, text) => { mails.push({ to, subject, text }); } }); srv = createServer((a, b) => { void app.handler(a, b); }); await new Promise<void>(r => srv.listen(0, '127.0.0.1', r)); url = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`; };
beforeEach(async () => { dir = mkdtempSync(join(tmpdir(), 'hs-')); mails = []; logs = []; t = 1.8e12; await start(); });
afterEach(async () => { srv.closeAllConnections(); await new Promise(r => srv.close(r)); app.close(); });
const call = async (method: string, path: string, body?: unknown, h: Record<string, string> = {}) => { const r = await fetch(url + path, { method, headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), 'x-forwarded-for': '9.9.9.9', ...h }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }); const x = await r.text(); let j: any = x; try { j = JSON.parse(x); } catch {} return { s: r.status, j, h: r.headers }; };
const as = (k: string) => ({ authorization: `Bearer ${k}` });
const code = async (to: string) => { for (let i = 0; i < 50 && !mails.some(m => m.to === to); i++) await new Promise(r => setTimeout(r, 5)); const m = mails.filter(x => x.to === to).at(-1)!; return m.text.match(/\d{5} \d{5}/)![0]; };
const join1 = async (email = 'a@b.co', pw = PW) => { mails = []; const q = await call('POST', '/v1/signup', { email, password: pw }); expect(q.s).toBe(202); const r = await call('POST', '/v1/confirm', { email, password: pw, ticket: q.j.ticket, code: await code(email.trim().toLowerCase()) }); expect(r.s).toBe(201); return r.j.token as string; };
const forgot = async (h = {}) => { mails = []; const q = await call('POST', '/v1/reset', { email: 'a@b.co' }, h); return { ticket: q.j.ticket as string, code: await code('a@b.co') }; };
const DOC = { v: 1, sessions: [{ id: 'secretworkout' }], runs: [] };

describe('accounts', () => {
  it('creates, signs in, lists devices and signs out', async () => {
    const k = await join1(' A@B.co '); const r = await call('POST', '/v1/signin', { email: 'a@b.co', password: PW, device: 'Pixel <b>9' }); expect(r.s).toBe(200);
    const me = await call('GET', '/v1/me', undefined, as(r.j.token)); expect(me.j.devices).toHaveLength(2); expect(me.j.devices.some((d: any) => d.device === 'Pixel b9')).toBe(true); expect(JSON.stringify(me.j)).not.toContain('hash');
    const other = me.j.devices.find((d: any) => !d.here); expect((await call('DELETE', `/v1/devices/${other.id}`, undefined, as(r.j.token))).s).toBe(204); expect((await call('GET', '/v1/me', undefined, as(k))).s).toBe(401);
    expect((await call('POST', '/v1/signout', undefined, as(r.j.token))).s).toBe(204); expect((await call('GET', '/v1/me', undefined, as(r.j.token))).s).toBe(401);
  });
  it('never says whether an email has an account', async () => {
    await join1(); const pairs = [['/v1/signup', { password: PW2 }], ['/v1/reset', {}], ['/v1/signin', { password: PW2 }], ['/v1/reset/confirm', { password: PW2, code: '1234567890' }], ['/v1/confirm', { password: PW2, code: '1' }]] as const;
    for (const [p, b] of pairs) { const x = await call('POST', p, { ...b, email: 'a@b.co' }), y = await call('POST', p, { ...b, email: 'nobody@b.co' }); for (const z of [x, y]) if (z.j.ticket) { expect(z.j.ticket).toHaveLength(24); z.j.ticket = ''; } expect([x.s, x.j], p).toEqual([y.s, y.j]); }
  });
  it('someone else cannot plant their password in a sign-up', async () => {
    const me = await call('POST', '/v1/signup', { email: 'v@b.co', password: PW }), bad = await call('POST', '/v1/signup', { email: 'v@b.co', password: PW2 }); await new Promise(x => setTimeout(x, 20)); const c = await code('v@b.co');
    for (const [password, ticket] of [[PW, me.j.ticket], [PW, bad.j.ticket], [PW2, me.j.ticket]]) expect((await call('POST', '/v1/confirm', { email: 'v@b.co', password, ticket, code: c })).s).toBe(400); expect((await call('POST', '/v1/signin', { email: 'v@b.co', password: PW2 })).s).toBe(401);
  });
  it('codes die after five tries, after 15 minutes and after use', async () => {
    await join1(); const use = (x: { ticket: string; code: string }, c = x.code) => call('POST', '/v1/reset/confirm', { email: 'a@b.co', password: PW2, ticket: x.ticket, code: c });
    let c = await forgot(); for (let i = 0; i < 5; i++) expect((await use(c, '0000000000')).s).toBe(400); expect((await use(c)).s).toBe(400);
    c = await forgot(); t += RULES.code + 1; expect((await use(c)).s).toBe(400); c = await forgot(); expect((await use(c)).s).toBe(204); expect((await use(c)).s).toBe(400);
  });
  it('a reset signs out every device, says so by email, and does not sign in', async () => {
    const k = await join1(); const c = await forgot(), r = await call('POST', '/v1/reset/confirm', { email: 'a@b.co', password: PW2, ...c }); expect(r.j).toBe(''); await new Promise(x => setTimeout(x, 20));
    expect(mails.at(-1)!.subject).toMatch(/was changed/); expect((await call('GET', '/v1/me', undefined, as(k))).s).toBe(401); expect((await call('POST', '/v1/signin', { email: 'a@b.co', password: PW })).s).toBe(401); expect((await call('POST', '/v1/signin', { email: 'a@b.co', password: PW2 })).s).toBe(200);
  });
  it('slows down guessing, even all at once, and the owner still gets in from anywhere', async () => {
    await join1(); const guess = (h: string, n: number) => Promise.all(Array.from({ length: n }, (_, i) => call('POST', '/v1/signin', { email: 'a@b.co', password: `wrong ${i}` }, { 'x-forwarded-for': h })));
    const all = await guess('1.1.1.1', 30); expect(all.filter(r => r.s === 401).length).toBeLessThanOrEqual(5); expect(all.find(r => r.s === 429)!.h.get('retry-after')).toBeTruthy();
    for (const h of ['9.9.9.9', '7.7.7.7']) expect((await call('POST', '/v1/signin', { email: 'a@b.co', password: PW }, { 'x-forwarded-for': h })).s).toBe(200);
  });
  it('guesses from very many networks stop, and never lock out the owner\'s own', async () => {
    const most = RULES.guesses; RULES.guesses = 200; const k = await join1(); for (let i = 0; i < RULES.guesses; i++) if (i % 5 === 0) await Promise.all([0, 1, 2, 3, 4].map(j => call('POST', '/v1/signin', { email: 'a@b.co', password: 'x' }, { 'x-forwarded-for': `4.4.${i}.${j}` })));
    expect((await call('POST', '/v1/signin', { email: 'a@b.co', password: PW }, { 'x-forwarded-for': '4.5.6.7' })).s).toBe(429); expect((await call('POST', '/v1/signin', { email: 'a@b.co', password: PW })).s).toBe(200);
    expect((await call('POST', '/v1/password', { old: PW, password: PW2 }, as(k))).s).toBe(204); expect((await call('DELETE', '/v1/account', { password: PW2 }, as(k))).s).toBe(204); RULES.guesses = most;
  }, 60000);
  it('a few hundred wrong tries do not keep the owner off a new network, and neither do a stranger\'s emails', async () => {
    await join1(); for (let i = 0; i < 40; i++) await Promise.all([0, 1, 2, 3, 4].map(() => call('POST', '/v1/signin', { email: 'a@b.co', password: 'x' }, { 'x-forwarded-for': `4.4.4.${i}` }))); for (let i = 0; i < 6; i++) await call('POST', '/v1/reset', { email: 'a@b.co' }, { 'x-forwarded-for': '6.6.6.6' });
    const h = { 'x-forwarded-for': '7.1.1.1' }; expect((await call('POST', '/v1/signin', { email: 'a@b.co', password: PW }, h)).s).toBe(200); expect((await call('POST', '/v1/reset', { email: 'a@b.co' }, { 'x-forwarded-for': '7.1.1.2' })).s).toBe(202);
  }, 60000);
  it('a stranger cannot use up the owner\'s emails or codes', async () => {
    await join1(); const them = { 'x-forwarded-for': '6.6.6.6' }, mine = await forgot(); let last: any; for (let i = 0; i < 6; i++) last = await call('POST', '/v1/reset', { email: 'a@b.co' }, them); expect(last.s).toBe(429); expect(last.j.error).toBe('mails');
    for (let i = 0; i < 8; i++) await call('POST', '/v1/reset/confirm', { email: 'a@b.co', password: PW2, ticket: 'x'.repeat(24), code: '1234567890' }, them);
    expect((await call('POST', '/v1/reset/confirm', { email: 'a@b.co', password: PW2, ...mine })).s).toBe(204); expect((await call('POST', '/v1/reset', { email: 'a@b.co' })).s).toBe(202);
  });
  it('a password change that was already running cannot undo a reset', async () => {
    const k = await join1(), c = await forgot(), [a, b] = await Promise.all([call('POST', '/v1/reset/confirm', { email: 'a@b.co', password: PW2, ...c }), call('POST', '/v1/password', { old: PW, password: 'thief wants this one 1' }, as(k))]);
    if (b.s === 204) expect(a.s).toBe(204); expect(a.s).toBe(204); expect((await call('POST', '/v1/signin', { email: 'a@b.co', password: PW2 })).s).toBe(200);
  });
  it('one home is one address, however it is written', () => { for (const a of ['2001:db8::a:0:0:1', '2001:0db8:0:0:b::1', '2001:db8:0:0:1:2:3:4', '2001:db8::1']) expect(homeOf(a)).toBe('2001:db8:0:0'); expect(homeOf('2001:db8:0:1::1')).not.toBe('2001:db8:0:0'); expect(homeOf('::1')).toBe('0:0:0:0'); });
  it('limits one address, and made-up forwarded addresses do not help', async () => { let last = 0; for (let i = 0; i < 21; i++) last = (await call('POST', '/v1/reset', { email: `n${i}@b.co` }, { 'x-forwarded-for': `5.5.5.${i}, 8.8.8.8` })).s; expect(last).toBe(429); });
  it('does not flood an inbox', async () => { await join1(); mails = []; for (let i = 0; i < 25; i++) await call('POST', '/v1/reset', { email: 'a@b.co' }, { 'x-forwarded-for': `3.3.3.${i}` }); await new Promise(x => setTimeout(x, 30)); expect(mails.length).toBeLessThanOrEqual(15); });
  it('changes a password and keeps only this device', async () => { const k = await join1(), k2 = (await call('POST', '/v1/signin', { email: 'a@b.co', password: PW })).j.token; expect((await call('POST', '/v1/password', { old: PW2, password: PW2 }, as(k))).s).toBe(403); expect((await call('POST', '/v1/password', { old: PW, password: PW2 }, as(k))).s).toBe(204); expect((await call('GET', '/v1/me', undefined, as(k))).s).toBe(200); expect((await call('GET', '/v1/me', undefined, as(k2))).s).toBe(401); });
  it('sign-ins run out', async () => { const k = await join1(); t += RULES.idle + 1; expect((await call('GET', '/v1/me', undefined, as(k))).s).toBe(401); });
  it('judges passwords by length and by guesses, not by symbols', async () => {
    for (const p of ['password123456789', 'P@ssw0rd!!!!!!!!2024', 'aaaaaaaaaaaaaaaa', '123456789012345', 'abcabcabcabcabcabc', 'qwertyqwerty12345', 'correct horse battery staple', 'anna.smith1234567']) expect(weak(p, 'anna.smith@b.co'), p).toBe(true);
    for (const p of [PW, PW2, 'mein hund frisst gern kaese', 'пароль для жима лежа', 'kX9$vQ2!mZ7&pL4w', 'testing the new red bench']) expect(weak(p, 'anna.smith@b.co'), p).toBe(false);
    expect((await call('POST', '/v1/signup', { email: 'z@b.co', password: 'Sh0rt!Pass' })).j.error).toBe('short'); expect((await call('POST', '/v1/signup', { email: 'z@b.co', password: 'x'.repeat(5000) })).s).toBe(413);
  });
});
describe('data', () => {
  it('saves on top of the version seen, and refuses an old one', async () => {
    const k = await join1(); expect((await call('GET', '/v1/data', undefined, as(k))).j).toEqual({ rev: 0, doc: null });
    expect((await call('PUT', '/v1/data', DOC, as(k))).s).toBe(428); expect((await call('PUT', '/v1/data', DOC, { ...as(k), 'if-match': '"0"' })).j.rev).toBe(1); expect((await call('PUT', '/v1/data', DOC, { ...as(k), 'if-match': '0' })).s).toBe(409);
    expect((await call('GET', '/v1/data', undefined, as(k))).j).toEqual({ rev: 1, doc: DOC });
  });
  it('two phones saving at the same moment: one wins, one is told', async () => { const k = await join1(), r = await Promise.all([1, 2, 3].map(() => call('PUT', '/v1/data', DOC, { ...as(k), 'if-match': '0' }))); expect(r.filter(x => x.s === 200)).toHaveLength(1); expect(r.every(x => [200, 409, 503].includes(x.s))).toBe(true); });
  it('keeps people apart', async () => { const a = await join1('a@b.co'), b = await join1('c@b.co'); await call('PUT', '/v1/data', DOC, { ...as(a), 'if-match': '0' }); expect((await call('GET', '/v1/data', undefined, as(b))).j.doc).toBeNull(); const d = (await call('GET', '/v1/me', undefined, as(a))).j.devices[0].id; expect((await call('DELETE', `/v1/devices/${d}`, undefined, as(b))).s).toBe(404); });
  it('nothing readable is on the disk, and nothing private is in the log', async () => {
    const k = await join1(); await call('PUT', '/v1/data', DOC, { ...as(k), 'if-match': '0' }); const disk = readdirSync(dir).map(f => readFileSync(join(dir, f)).toString('latin1')).join(''); for (const x of ['secretworkout', PW, k]) expect(disk.includes(x)).toBe(false);
    for (const x of ['a@b.co', '9.9.9.9', k, PW]) expect(logs.join()).not.toContain(x);
  });
  it('a row moved to another account cannot be opened', async () => { const a = await join1('a@b.co'), b = await join1('c@b.co'); await call('PUT', '/v1/data', DOC, { ...as(a), 'if-match': '0' }); app.db.exec("UPDATE users SET doc=(SELECT doc FROM users WHERE email='a@b.co') WHERE email='c@b.co'"); expect((await call('GET', '/v1/data', undefined, as(b))).s).toBe(500); });
  it('refuses what is not a document', async () => { const k = await join1(), h = { ...as(k), 'if-match': '0' }; for (const x of ['null', '[]', '{}', '{', '{"v":1,"sessions":1,"runs":[]}']) expect((await call('PUT', '/v1/data', x, h)).s).toBe(400); expect((await call('PUT', '/v1/data', 'x', { ...h, 'content-type': 'text/plain' })).s).toBe(415); });
  it('a small file that would grow huge in memory is refused, and one account uploads one at a time', async () => {
    const k = await join1(), h = { ...as(k), 'if-match': '0' }; expect((await call('PUT', '/v1/data', `{"v":1,"runs":[],"sessions":[${'{},'.repeat(RULES.parts)}{}]}`, h).catch(() => ({ s: 413 }))).s).toBe(413);
    const big = { ...DOC, pad: 'x'.repeat(3e6) }, all = await Promise.all([1, 2, 3, 4].map(() => call('PUT', '/v1/data', big, h))); expect(all.filter(r => r.s === 200)).toHaveLength(1); expect(all.every(r => [200, 409, 503].includes(r.s))).toBe(true);
  });
  it('stalled uploads and unread downloads are cut off instead of keeping others out', async () => {
    const was = RULES.held; RULES.held = 6e6; const { port } = srv.address() as { port: number }, socks: Socket[] = [], ends: number[] = [];
    try {
      const raw = (head: string, body = '', deaf = false) => new Promise<void>(ok => { const c = connect(port, '127.0.0.1', () => { c.write(head); c.write(body, () => ok()); }); const i = socks.push(c) - 1; if (deaf) c.pause(); else c.resume(); c.on('error', () => {}); c.on('close', () => ends.push(i)); });
      const ks: string[] = []; for (let i = 0; i < 5; i++) ks.push(await join1(`u${i}@b.co`)); const me = await join1('me@b.co'), big = { ...DOC, pad: randomBytes(1.5e6).toString('hex') };
      for (const k of ks) await raw(`PUT /v1/data HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${k}\r\nContent-Type: application/json\r\nIf-Match: "0"\r\nContent-Length: 4000000\r\n\r\n`, 'x'.repeat(2e6));
      await new Promise(x => setTimeout(x, 200)); expect((await call('PUT', '/v1/data', big, { ...as(me), 'if-match': '0' })).s).toBe(200); expect(ends.length).toBeGreaterThan(0);
      for (let i = 0; i < 6; i++) await raw(`GET /v1/data HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${me}\r\n\r\n`, '', true);
      await new Promise(x => setTimeout(x, 400)); const n = await new Promise<number>((ok, no) => srv.getConnections((e, c) => (e ? no(e) : ok(c)))); expect(n).toBeLessThan(11); const r = await call('GET', '/v1/data', undefined, as(me)); expect(r.s).toBe(200); expect(r.j.doc.pad).toHaveLength(3e6);
    } finally { RULES.held = was; socks.forEach(c => c.destroy()); }
  }, 30000);
  it('too large is refused', async () => { const k = await join1(); const r = await call('PUT', '/v1/data', { ...DOC, pad: 'x'.repeat(RULES.doc) }, { ...as(k), 'if-match': '0' }).catch(() => ({ s: 413 })); expect(r.s).toBe(413); });
});
describe('leaving', () => {
  it('in the app, with the password', async () => { const k = await join1(); expect((await call('DELETE', '/v1/account', { password: PW2 }, as(k))).s).toBe(403); expect((await call('DELETE', '/v1/account', { password: PW }, as(k))).s).toBe(204); expect(app.db.prepare('SELECT (SELECT count(*) FROM users)+(SELECT count(*) FROM sessions)+(SELECT count(*) FROM tickets) n').get()).toEqual({ n: 0 }); });
  it('on the web, without the app', async () => {
    await join1(); mails = []; const f = (b: string) => call('POST', '/delete-account', b, { 'content-type': 'application/x-www-form-urlencoded' }), known = await f('email=a%40b.co'), not = await f('email=x%40b.co'); const ticket = /name="ticket" value="([\w-]{24})"/, id = known.j.match(ticket)![1]; expect(known.j.replaceAll('a@b.co', '').replace(ticket, '')).toBe(not.j.replaceAll('x@b.co', '').replace(ticket, '')); expect(known.s).toBe(200);
    expect((await f(`email=a%40b.co&ticket=${id}&code=1`)).s).toBe(400); const c = await code('a@b.co'); expect((await f(`email=a%40b.co&ticket=${id}&code=${encodeURIComponent(c)}`)).j).toContain('is deleted'); expect((await call('POST', '/v1/signin', { email: 'a@b.co', password: PW })).s).toBe(401);
  });
});
describe('the door', () => {
  it('sends safe headers and hides from other sites', async () => {
    const r = await call('GET', '/delete-account', undefined, { origin: 'https://evil.example' }); expect(r.h.get('content-security-policy')).toContain("default-src 'none'"); expect(r.h.get('cache-control')).toBe('no-store'); expect(r.h.get('access-control-allow-origin')).toBeNull(); expect((await call('GET', '/healthz', undefined, { origin: 'https://ok.example' })).h.get('access-control-allow-origin')).toBe('https://ok.example');
  });
  it('odd requests get a plain no', async () => {
    for (const p of ['/', '/constructor', '/__proto__', '/v1/devices/x']) expect((await call('GET', p)).s, p).toBe(404);
    for (const a of ['', 'Bearer', 'Bearer x', `Bearer ${'a'.repeat(43)}`, "Bearer ' OR 1=1--"]) expect((await call('GET', '/v1/me', undefined, { authorization: a })).s).toBe(401);
    for (const e of ['a@b.co\r\nBcc: x@y.z', 'a@b', '', null, {}, ['a@b.co'], '<script>@b.co', `${'a'.repeat(300)}@b.co`]) expect((await call('POST', '/v1/reset', { email: e })).s, String(e)).toBe(400);
    expect((await call('POST', '/v1/signin', { email: 'a@b.co', password: { $ne: 1 } })).s).toBe(400);
  });
  it('keeps its data over a restart', async () => { const k = await join1(); await call('PUT', '/v1/data', DOC, { ...as(k), 'if-match': '0' }); srv.closeAllConnections(); await new Promise(r => srv.close(r)); app.close(); await start(); expect((await call('GET', '/v1/data', undefined, as(k))).j.doc).toEqual(DOC); });
});
