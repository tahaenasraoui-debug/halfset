// node test/e2e.mjs <web export folder> <screenshot folder>
import { chromium } from 'playwright-core'; import { mkdirSync } from 'node:fs'; import { serve } from './serve.mjs'; import { goTab } from './nav.mjs';
const [dir, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const srv = await serve(dir), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = []; let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m); };
const page = async (scheme = 'light') => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, colorScheme: scheme, hasTouch: true }); const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); return p; };
const U = srv.at, raw = (p, n, exact = true) => p.getByRole('button', { name: n, exact }).filter({ visible: true }).first();
// The app ignores the second half of a double tap, so press at the speed of a person.
const btn = (p, n, exact) => { const l = raw(p, n, exact), c = l.click.bind(l); l.click = async o => { await p.waitForTimeout(470); return c(o); }; return l; };
const shot = (p, n, full) => p.screenshot({ path: `${out}/${n}.png`, fullPage: !!full });
const tab = async (p, n) => { await p.waitForTimeout(100); await goTab(p, n); };
const st = p => p.evaluate(() => ({ ...JSON.parse(localStorage['halfset:state']), sessions: JSON.parse(localStorage['halfset:sessions'] ?? '[]'), runs: JSON.parse(localStorage['halfset:runs'] ?? '[]') }));
const p = await page();
try {
  await p.goto(U); await p.getByText('Set up your split').waitFor(); await shot(p, '01-start');
  await btn(p, 'Use this split').click(); await btn(p, 'Start Full body A').waitFor(); await shot(p, '02-next');
  await btn(p, 'Start Full body A').click(); await btn(p, 'Finish').waitFor(); await shot(p, '03-active');
  const w = p.getByLabel('Hack squat set 1 weight'); await w.fill('100'); await p.getByLabel('Hack squat set 1 reps').fill('8');
  await p.getByRole('checkbox', { name: 'Hack squat set 1 done' }).click(); await p.getByLabel('Incline Smith press set 1 weight').fill('62,5'); await p.getByRole('checkbox', { name: 'Incline Smith press set 1 done' }).click();
  await p.waitForTimeout(300); await shot(p, '04-logged');
  let s = await st(p); ok(s.active.items[0].sets[0].done && s.active.items[0].sets[0].w === 100, 'set saved the moment it is ticked'); ok(s.active.items[1].sets[0].w === 62.5, 'comma decimals');
  await p.reload(); await btn(p, 'Finish').waitFor(); ok(await p.getByRole('checkbox', { name: 'Hack squat set 1 done' }).isChecked(), 'workout survives a restart');
  await btn(p, 'Finish').click(); await btn(p, 'Save workout').click(); await p.getByText('Sets this session').waitFor(); await shot(p, '05-saved'); await btn(p, 'Done').click();
  s = await st(p); ok(s.sessions.length === 1 && s.sessions[0].items.length === 2, 'only ticked sets are kept'); ok(s.plan.next === 2, 'rotation moved to the next session');
  await tab(p, 'Volume'); await p.waitForTimeout(2500); await shot(p, '06-volume'); await btn(p, /^Biceps, /).click(); await p.waitForTimeout(900); await shot(p, '07-volume-biceps', true);
  await tab(p, 'Split'); await p.waitForTimeout(300); await shot(p, '08-plan'); await btn(p, 'Change split').click(); await p.getByText('Build your own').last().waitFor(); await shot(p, '09-splits');
  const before = (await st(p)).plan; await btn(p, /^Anterior\/posterior, 4 days/, false).click(); await p.getByText('Weekly sets', { exact: true }).last().waitFor(); await shot(p, '10-switch'); await btn(p, 'Switch to this split').click(); await btn(p, /Go back to/, false).waitFor(); s = await st(p);
  ok(s.plan.splitId === 'ap4' && JSON.stringify(s.plan.targets) === JSON.stringify(before.targets), 'split switched with the same weekly targets'); ok(p.url().endsWith('/plan'), 'lands on the split tab');
  await btn(p, /Go back to/, false).click(); ok(JSON.stringify((await st(p)).plan) === JSON.stringify(before), 'undo restores the exact old plan');
  await btn(p, 'Change split').click(); await btn(p, /^Infinity: anterior/, false).click(); await btn(p, 'Switch to this split').click(); await btn(p, /Go back to/, false).waitFor(); ok((await st(p)).plan.splitId === 'apinf', 'every split is free to use'); await btn(p, /Go back to/, false).click(); await shot(p, '11-free');
  await p.goto(U + '/exercise/kelso-shrug'); await p.waitForTimeout(3500); await shot(p, '12-kelso'); await p.goto(U + '/exercise/lat-pulldown'); await p.waitForTimeout(3000); await p.mouse.wheel(0, 700); await p.waitForTimeout(400); await shot(p, '13-pulldown-lower');
  await p.goto(U + '/exercises'); await p.getByPlaceholder('Search by any name').fill('kelso'); await p.waitForTimeout(300); await shot(p, '14-search'); await tab(p, 'Skill ladders'); await p.waitForTimeout(200); await shot(p, '15-skills');
  await p.goto(U + '/log'); await tab(p, 'Runs'); await btn(p, 'Add a run by hand').click(); await p.getByLabel('Distance in km').fill('5'); await p.getByLabel('Time', { exact: true }).fill('25:00'); await p.waitForTimeout(200); await shot(p, '16-run'); await btn(p, 'Save run').click(); ok((await st(p)).runs[0].km === 5, 'run saved');
  await p.goto(U + '/import'); const [fc] = await Promise.all([p.waitForEvent('filechooser'), btn(p, 'Choose screenshots').click()]); await fc.setFiles(['list', 'notes'].map(n => new URL(`./shots/${n}.png`, import.meta.url).pathname)); await p.getByText('Check it').waitFor({ timeout: 40000 }); await shot(p, '17-import', true);
  ok(await btn(p, 'Replace my split with this').isDisabled(), 'cannot save while a line is unclear'); await btn(p, 'Remove Zorbo flings').click(); while (await btn(p, 'This is right').count()) await btn(p, 'This is right').click(); await shot(p, '18-import-ready'); await btn(p, 'Replace my split with this').click(); await p.waitForTimeout(500); s = await st(p);
  ok(s.plan.splitId.startsWith('import') && s.plan.days.flatMap(d => d.items).length === 13, 'imported 13 lifts from two pictures'); await shot(p, '19-imported');
  await p.goto(U + '/settings'); await p.waitForTimeout(500); await shot(p, '20-settings'); await p.goto(U + '/day/0'); await p.waitForTimeout(400); await shot(p, '21-day');
  const d = await page('dark'); await d.goto(U); await btn(d, 'Use this split').click(); await btn(d, 'Start Full body A').click(); await d.waitForTimeout(400); await d.getByLabel('Hack squat set 1 weight').fill('100'); await d.getByRole('checkbox', { name: 'Hack squat set 1 done' }).click(); await shot(d, '22-dark-active'); await d.goto(U + '/volume'); await d.waitForTimeout(3000); await shot(d, '23-dark-volume');
  // Double taps, and a swap that is kept for next time.
  const x = await page(), dbl = async n => { await x.waitForTimeout(470); const r = await raw(x, n).boundingBox(); await x.mouse.dblclick(r.x + r.width / 2, r.y + r.height / 2, { delay: 40 }); await x.waitForTimeout(300); };
  await x.goto(U); await raw(x, 'Use this split').waitFor(); await dbl('Use this split'); ok(!(await st(x)).active, 'double tap on setup does not start a workout');
  await btn(x, 'Start Full body A').click(); await raw(x, 'Finish').waitFor(); await dbl('Finish'); ok(!!(await st(x)).active, 'double tap on Finish does not throw the workout away'); await btn(x, 'Keep going').click();
  await x.getByRole('checkbox', { name: 'Hack squat set 1 done' }).click({ force: true }); ok(await x.getByText('Enter the weight first.').isVisible() && !(await x.getByRole('checkbox', { name: 'Hack squat set 1 done' }).isChecked()), 'a loaded lift says it needs a weight before it can be ticked');
  await btn(x, 'Swap Hack squat').click(); await x.getByPlaceholder('Search by any name').fill('pendulum squat'); await btn(x, /Pendulum squat/, false).click();
  await x.getByLabel('Pendulum squat set 1 weight').fill('80'); await x.getByRole('checkbox', { name: 'Pendulum squat set 1 done' }).click(); await btn(x, 'Finish').click(); await btn(x, 'Save workout').click(); await btn(x, 'Keep changes').click(); await shot(x, '24-kept');
  ok((await st(x)).plan.days[0].items[0].ex === 'pendulum-squat', 'a swap can be kept for next time'); await btn(x, 'Done').click();
  await tab(x, 'Split'); const was = (await st(x)).plan.splitId; await btn(x, 'Change split').click(); await btn(x, /^Upper\/lower, 4 days/, false).click(); await raw(x, 'Switch to this split').waitFor(); await dbl('Switch to this split'); ok((await st(x)).undo.splitId === was, 'double tap on Switch keeps the undo');
  for (const u of ['/exercise/constructor', '/switch?id=constructor']) { await x.goto(U + u); await x.waitForTimeout(2500); ok((await x.locator('body').innerText()).trim().length > 10, `${u} is not a blank page`); }
} catch (e) { fails++; console.log('STOPPED', e.message.split('\n').slice(0, 6).join('\n')); await shot(p, 'zz-stopped'); }
console.log('page errors:', [...new Set(errs)].slice(0, 8)); await b.close(); srv.close(); process.exit(fails ? 1 : 0);
