// node test/e2e9.mjs <web export> <screenshot folder>
// Ninth walkthrough: maps and routes. GPX files, following a route and leaving it, the page of a finished run, no connection, and a browser that cannot draw maps. The street server is played by this script, so it works without internet.
import { chromium } from 'playwright-core'; import { Buffer } from 'node:buffer'; import { mkdirSync } from 'node:fs'; import { serve } from './serve.mjs';
const [dir, out] = process.argv.slice(2); mkdirSync(out, { recursive: true }); const srv = await serve(dir), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), U = srv.at;
let fails = 0; const errs = [], ok = (c, m) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m); }, part = (n, f) => f().catch(e => ok(false, `${n}: ${String(e).slice(0, 400)}`));
const LAT = 48.85, LON = 2.35, at = (x, y) => ({ latitude: LAT + y / 111195, longitude: LON + x / 73170 }), pt = (x, y) => `lat="${at(x, y).latitude.toFixed(6)}" lon="${at(x, y).longitude.toFixed(6)}"`;
// 2 km: north 500 m, east 500 m, south, and back.
const loop = m => (m < 500 ? [0, m] : m < 1000 ? [m - 500, 500] : m < 1500 ? [500, 1500 - m] : [2000 - m, 0]), T0 = Date.UTC(2026, 5, 1, 7);
const trk = (type, t0, v) => { let t = t0; return `<trk><name>Morning</name><type>${type}</type><trkseg>${Array.from({ length: 201 }, (_, i) => { t += 10000 / (v + 0.5 * Math.sin(i / 30)); return `<trkpt ${pt(...loop(i * 10))}><time>${new Date(t).toISOString()}</time></trkpt>`; }).join('')}</trkseg></trk>`; };
const gpx = `<?xml version="1.0"?><gpx version="1.1">${trk('running', T0, 3)}${trk('cycling', T0 + 9e6, 6)}<rte><name>Park &amp; river</name>${Array.from({ length: 101 }, (_, i) => `<rtept ${pt(...loop(i * 20))}/>`).join('')}</rte></gpx>`;
const page = async (o = {}, net = true) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, permissions: ['geolocation'], geolocation: { ...at(0, 0), accuracy: 5 }, ...o }), p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message));
  await p.route('https://tiles.openfreemap.org/**', r => (!net ? r.abort() : r.request().url().endsWith('/planet') ? r.fulfill({ json: { tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/planet/x/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14 } }) : r.fulfill({ status: 200, body: Buffer.alloc(0), contentType: 'application/x-protobuf' }))); return p;
};
const seen = l => l.filter({ visible: true }).first(), btn = (p, n) => seen(p.getByRole('button', { name: n, exact: typeof n === 'string' })), hit = async (p, n) => { await p.waitForTimeout(500); await btn(p, n).click(); }, text = p => p.evaluate(() => document.body.innerText), shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
const bring = async p => { await p.goto(`${U}/routes`); await p.waitForTimeout(700); const [c] = await Promise.all([p.waitForEvent('filechooser'), btn(p, 'Bring GPX files').click()]); await c.setFiles([{ name: 'a.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx) }]); await p.getByText(/added|Nothing new|no run/).waitFor(); };

const files = async () => {
  const p = await page(); await bring(p); ok(/1 run and 1 route added\. 1 was left out, such as rides\./.test(await text(p)), 'a file gives a run and a route, without the ride'); await shot(p, '1-routes');
  const [c] = await Promise.all([p.waitForEvent('filechooser'), btn(p, 'Bring GPX files').click()]); await c.setFiles([{ name: 'a.gpx', mimeType: 'x/y', buffer: Buffer.from(gpx) }]); await p.getByText(/Nothing new/).waitFor(); ok(true, 'the same file again adds nothing');
  const [d] = await Promise.all([p.waitForEvent('filechooser'), btn(p, 'Bring GPX files').click()]); await d.setFiles([{ name: 'b.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }]); await p.getByText(/not a GPX file/).waitFor(); ok(true, 'another kind of file is refused');
  await hit(p, /^Delete Park/); await hit(p, 'Delete'); await p.waitForTimeout(300); ok(await p.evaluate(() => !localStorage['halfset:routes'] && Object.keys(localStorage).filter(k => k.startsWith('halfset:route:')).length === 1), 'a deleted route leaves nothing behind');
};
const follow = async () => {
  const p = await page(); await bring(p); await hit(p, /^Follow Park & river/); await p.getByText('Park & river').filter({ visible: true }).first().waitFor(); await p.getByText(/2\.0 km to follow/).waitFor(); ok(true, 'the route waits for the start'); await p.getByText(/GPS is ready/).waitFor(); await shot(p, '2-ready'); await hit(p, 'Start run');
  const go = async (x, y) => { await p.context().setGeolocation({ ...at(x, y), accuracy: 5 }); await p.waitForTimeout(700); }; for (let i = 0; i <= 8; i++) await go(0, i * 6); await p.getByText('to go').waitFor(); ok(/1\.9\d km/.test(await text(p)), 'what is left counts down'); await shot(p, '3-following');
  for (let i = 1; i <= 14; i++) await go(-i * 6, 48); await p.getByText('Off the route').waitFor(); ok(/\d\d m that way/.test(await text(p)), 'leaving it is noticed'); await shot(p, '4-off'); for (let i = 13; i >= 0; i--) await go(-i * 6, 48 + (14 - i)); await p.getByText('to go').waitFor(); ok(true, 'and coming back too');
  await hit(p, 'Stop saying each split out loud'); ok(await p.evaluate(() => localStorage['halfset:quiet'] === '1'), 'the voice can be switched off'); await hit(p, 'Turn the map with me'); await btn(p, 'Keep north up').waitFor(); await hit(p, 'Pause'); await hit(p, 'Save run'); await btn(p, /^Save as GPX/).waitFor(); ok(true, 'and the run is saved');
};
const done = async () => {
  const p = await page(); await bring(p); const id = await p.evaluate(() => JSON.parse(localStorage['halfset:runs'])[0].id); await p.goto(`${U}/run/${id}`); await p.locator('canvas').waitFor(); await p.waitForTimeout(1200); ok(await p.getByLabel(/^Colours show pace, from/).count() === 1, 'the map is coloured by pace'); await shot(p, '5-run');
  await hit(p, /^1 km, /); ok(await btn(p, /^1 km, /).getAttribute('aria-pressed') === 'true', 'a split can be picked'); await hit(p, /^1 km, /); const box = await p.getByRole('img', { name: /^Pace over the run/ }).boundingBox(); await p.mouse.move(box.x + box.width / 4, box.y + 30); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2, box.y + 34, { steps: 3 }); await p.waitForTimeout(200); ok(/1\.00 km, after/.test(await text(p)), 'a finger on the chart shows that moment'); await shot(p, '6-scrub'); await p.mouse.up();
  await hit(p, 'Fly over this run'); await p.waitForTimeout(1500); await shot(p, '7-fly'); await hit(p, 'Stop the fly-over'); await hit(p, 'Open the map full screen'); await p.waitForTimeout(600); await hit(p, 'Close the map'); await hit(p, 'Race this run'); await p.getByText(/You race that time/).waitFor(); ok(true, 'an old run can be raced');
};
const none = async () => {
  const p = await page({}, false); await bring(p); const id = await p.evaluate(() => JSON.parse(localStorage['halfset:runs'])[0].id); await p.goto(`${U}/run/${id}`); await p.getByText(/No connection, so streets are missing/).waitFor(); await p.locator('canvas').waitFor(); await p.waitForTimeout(900); ok(true, 'without a connection the route is still on the map'); await shot(p, '8-offline');
  const q = await page(); await q.route('**/map/boot.mjs', r => r.abort()); await bring(q); await q.goto(`${U}/run/${await q.evaluate(() => JSON.parse(localStorage['halfset:runs'])[0].id)}`); await q.waitForTimeout(1500); ok(await q.locator('canvas').count() === 0 && /Splits/.test(await text(q)), 'a browser without maps draws a plain line'); await shot(q, '9-plain');
};
await Promise.all([part('files', files), part('follow', follow), part('none', none)]); await part('done', done);
ok(!errs.length, `no errors ${[...new Set(errs)].slice(0, 3).join(' | ')}`); await b.close(); srv.close?.(); process.exit(fails ? 1 : 0);
