// The website in a real browser, on phones and a desktop, then the app inside it. Give it the address and a folder for pictures.
//   node site/serve.mjs 8090 & node test/site.mjs http://localhost:8090 /tmp/site-shots
//   node site/serve.mjs 8091 --dir=site/dist-hub --github=/halfset & node test/site.mjs http://localhost:8091/halfset /tmp/hub-shots
import { chromium } from 'playwright-core'; import { mkdirSync } from 'node:fs';
const [,, base, out] = process.argv; mkdirSync(out, { recursive: true });
const { origin, pathname } = new URL(base), root = pathname.replace(/\/$/, ''), hub = root !== '', bad = [], ok = (c, m) => { if (!c) bad.push(m); console.log(c ? 'ok ' : 'BAD', m); };
const map = await fetch(`${base}/sitemap.xml`).then(r => (r.ok ? r.text() : '')), listed = [...map.matchAll(/<loc>https:\/\/[^/]+([^<]*)<\/loc>/g)].map(m => m[1].slice(root.length) || '/');
const paths = [...(listed.length ? listed : ['/', '/pricing/', '/support-us/', '/help/', '/contact/', '/about/', '/press/', '/security/', '/privacy/', '/terms/', '/refunds/', '/delete-data/', '/credits/']), '/nope'], links = new Set();
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const watch = (p, errs) => { p.setDefaultTimeout(20000); p.on('console', m => m.type() === 'error' && !/404 \(|Estimating resolution/.test(m.text()) && errs.push(m.text())); p.on('pageerror', e => errs.push(e.message)); };

async function look(name, viewport) { // every page at one size
  const p = await b.newPage({ viewport }), errs = []; watch(p, errs);
  for (const x of paths) {
    await p.goto(base + x, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready);
    const wide = await p.evaluate(() => [...document.querySelectorAll('main *,header *,footer *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.skip,.film,.strip,.wires,.view h1')).map(e => `${e.tagName}.${e.className}`).slice(0, 3)); if (wide.length) bad.push(`${name} ${x} too wide: ${wide}`);
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push(`${name} ${x} scrolls sideways`);
    for (const h of await p.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))) links.add(h);
    if (hub && await p.locator('.todo').count()) bad.push(`${x} shows a blank`);
    if (name === 'desk' || name === 'phone') { await p.evaluate(async () => { document.querySelectorAll('img').forEach(i => { i.loading = 'eager'; }); await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); }); const n = await p.evaluate(() => [...document.images].filter(i => !i.naturalWidth).length); if (n) bad.push(`${name} ${x} has ${n} broken pictures`); if (x !== '/') await p.screenshot({ path: `${out}/${name}${x.replace(/\W+/g, '_')}.png`, fullPage: true }); }
  }
  ok(!errs.length, `${name}: ${paths.length} pages without errors ${errs.slice(0, 3)}`); await p.close();
}
async function use(name, viewport) { // the parts of the homepage that do something
  const p = await b.newPage({ viewport }), errs = []; watch(p, errs); await p.goto(`${base}/`, { waitUntil: 'load' }); await p.locator('#hits li').first().waitFor();
  await p.getByText('Push/pull/legs, 6 days').first().click(); ok(await p.locator('#to').textContent() === 'Push/pull/legs, 6 days', `${name}: switcher changes the split`);
  await p.selectOption('#all', 'ulinf'); ok(/1 set/.test(await p.locator('#sum').textContent()) && await p.locator('.picks input:checked').count() === 0, `${name}: list of all splits works`);
  ok(/Kelso/.test(await p.locator('#hits').textContent()), `${name}: search starts with an example`);
  for (const [q, r] of [['JM press', /JM press/], ['tibialis', /Tibialis/], ['front lever', /lever/i], ['supinations', /supination/i], ['zzz', /^$/], ['<img src=x>', /^$/]]) { await p.fill('#lift', q); ok(r.test(await p.locator('#hits').textContent()), `${name}: search "${q}"`); }
  const biceps = p.locator('.bars li', { hasText: 'Biceps' }).locator('b'), was = await biceps.textContent(); await p.locator('.flip').click(); ok(was === '2' && await biceps.textContent() === '1' && /missing/.test(await p.locator('#told').textContent()), `${name}: without helpers the biceps drop from 2 to 1`);
  if (await p.locator('.next').isVisible()) { await p.locator('.next').click(); await p.waitForFunction(() => document.querySelector('.strip').scrollLeft > 200 && !document.querySelector('.prev').disabled); ok(true, `${name}: the arrows move the row of screens`); }
  ok(!errs.length, `${name}: the parts to try work without errors ${errs.slice(0, 3)}`); await p.close();
}
const on = (p, id) => p.waitForFunction(i => document.querySelector('.stop.on')?.id === i && document.querySelector('.film canvas').classList.contains('on'), id), still = async p => { let was = -1; for (;;) { const y = await p.evaluate(() => scrollY); if (y === was) return y; was = y; await p.waitForTimeout(250); } };
/** A few numbers from the middle of the film, to see whether it moves. */
const print = p => p.evaluate(() => { const c = document.querySelector('.film canvas'), s = document.createElement('canvas'); s.width = 64; s.height = 36; const g = s.getContext('2d'); g.drawImage(c, 0, 0, 64, 36); return [...g.getImageData(0, 0, 64, 36).data].reduce((a, x, i) => (a * 31 + x * (i % 7)) % 1e9, 7); });
async function walk(name, viewport) { // the film
  const p = await b.newPage({ viewport }), errs = []; watch(p, errs); await p.goto(`${base}/`, { waitUntil: 'load' }); await on(p, 'gym'); await p.locator('.hold').waitFor();
  const seen = new Set(); for (let i = 0; i < 24; i++) { seen.add(await print(p)); await p.waitForTimeout(70); } ok(seen.size > 4, `${name}: the gym moves (${seen.size} different pictures)`);
  await p.locator('.hold').click(); await p.waitForTimeout(400); const a = await print(p); await p.waitForTimeout(400); ok(a === await print(p), `${name}: the pause button stops it`); await p.locator('.hold').click();
  await p.mouse.move(viewport.width / 2, viewport.height / 2); const H = await p.evaluate(() => document.querySelector('.view').offsetHeight);
  for (const [i, id] of ['start', 'running', 'lifting', 'skills', 'splits', 'bear'].entries()) { await p.mouse.wheel(0, H * 0.7); await on(p, id); const y = await still(p); ok(Math.abs(y - ((i + 1) * 1.12 + 0.06) * H) < 3, `${name}: a nudge walks on to ${id}`); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}-walk-${i + 1}.png` }); }
  if (viewport.width >= 1000) { await p.waitForFunction(() => /M.*L/.test(document.querySelector('.wires .over')?.getAttribute('d') ?? '')); ok(await p.evaluate(() => (document.querySelector('.wires .over').getAttribute('d').match(/M/g) ?? []).length === document.querySelectorAll('.stop.on li[data-m]').length), `${name}: every tag has a line to its muscle`); await p.locator('.bar nav a').first().click(); await on(p, 'lifting'); ok(true, `${name}: the menu jumps back to lifting`); await still(p); }
  await p.locator('.party').scrollIntoViewIfNeeded(); await p.locator('.party h2').scrollIntoViewIfNeeded(); await p.waitForFunction(() => document.querySelector('.party canvas').classList.contains('on')); await p.locator('.bar .btn').waitFor({ state: 'hidden' }); ok(true, `${name}: the party plays and the top bar is gone`); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${name}-party.png` });
  ok(!errs.length, `${name}: the walk has no errors ${errs.slice(0, 3)}`); await p.close();
}
async function calm() { // reduced motion shows still pictures and loads no film, and without scripts it is a plain page
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }), p = await c.newPage(), errs = [], packs = []; watch(p, errs); p.on('request', r => /\.bin\b/.test(r.url()) && packs.push(r.url())); await p.goto(`${base}/`, { waitUntil: 'load' }); await on(p, 'gym'); const a = await print(p); await p.locator('.way a').nth(4).click(); await on(p, 'splits'); await p.waitForFunction(() => document.querySelector('.film canvas').classList.contains('on')); await p.waitForTimeout(500); ok(!packs.length && a !== await print(p) && await p.locator('.hold').isHidden(), 'reduced motion: a still picture for every stop and no film'); ok(!errs.length, `reduced motion: no errors ${errs}`); await c.close();
  const d = await b.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false }), q = await d.newPage(); await q.goto(`${base}/`, { waitUntil: 'load' }); await q.screenshot({ path: `${out}/plain.png`, fullPage: true }); const heads = await q.locator('.stop h2').all(), at = []; for (const h of heads) at.push((await h.boundingBox())?.y ?? -1); ok(at.length === 6 && at.every((y, i) => y > (at[i - 1] ?? 0) + 60), 'without scripts: the six texts stand one below the other'); await d.close();
}
async function app() { // under /app, with the security rules on
  const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), errs = [], away = []; watch(p, errs); p.on('request', r => { if (!r.url().startsWith(base) && /^http/.test(r.url())) away.push(r.url()); });
  await p.goto(`${base}/app/`, { waitUntil: 'load' }); await p.getByText('Use this split').waitFor(); await p.screenshot({ path: `${out}/app.png` }); ok(true, 'app opens');
  await p.goto(`${base}/app/import`, { waitUntil: 'load' }); const chooser = p.waitForEvent('filechooser'); await p.getByText(/pick|choose|screenshot/i).filter({ visible: true }).last().click();
  try { await (await chooser).setFiles('test/shots/list.png'); await p.getByText('Check it').waitFor({ timeout: 60000 }); ok(true, 'app reads a screenshot'); } catch (e) { ok(false, `app reads a screenshot: ${e.message.split('\n')[0]}`); } await p.screenshot({ path: `${out}/app-import.png` });
  await p.goto(`${base}/app/exercise/kelso-shrug`, { waitUntil: 'load' }); await p.getByText('Kelso shrug').first().waitFor(); ok(new URL(p.url()).pathname === `${root}/app/exercise/kelso-shrug`, 'a link to one lift opens that lift'); await p.waitForTimeout(3000); await p.screenshot({ path: `${out}/app-body.png` });
  await p.goto(`${base}/app/privacy`, { waitUntil: 'load' }); await p.getByText('Privacy').first().waitFor(); ok(true, 'the privacy page of the app opens');
  ok(!errs.length, `app: no errors ${errs.slice(0, 4).join(' | ')}`); ok(!away.length, `app: talks to nobody else ${away}`); await c.close();
}
const step = f => f.catch(e => ok(false, e.message.split('\n').slice(0, 3).join(' ')));
await Promise.all([(async () => { await step(look('desk', { width: 1440, height: 900 })); await step(look('phone', { width: 375, height: 812 })); await step(look('tab', { width: 800, height: 1100 })); await step(look('tiny', { width: 320, height: 640 })); })(), (async () => { await step(use('desk', { width: 1440, height: 900 })); await step(use('tiny', { width: 320, height: 640 })); await step(app()); })(), (async () => { await step(walk('desk', { width: 1440, height: 900 })); await step(walk('phone', { width: 390, height: 844 })); await step(calm()); })()]);
for (const h of links) if (h.startsWith('/') && h !== '/delete-account') { const r = await fetch(origin + h); if (!r.ok) bad.push(`dead link ${h}`); if (hub && !h.startsWith(`${root}/`)) bad.push(`${h} leaves the folder of the site`); }
await b.close(); console.log(bad.length ? `\n${bad.length} problems\n${bad.join('\n')}` : `\nall good, ${links.size} links checked`); process.exit(bad.length ? 1 : 0);
