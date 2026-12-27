// node tools/site-shots.mjs <web export> [out] [folder for the clip's pictures]
// Takes the website's pictures from the real app, with made-up training in it. The two run pictures need a connection for the streets. ONLY=run,maker takes just those parts. Then run: node site/build.mjs
import { chromium } from 'playwright-core'; import { execFileSync } from 'node:child_process'; import { serve } from '../test/serve.mjs'; import { YEAR } from '../test/year.mjs';
const [dir, out = 'site/media', clip] = process.argv.slice(2), DAY = 86400000, NOW = new Date('2026-12-26T17:40:00').getTime(), srv = await serve(dir), U = srv.at, only = (process.env.ONLY ?? '').split(',').filter(Boolean);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
/** A phone of its own for each part, so they can all work at once. */
const open = async (o = {}) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, hasTouch: true, locale: 'en-GB', ...o }), p = await c.newPage(); p.setDefaultTimeout(15000); await p.addInitScript(() => { localStorage['halfset:pace'] = '0:9e14'; });
  return { c, p, shot: async (n, wait = 500) => { await p.waitForTimeout(wait); await p.screenshot({ path: `${out}/${n}.png` }); console.log(n); }, go: async (path, wait = 900) => { await p.goto(U + path); await p.waitForTimeout(wait); }, btn: n => p.getByRole('button', { name: n }).filter({ visible: true }).first() };
};
/* The running track round the reservoir in Central Park, as latitude and longitude times 100,000. A public place, so it is nobody's street. */
const LAP = '4078871,-7395996 4078879,-7396033 4078895,-7396078 4078897,-7396106 4078896,-7396129 4078892,-7396149 4078886,-7396166 4078874,-7396185 4078858,-7396202 4078847,-7396217 4078839,-7396231 4078833,-7396249 4078831,-7396277 4078834,-7396303 4078834,-7396323 4078828,-7396388 4078829,-7396424 4078835,-7396457 4078835,-7396483 4078832,-7396502 4078822,-7396541 4078809,-7396567 4078799,-7396583 4078775,-7396607 4078765,-7396614 4078740,-7396624 4078535,-7396671 4078513,-7396671 4078496,-7396658 4078459,-7396610 4078430,-7396553 4078414,-7396509 4078393,-7396430 4078382,-7396406 4078368,-7396381 4078348,-7396357 4078339,-7396347 4078316,-7396330 4078290,-7396317 4078253,-7396305 4078236,-7396290 4078230,-7396281 4078216,-7396254 4078207,-7396232 4078201,-7396206 4078199,-7396187 4078200,-7396157 4078204,-7396137 4078213,-7396113 4078223,-7396094 4078239,-7396076 4078637,-7395785 4078650,-7395778 4078663,-7395774 4078676,-7395773 4078702,-7395776 4078762,-7395772 4078790,-7395764 4078836,-7395745 4078844,-7395743 4078862,-7395747 4078876,-7395755 4078885,-7395765 4078897,-7395787 4078900,-7395805 4078900,-7395824 4078897,-7395838 4078885,-7395867 4078876,-7395895 4078869,-7395934 4078869,-7395983 4078871,-7395996'.split(' ').map(x => x.split(',').map(v => +v / 1e5));
/** Someone running it for so many metres: a point every few metres, a pace that changes, and the small mistakes GPS makes. */
const jog = (metres, from = 0, gap = 8) => {
  const m = (a, c) => Math.hypot((a[0] - c[0]) * 111195, (a[1] - c[1]) * 84180), l = [...LAP.slice(from), ...LAP.slice(1, from + 1)], pts = []; let d = 0, t = 0, i = 0, at = 0;
  while (d < metres) { const a = l[i], c = l[i + 1], n = m(a, c), k = at / n, w = 0.9; pts.push([a[0] + (c[0] - a[0]) * k + (w * Math.sin(d / 31)) / 111195, a[1] + (c[1] - a[1]) * k + (w * Math.cos(d / 23)) / 84180, t]); d += gap; t += gap / (3.3 + 0.32 * Math.sin(d / 610 + 0.6) + 0.12 * Math.sin(d / 170)); at += gap; while (at >= m(l[i], l[i + 1])) { at -= m(l[i], l[i + 1]); i = (i + 1) % (l.length - 1); } }
  let p = [0, 0, 0]; const text = pts.map(q => { const x = [Math.round(q[0] * 1e5), Math.round(q[1] * 1e5), Math.round(q[2] * 10)], r = x.map((v, j) => v - p[j]).join(','); p = x; return r; }).join(';'); return { pts, text, km: Math.round(d) / 1000, sec: Math.round(t) };
};
const lift = (ex, w, r, n, lo, hi) => ({ ex, lo, hi, sets: Array.from({ length: n }, () => ({ w, r, done: true })) }), ses = (id, ago, items) => ({ id, name: 'Full body A', start: NOW - ago * DAY, end: NOW - ago * DAY + 3.4e6, items });
const LOG = [ses('a', 7, [lift('hack-squat', 90, 5, 1, 5, 8), lift('incline-smith-press', 87.5, 7, 2, 5, 8), lift('chest-supported-row', 70, 8, 2, 5, 10)]), ses('c', 4, [lift('inverted-row', null, 14, 2, 8, 12), lift('negative-pull-up', null, 5, 2, 3, 5), lift('pull-up', null, 11, 2, 5, 10), lift('tuck-front-lever', null, 14, 2, 10, 20)])];
const PARTS = {
  // Logging, volume and switching splits, on a Saturday that never changes.
  async lift() {
    const { p, shot, go, btn } = await open(); await p.clock.install({ time: NOW }); await go('/'); await btn('Use this split').click(); await p.waitForTimeout(500); await p.evaluate(s => { localStorage['halfset:sessions'] = JSON.stringify(s); localStorage['halfset:backup'] = String(Date.now()); }, LOG);
    await go('/', 1200); await btn(/^Start Full body A/).click(); await shot('b1', 1500); await p.getByRole('checkbox').filter({ visible: true }).first().click(); await shot('b2', 1100); await btn('Cancel workout').click(); await p.waitForTimeout(500); await btn('Throw it away').click(); await p.waitForTimeout(500);
    await go('/switch', 1200); await p.getByText('Upper/lower, 4 days').first().click(); await shot('a2', 1200); await go('/volume'); await shot('c0', 5000); await go('/exercise/kelso-shrug'); await shot('d-kelso-shrug', 5000); await go('/exercise/lat-pulldown'); await shot('d-lat-pulldown', 5000);
  },
  async maker() { const { p, shot, go, btn } = await open(); await go('/make', 1200); for (const n of ['Full gym', '4 days a week', '60 min']) await btn(n).click(); await btn(/^More of/).click(); await btn('Chest').click(); await btn(/^More of/).click(); await p.mouse.move(195, 500); await p.mouse.wheel(0, -4000); await shot('make', 1200); const at = await p.getByText('Your week', { exact: true }).filter({ visible: true }).last().boundingBox(); await p.mouse.wheel(0, at.y - 130); await shot('week', 1200); },
  async run() {
    const lap = jog(2532), done = jog(5076, 30), half = jog(1630), last = half.pts.at(-1), { c, p, shot, go, btn } = await open({ permissions: ['geolocation'], geolocation: { latitude: last[0], longitude: last[1], accuracy: 5 } });
    await p.addInitScript(([done, lap, half]) => {
      if (localStorage['halfset:runs']) return; const now = Date.now(); Object.assign(localStorage, { 'halfset:runs': JSON.stringify([{ id: 'r1', at: now - 864e5, km: done.km, sec: done.sec, type: 'Easy', gps: true }]), 'halfset:route:r1': done.text, 'halfset:routes': JSON.stringify([{ id: 'wlap01', name: 'Reservoir lap', km: lap.km, at: now }]), 'halfset:route:wlap01': lap.text.replace(/(^|;)([^,]+,[^,]+),[^;]+/g, '$1$2,0'),
        'halfset:live': JSON.stringify({ start: now - half.sec * 1000, paused: true, cut: true, vs: 'wlap01' }), 'halfset:live:tail': `0|${half.text}` });
    }, [done, lap, half].map(({ text, km, sec }) => ({ text, km, sec })));
    // The recording goes on where it was left. It takes some 40 metres until it shows the pace right now.
    await go('/run', 1500); await btn('Resume').click(); for (const q of [0, 1, 2, 3].map(i => [last[0] + i * 1e-7, last[1]]).concat(jog(1684, 0, 3.4).pts.slice(-17))) { await c.setGeolocation({ latitude: q[0], longitude: q[1], accuracy: 5 }); await p.waitForTimeout(1000); } await shot('live', 2500);
    await go('/run/r1', 1000); await shot('e1', 5000);
  },
  // An old program in a plain notes page, read by the app's own text reader.
  async import() {
    const n = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5 })).newPage(); await n.setContent(`<body style="margin:0;background:#FFFDF6;font-family:sans-serif;color:#26231C"><div style="padding:26px 24px"><div style="color:#B98A1E;font-size:17px">Notes</div><h1 style="font-size:30px;margin:26px 0 18px">Push Day</h1>${['Bench Press 3 x 5-8', 'Seated DB Press 2 x 8-12', 'Cable Crossover 3 x 10-15', 'Tricep Pushdown 4 x 12', 'JM Press 2 x 6-8'].map(x => `<p style="font-size:23px;margin:0;padding:17px 0;border-bottom:1px solid #EDE6D2">${x}</p>`).join('')}</div></body>`); await n.screenshot({ path: `${out}/old.png` }); await n.close();
    const { p, shot, go, btn } = await open(); await go('/'); await btn('Use this split').click(); await p.waitForTimeout(500); await go('/import'); const [ask] = await Promise.all([p.waitForEvent('filechooser'), btn('Choose screenshots').click()]); await ask.setFiles(`${out}/old.png`); await p.getByText('Compare this with your program', { exact: false }).waitFor({ timeout: 60000 }); await shot('f2', 1000);
  },
  // Someone further along, for the stats, skills, food and sleep pages.
  async you() {
    const { p, shot, go } = await open(); await p.addInitScript(YEAR); await p.addInitScript(() => {
      const at = h => { const d = new Date(); d.setHours(h, 20, 0, 0); return +d; }, E = (id, h, name, g, amt, n) => ({ id, at: at(h), name, g, amt, n }), today = new Date().toDateString(), key = 'halfset:eats', all = JSON.parse(localStorage[key] ?? '[]'); if (all.some(e => e.id === 'f1')) return;
      localStorage[key] = JSON.stringify([...all.filter(e => new Date(e.at).toDateString() !== today), E('f1', 7, 'Oats, dry', 80, '80 g', '303,10.5,54.2,5.2,8.1,.8,.9'), E('f2', 7, 'Banana', 118, '1 x 1 medium', '105,1.3,27,.4,3.1,14.4,.1'), E('f3', 10, 'Greek yogurt, plain, nonfat', 250, '250 g', '148,25.5,9,1,0,8.1,.3'), E('f4', 13, 'Chicken breast, cooked', 200, '200 g', '330,62,0,7.1,0,0,2'), E('f5', 13, 'White rice, cooked', 250, '250 g', '325,6.7,70.5,.7,1,.1,.2'), E('f6', 16, 'Protein shake', 0, 'Quick entry', '180,32,6,3')]);
      const s = JSON.parse(localStorage['halfset:state']); s.tier = 5; s.sleeps = s.sleeps.map((n, i) => ({ ...n, at: n.at + [0, 25, -20, 50, 10, -35, 40][i % 7] * 6e4 })); localStorage['halfset:state'] = JSON.stringify(s);
    });
    await p.addInitScript(() => { const real = Date.now; let held = null; Date.now = () => held ?? real(); window.hold = v => { held = v; }; }); const tap = () => p.mouse.click(195, 300), part = async n => { await p.getByRole('button', { name: new RegExp(`^${n}: `) }).filter({ visible: true }).first().click(); await shot(n.toLowerCase(), 3500); };
    await go('/me', 4500); await tap(); await shot('you', 1300); await part('Lungs'); await part('Bandana'); await part('Brain'); await go('/skills'); await shot('skills'); await go('/fuel'); await shot('food'); await p.getByRole('tab', { name: 'Sleep' }).first().click(); await shot('sleep', 700);
    if (clip) { // the clip on the homepage: a flex and a dance, one picture per step. The first ten are him getting into position.
      await go('/me', 4500); const T = await p.evaluate(() => Date.now() + 1000); await p.evaluate(t => window.hold(t), T); await tap(); for (let i = 0; i < 204; i++) { await p.evaluate(t => new Promise(r => { window.hold(t); requestAnimationFrame(() => requestAnimationFrame(r)); }), T + (i * 1000) / 24); await p.screenshot({ path: `${clip}/${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 95 }); }
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '24', '-start_number', '10', '-i', `${clip}/%03d.jpg`, '-vf', 'scale=780:1688', '-c:v', 'libx264', '-crf', '27', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}/spin.mp4`]); console.log('spin');
    }
  },
};
let fails = 0; await Promise.all(Object.entries(PARTS).filter(([k]) => !only.length || only.includes(k)).map(([k, f]) => f().catch(e => { fails++; console.error(`${k}: ${e.message.slice(0, 500)}`); }))); await b.close(); process.exit(fails ? 1 : 0);
