// What four testers found, walked again. node test/e2e7.mjs <web export folder> <screenshot folder>
import { chromium } from 'playwright-core'; import { mkdirSync } from 'node:fs'; import { serve } from './serve.mjs'; import { YEAR } from './year.mjs';
const [dir, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const srv = await serve(dir), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = []; let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m); };
const U = srv.at, seen = l => l.filter({ visible: true }).last(), wait = p => p.waitForTimeout(560);
const page = async (o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...o }), p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(e.message)); return p; };
const btn = async (p, n) => { await wait(p); await seen(p.getByRole('button', { name: n, exact: typeof n === 'string' })).click(); }, tab = async (p, n) => { await wait(p); await seen(p.getByRole('tab', { name: n })).click(); await wait(p); }, shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` }), st = (p, k = 'state') => p.evaluate(k => JSON.parse(localStorage[`halfset:${k}`] ?? '[]'), k), text = p => p.locator('body').innerText();
const part = (name, f) => f().catch(e => ok(false, `${name}: ${String(e).slice(0, 400)}`));

const lift = async () => {
  const p = await page(); await p.goto(U); await btn(p, 'Use this split'); await btn(p, /^Start Full body/); await wait(p);
  const l = 'Incline Smith press', box = n => seen(p.getByLabel(`${l} set ${n} weight`, { exact: true })), tick = n => seen(p.getByRole('checkbox', { name: `${l} set ${n} done` }));
  await tick(1).click({ force: true }); ok(await p.getByText('Enter the weight first.').isVisible(), 'the tick says what is missing');
  await box(1).fill('6'); await wait(p); await tick(1).click(); await wait(p); ok(await box(2).inputValue() === '6', 'the weight carries on'); await box(1).fill('60'); await wait(p); ok(await box(2).inputValue() === '60', 'a corrected weight carries on too'); await shot(p, '1-typo');
  await wait(p); await tick(1).click(); await wait(p); ok(!(await st(p)).lastSet, 'unticking the only set stops the clock'); await tick(1).click();
  await btn(p, `${l} set 1, set type`); await btn(p, 'Drop set'); await btn(p, `${l} set 1, set type`); await wait(p); ok(!(await p.getByRole('button', { name: 'Warm-up', exact: true }).filter({ visible: true }).count()), 'a set with a drop set cannot become a warm-up');
};
const split = async () => {
  const p = await page(); await p.goto(`${U}/builder`); await wait(p); await seen(p.getByLabel('Split name', { exact: true })).fill('Mine'); await btn(p, 'Training day'); await btn(p, 'Rest day'); await wait(p); await p.reload(); await wait(p);
  ok(await seen(p.getByLabel('Split name', { exact: true })).inputValue() === 'Mine' && /1 session every 2 days/.test(await text(p)) && /unsaved changes are still here/.test(await text(p)), 'a half-built split survives a restart'); await shot(p, '2-builder');
  await btn(p, 'Save and use'); await wait(p); ok((await st(p)).plan?.name === 'Mine' && await p.evaluate(() => !localStorage['halfset:split']), 'and is used once saved');
  await p.goto(`${U}/builder?id=${(await st(p)).plan.splitId}`); await wait(p); ok(!(await p.getByRole('button', { name: 'Save', exact: true }).count()) && !/unsaved changes/.test(await text(p)), 'the split in use has one way to save');
};
const run = async () => {
  const p = await page({ permissions: ['geolocation'], geolocation: { latitude: 48.85, longitude: 2.35, accuracy: 5 } }); await p.goto(`${U}/run`); await btn(p, 'Start run'); await seen(p.getByRole('button', { name: 'Pause' })).waitFor(); await wait(p);
  await btn(p, /^Back to the app/); await p.goto(`${U}/settings`); await btn(p, 'Running'); await wait(p); ok(/A run is being recorded/.test(await text(p)) && !((await st(p)).hide ?? []).includes('run'), 'running cannot be hidden during a run'); await shot(p, '3-hide');
  const q = await page(); await q.goto(`${U}/cardio`); await wait(q); await btn(q, 'Add by hand'); await seen(q.getByLabel('Distance in km', { exact: true })).fill('10'); await seen(q.getByLabel('Time', { exact: true })).fill('1:30'); await wait(q); ok(await seen(q.getByRole('button', { name: 'Save run' })).isDisabled(), 'an impossible pace is not saved'); await btn(q, 'Use 1:30:00 instead'); await btn(q, 'Save run'); await wait(q); ok((await st(q, 'runs'))[0]?.sec === 5400, 'and the likely time is one tap');
};
const lost = async () => {
  // GPS that works for a moment and is then taken away
  const p = await page(); await p.addInitScript(() => { Object.defineProperty(navigator, 'geolocation', { value: { watchPosition(good, bad) { let n = 0; const t = setInterval(() => { if (n++ < 3) good({ coords: { latitude: 48.85 + n * 5e-5, longitude: 2.35, accuracy: 5 }, timestamp: Date.now() }); else { clearInterval(t); bad({ code: 1 }); } }, 900); return 1; }, clearWatch() {} } }); });
  await p.goto(`${U}/run`); await btn(p, 'Start run'); await p.getByText(/may no longer use your location/).waitFor(); ok(/not measuring/.test(await text(p)), 'losing GPS is not shown as standing still'); await shot(p, '4-lost');
};
const you = async () => {
  const p = await page(); await p.addInitScript(YEAR); await p.goto(`${U}/me`); await p.waitForTimeout(3500); await btn(p, /^Brain: /); await btn(p, 'Sleep'); await wait(p); ok(/Going to bed/.test(await text(p)), 'the brain opens sleep');
  await tab(p, 'You'); await btn(p, /^Lungs: /); await btn(p, 'Settings'); await btn(p, 'Running'); await btn(p, 'Back'); await p.waitForTimeout(2500); ok(/Tap him for another/.test(await text(p)), 'hiding a part goes back to the whole body'); await shot(p, '5-you');
  await tab(p, 'Fuel'); await tab(p, 'Food'); await btn(p, /Change targets/); await wait(p); for (const [k, v] of [['Calories', ''], ['Protein, g', '20'], ['Carbs, g', '10'], ['Fat, g', '10']]) await seen(p.getByLabel(k, { exact: true })).fill(v); await wait(p); ok(/add up to about 210 kcal/.test(await text(p)) && await seen(p.getByRole('button', { name: 'Save', exact: true })).isDisabled(), 'starvation targets are refused without calories too'); await shot(p, '6-low');
};
await Promise.all([part('lift', lift), part('split', split), part('run', run), part('lost', lost)]); await part('you', you);
ok(!errs.length, `no errors ${[...new Set(errs)].slice(0, 3).join(' | ')}`); await b.close(); srv.close?.(); process.exit(fails ? 1 : 0);
