// The browser version without a connection, on the finished website. node site/build.mjs first, then node test/offline.mjs [screenshot folder]
import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process'; import { mkdirSync } from 'node:fs';
const [out] = process.argv.slice(2); if (out) mkdirSync(out, { recursive: true });
const port = 8300 + (process.pid % 600), site = spawn(process.execPath, [new URL('../site/serve.mjs', import.meta.url).pathname, `${port}`], { stdio: 'ignore' }), U = `http://localhost:${port}`; process.on('exit', () => site.kill());
for (let i = 0; i < 50; i++) try { await fetch(U); break; } catch { await new Promise(r => setTimeout(r, 100)); }
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), errs = []; let fails = 0; const ok = (x, m) => { if (!x) fails++; console.log(x ? 'ok  ' : 'FAIL', m); };
p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(e.message)); const count = () => p.evaluate(async () => (await (await caches.open('halfset')).keys()).length), shot = n => out && p.screenshot({ path: `${out}/${n}.png` }), text = () => p.locator('body').innerText(), grow = async n => { let was = -1; for (let i = 0; i < 60; i++) { const now = await count(); if (now >= n && now === was) return now; was = now; await p.waitForTimeout(700); } return was; };
try {
  await p.goto(`${U}/app/`); await p.getByText('Use this split').waitFor(); await p.waitForFunction(() => navigator.serviceWorker.controller); const one = await grow(40);
  await c.setOffline(true); await p.goto(`${U}/app/`); await p.getByText('Use this split').waitFor(); ok(true, `after one visit it opens without a connection (${one} files kept)`); await shot('1-start');
  await p.goto(`${U}/app/exercises`); await p.getByText('Barbell bench press').first().waitFor(); ok(true, 'so does a page that was never opened before');
  await p.goto(`${U}/app/`); await p.getByRole('button', { name: 'Use this split' }).click(); await p.getByRole('button', { name: /^Start (?!a free)/ }).first().waitFor(); await p.reload(); await p.getByRole('button', { name: /^Start (?!a free)/ }).first().waitFor(); ok(true, 'what is done offline is still there after a reload');
  await c.setOffline(false); await p.goto(`${U}/app/`); await p.waitForTimeout(6000); const two = await grow(200); ok(two > one + 100, `the second visit fetches the pictures, the body and the food list (${two} files)`);
  await c.setOffline(true); await p.goto(`${U}/app/me`); await p.getByText(/Tap him for another/).waitFor({ timeout: 40000 }); ok(true, 'the 3D man dances offline'); await shot('2-man');
  await p.goto(`${U}/app/fuel`); await p.getByRole('button', { name: 'Add food' }).click(); await p.getByPlaceholder('Search foods').fill('oats'); await p.getByText(/oat/i).nth(1).waitFor(); ok(!/Halfset needs/.test(await text()), 'and foods can be searched');
} catch (e) { fails++; console.log('FAIL', e.message.split('\n').slice(0, 5).join('\n')); await shot('zz'); }
if (errs.length) { fails++; console.log('page errors', [...new Set(errs)].slice(0, 5)); } await b.close(); process.exit(fails ? 1 : 0);
