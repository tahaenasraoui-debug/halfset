// node tools/site-shots.mjs <web export> [out]
// Takes the website's pictures from the real app, with made-up training in it. Then run: node site/build.mjs
import { chromium } from 'playwright-core'; import { serve } from '../test/serve.mjs'; import { YEAR } from '../test/year.mjs';
const [dir, out = 'site/media'] = process.argv.slice(2), U = 'http://localhost:8171', DAY = 86400000, NOW = new Date('2026-12-26T17:40:00').getTime(); await serve(dir, 8171);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, hasTouch: true, locale: 'en-GB' })).newPage(); p.setDefaultTimeout(9000); await p.clock.install({ time: NOW });
const shot = async (n, wait = 500) => { await p.waitForTimeout(wait); await p.screenshot({ path: `${out}/${n}.png` }); console.log(n); }, go = async (path, wait = 900) => { await p.goto(U + path); await p.waitForTimeout(wait); }, tab = n => p.getByRole('tab', { name: n }).filter({ visible: true }).last().click(), btn = n => p.getByRole('button', { name: n }).filter({ visible: true }).first();
/* A made-up loop in the middle of the sea, so it is nobody's street. */
const E = 1e5, pts = []; for (let i = 0; i <= 660; i++) { const a = (i / 660) * 2 * Math.PI, r = 0.0052 * (1 + 0.28 * Math.sin(2 * a + 1) + 0.12 * Math.sin(5 * a) + 0.05 * Math.sin(11 * a)); pts.push([Math.round((10 + r * Math.sin(a) * 1.25) * E), Math.round((-30 + r * Math.cos(a)) * E), 0]); }
const m = (a, c) => Math.hypot((a[0] - c[0]) / E * 111195, (a[1] - c[1]) / E * 109500); let t = 0, km = 0; for (let i = 1; i < pts.length; i++) { const d = m(pts[i], pts[i - 1]); km += d / 1000; t += d * (0.302 + 0.018 * Math.sin(km * 1.9)); pts[i][2] = Math.round(t * 10); }
let q = [0, 0, 0]; const route = pts.map(x => { const s = x.map((v, i) => v - q[i]).join(','); q = x; return s; }).join(';');
const lift = (ex, w, r, n, lo, hi) => ({ ex, lo, hi, sets: Array.from({ length: n }, () => ({ w, r, done: true })) }), ses = (id, ago, items) => ({ id, name: 'Full body A', start: NOW - ago * DAY, end: NOW - ago * DAY + 3.4e6, items });
await go('/'); await btn('Use this split').click(); await p.waitForTimeout(500);
await p.evaluate(([S, R, route]) => { localStorage['halfset:sessions'] = JSON.stringify(S); localStorage['halfset:runs'] = JSON.stringify(R); localStorage['halfset:route:r1'] = route; localStorage['halfset:backup'] = String(Date.now()); }, [
  [ses('a', 7, [lift('hack-squat', 90, 5, 1, 5, 8), lift('incline-smith-press', 87.5, 7, 2, 5, 8), lift('chest-supported-row', 70, 8, 2, 5, 10)]), ses('c', 4, [lift('inverted-row', null, 14, 2, 8, 12), lift('negative-pull-up', null, 5, 2, 3, 5), lift('pull-up', null, 11, 2, 5, 10), lift('tuck-front-lever', null, 14, 2, 10, 20)])],
  [{ id: 'r1', at: NOW - DAY, km: Math.round(km * 1000) / 1000, sec: Math.round(t), type: 'Easy', gps: true }], route]);
