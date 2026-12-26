// Draws made-up routine screens in common layouts, so the real text reader has something to read.
import { chromium } from 'playwright-core';
const css = (d) => `<style>*{box-sizing:border-box;margin:0}body{width:390px;font-family:sans-serif;background:${d ? '#111' : '#fff'};color:${d ? '#eee' : '#111'};padding:14px;font-size:15px}h1{font-size:22px;margin:10px 0}h2{font-size:17px;margin:16px 0 4px}.m{color:${d ? '#aaa' : '#666'}}.r{display:flex;justify-content:space-between;padding:7px 0}.b{background:#2673e8;color:#fff;text-align:center;padding:10px;border-radius:8px;margin:12px 0}</style><div class=r><b>9:41</b><span class=m>87%</span></div>`;
const table = (n, rows) => `<h2 style="color:#4a90f0">${n}</h2><div class="r m"><span>SET</span><span>PREVIOUS</span><span>KG</span><span>REPS</span></div>${rows.map((r, i) => `<div class=r><b>${i + 1}</b><span class=m>${r[0]} kg x ${r[1]}</span><span>${r[0]}</span><span>${r[1]}</span></div>`).join('')}<div class="m">+ Add Set</div>`;
const pages = {
  table: css(1) + '<h1>Upper A</h1>' + table('Lat Pulldown (Cable)', [[60, 10], [60, 9], [55, 10]]) + table('Incline Bench Press (Smith)', [[70, 8], [70, 7]]) + table('Lateral Raise (Dumbbell)', [[10, 12], [10, 12], [10, 11]]) + '<div class=b>Add Exercise</div>',
  list: css(0) + '<h1>Push Day</h1><div class=b>Start Workout</div>' + [['Bench Press', '3 x 5-8'], ['Seated DB Press', '2 x 8-12'], ['Cable Crossover', '3 x 10-15'], ['Tricep Pushdown', '4 x 12'], ['JM Press', '2 x 6-8']].map(r => `<div class=r><b>${r[0]}</b><span>${r[1]}</span></div>`).join(''),
  notes: css(0) + ['<b>Day 1</b>', 'SLDL 2x8', 'Kelso shrugs 2x10', 'Leg ext 3x8-10', 'Supinations 2x15', '<br><b>Day 2</b>', 'Pull ups 3x6', 'Chest supported row 3x8', 'Seated leg curl 2x8', 'Preacher curl 2x8', 'Zorbo flings 3x10'].map(x => `<div style="padding:4px 0">${x}</div>`).join(''),
  stacked: css(1) + '<h1>Lower</h1>' + [['Hack Squat', '3 sets · 6-10 reps'], ['Hip Adduction (Machine)', '2 sets · 10-12 reps'], ['Standing Calf Raise', '4 sets · 8-12 reps'], ['Romanian Deadlift (Barbell)', '2 sets · 5-8 reps'], ['Cable Crunch', '3 sets · 10-15 reps']].map(r => `<div style="padding:9px 0"><b>${r[0]}</b><div class=m>${r[1]}</div></div>`).join(''),
};
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable' });
const p = await b.newPage({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 2.5 });
for (const [k, h] of Object.entries(pages)) { await p.setContent(h); await p.screenshot({ path: new URL(`./${k}.png`, import.meta.url).pathname, fullPage: true }); }
await b.close();
