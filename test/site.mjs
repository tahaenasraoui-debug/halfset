// The website in a real browser, on a phone and a desktop. node site/serve.mjs 8090 & node test/site.mjs http://localhost:8090 /tmp/site-shots
import { chromium } from 'playwright-core'; import { mkdirSync, readFileSync } from 'node:fs';
const [,, base, out] = process.argv; mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), bad = [], ok = (c, m) => { if (!c) bad.push(m); console.log(c ? 'ok ' : 'BAD', m); };
const paths = ['/', '/pricing/', '/support-us/', '/help/', '/contact/', '/about/', '/press/', '/security/', '/privacy/', '/terms/', '/refunds/', '/delete-data/', '/credits/', '/nope'];
const links = new Set();
for (const [name, viewport] of [['desk', { width: 1440, height: 900 }], ['tab', { width: 800, height: 1100 }], ['phone', { width: 375, height: 812 }], ['tiny', { width: 320, height: 640 }]]) {
  const p = await b.newPage({ viewport }), errs = []; p.on('console', m => m.type() === 'error' && !/404 \(/.test(m.text()) && errs.push(m.text())); p.on('pageerror', e => errs.push(e.message));
  for (const x of paths) {
    await p.goto(base + x, { waitUntil: 'networkidle' });
    const wide = await p.evaluate(() => [...document.querySelectorAll('main *,header *,footer *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.skip')).map(e => e.tagName + '.' + e.className).slice(0, 3));
    if (wide.length) bad.push(`${name} ${x} too wide: ${wide}`);
    for (const h of await p.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))) links.add(h);
    if (name === 'desk' || name === 'phone') { await p.evaluate(async () => { document.querySelectorAll('img').forEach(i => { i.loading = 'eager'; }); await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); }); await p.screenshot({ path: `${out}/${name}${x.replace(/\W+/g, '_')}.png`, fullPage: true }); }
    if (name === 'desk') { const n = await p.evaluate(() => [...document.images].filter(i => !i.naturalWidth).length); if (n) bad.push(`${x} has ${n} broken pictures`); }
  }
  ok(!errs.length, `${name}: no errors ${errs.slice(0, 3)}`);
  if (name !== 'tab') {
    await p.goto(base, { waitUntil: 'networkidle' });
    await p.getByText('Push/pull/legs, 6 days').first().click(); ok(await p.locator('#to').textContent() === 'Push/pull/legs, 6 days', `${name}: switcher changes the split`);
    await p.selectOption('#all', 'ulinf'); ok(/1 set/.test(await p.locator('#sum').textContent()) && await p.locator('.picks input:checked').count() === 0, `${name}: list of all splits works`);
    ok(/Kelso/.test(await p.locator('#hits').textContent()), `${name}: search starts with an example`);
    for (const [q, r] of [['JM press', /JM press/], ['tibialis', /Tibialis/], ['front lever', /lever/i], ['supinations', /supination/i], ['zzz', /^$/], ['<img src=x>', /^$/]]) { await p.fill('#lift', q); ok(r.test(await p.locator('#hits').textContent()), `${name}: search "${q}"`); }
  }
  await p.close();
}
for (const h of links) if (h.startsWith('/') && h !== '/delete-account') { const r = await fetch(base + h); if (!r.ok) bad.push(`dead link ${h}`); }
// The app under /app, with the server's security rules on
const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), errs = [], away = [];
p.on('console', m => m.type() === 'error' && !/Estimating resolution/.test(m.text()) && errs.push(m.text())); p.on('pageerror', e => errs.push(e.message)); p.on('request', r => { if (!r.url().startsWith(base) && /^http/.test(r.url())) away.push(r.url()); });
await p.goto(base + '/app/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/app.png` });
ok((await p.locator('body').innerText()).length > 40, 'app opens');
await p.goto(base + '/app/import', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
const chooser = p.waitForEvent('filechooser', { timeout: 8000 }); await p.getByText(/pick|choose|screenshot/i).filter({ visible: true }).last().click().catch(() => {}); 
try { await (await chooser).setFiles('test/shots/list.png'); await p.getByText('Check it').waitFor({ timeout: 60000 }); ok(true, 'app reads a screenshot under /app'); } catch (e) { ok(false, 'app reads a screenshot under /app: ' + e.message.split('\n')[0]); }
await p.screenshot({ path: `${out}/app-import.png` });
await p.goto(base + '/app/exercise/kelso-shrug', { waitUntil: 'networkidle' }); await p.waitForTimeout(4000); await p.screenshot({ path: `${out}/app-body.png` });
ok(!errs.length, `app: no errors ${errs.slice(0, 4).join(' | ')}`); ok(!away.length, `app: talks to nobody else ${away}`);
await b.close(); console.log(bad.length ? `\n${bad.length} problems\n${bad.join('\n')}` : '\nall good'); process.exit(bad.length ? 1 : 0);