await go('/run/r1'); await shot('e1'); await go('/', 1200); await btn(/^Start Full body A/).click(); await shot('b1', 1500); await p.getByRole('checkbox').filter({ visible: true }).first().click(); await shot('b2', 1100);
await btn('Cancel workout').click(); await p.waitForTimeout(500); await btn('Throw it away').click(); await p.waitForTimeout(500);
await go('/volume'); await shot('c0', 6000); await go('/exercise/kelso-shrug'); await shot('d-kelso-shrug', 6000); await go('/exercise/lat-pulldown'); await shot('d-lat-pulldown', 6000);
await go('/switch', 1200); await p.getByText('Upper/lower, 4 days').first().click(); await shot('a2', 1200);
await go('/import'); await btn('Type or paste it instead').click(); await p.getByLabel('Program text').fill('Push Day\nBench Press 3 x 5-8\nSeated DB Press 2 x 8-12\nCable Crossover 3 x 10-15\nTricep Pushdown 4 x 12\nJM Press 2 x 6-8'); await p.waitForTimeout(700); await btn('Read text').click(); await shot('f2', 1000);
// Someone further along, for the stats, skills, food and sleep pages.
const y = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, hasTouch: true, locale: 'en-GB' })).newPage(); y.setDefaultTimeout(9000); await y.addInitScript(YEAR); await y.addInitScript(() => {
  const at = h => { const d = new Date(); d.setHours(h, 20, 0, 0); return +d; }, E = (id, h, name, g, amt, n) => ({ id, at: at(h), name, g, amt, n }), today = new Date().toDateString(), key = 'halfset:eats', all = JSON.parse(localStorage[key] ?? '[]'); if (all.some(e => e.id === 'f1')) return;
  localStorage[key] = JSON.stringify([...all.filter(e => new Date(e.at).toDateString() !== today), E('f1', 7, 'Oats, dry', 80, '80 g', '303,10.5,54.2,5.2,8.1,.8,.9'), E('f2', 7, 'Banana', 118, '1 x 1 medium', '105,1.3,27,.4,3.1,14.4,.1'), E('f3', 10, 'Greek yogurt, plain, nonfat', 250, '250 g', '148,25.5,9,1,0,8.1,.3'), E('f4', 13, 'Chicken breast, cooked', 200, '200 g', '330,62,0,7.1,0,0,2'), E('f5', 13, 'White rice, cooked', 250, '250 g', '325,6.7,70.5,.7,1,.1,.2'), E('f6', 16, 'Protein shake', 0, 'Quick entry', '180,32,6,3')]);
  const s = JSON.parse(localStorage['halfset:state']); s.tier = 5; s.sleeps = s.sleeps.map((n, i) => ({ ...n, at: n.at + [0, 25, -20, 50, 10, -35, 40][i % 7] * 6e4 })); localStorage['halfset:state'] = JSON.stringify(s);
});
const ys = async (n, wait = 700) => { await y.waitForTimeout(wait); await y.screenshot({ path: `${out}/${n}.png` }); console.log(n); }, part = async n => { await y.getByRole('button', { name: new RegExp(`^${n}: `) }).filter({ visible: true }).first().click(); await ys(n.toLowerCase(), 3500); };
await y.addInitScript(() => { const real = Date.now; let held = null; Date.now = () => held ?? real(); window.hold = v => { held = v; }; }); const tap = () => y.mouse.click(195, 300);
await y.goto(U + '/me'); await y.waitForTimeout(4500); await tap(); await ys('you', 1300); await part('Lungs'); await part('Bandana'); await part('Brain'); await part('Stomach'); await y.goto(U + '/skills'); await ys('skills', 1500); await y.goto(U + '/fuel'); await ys('food', 1500); await y.getByRole('tab', { name: 'Sleep' }).first().click(); await ys('sleep');
if (process.argv[4]) { // the clip on the homepage: a flex and a dance, one picture per step
  await y.goto(U + '/me'); await y.waitForTimeout(4500); const T = await y.evaluate(() => Date.now() + 1000); await y.evaluate(t => window.hold(t), T); await tap(); for (let i = 0; i < 204; i++) { await y.evaluate(t => new Promise(r => { window.hold(t); requestAnimationFrame(() => requestAnimationFrame(r)); }), T + (i * 1000) / 24); await y.screenshot({ path: `${process.argv[4]}/${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 95 }); }
}
await b.close(); process.exit(0);
