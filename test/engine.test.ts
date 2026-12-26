import { appendFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => { (globalThis as any).__DEV__ = true; });
vi.mock('expo-sqlite/localStorage/install', () => ({}));
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
import { dayChange } from '../src/lib/session';
import { EXERCISES, EX_BY_ID, LADDERS, TIP_IDS } from '../src/data/exercises';
import { MUSCLES, GROUPS, type Muscle } from '../src/data/muscles';
import { PATTERNS } from '../src/data/patterns';
import { SPLITS, STARTERS } from '../src/data/splits';
import { buildPlan, edited, MARGIN, worst, compare, fit, hardestSession, starterPlan, weeklySets } from '../src/lib/plan';
import { swapsFor, volumeOf } from '../src/lib/volume';
import { advise, cleanNum, doneSets, parseTime } from '../src/lib/log';
import map from '../assets/model/full-body-map.json';

describe('library', () => {
  it('has unique ids and names, valid muscles and patterns', () => {
    expect(new Set(EXERCISES.map(e => e.id)).size).toBe(EXERCISES.length);
    for (const e of EXERCISES) {
      expect(PATTERNS[e.pattern], e.name).toBeTruthy(); expect(e.equip, e.name).toBeTruthy(); expect(e.cue.length, e.name).toBeGreaterThan(8);
      expect(Object.keys(e.credits).length, e.name).toBeGreaterThan(0);
      for (const [m, v] of Object.entries(e.credits)) { expect(MUSCLES[m as Muscle], `${e.name} ${m}`).toBeTruthy(); expect(v).toBeGreaterThan(0); expect(v).toBeLessThanOrEqual(1); }
    }
    for (const p of Object.values(PATTERNS)) for (const m of [...p.one, ...p.half]) expect(MUSCLES[m], `${p.name} ${m}`).toBeTruthy();
  });
  it('no other name points at two exercises', () => {
    const seen: Record<string, string> = {}; const bad: string[] = [];
    for (const e of EXERCISES) for (const a of [e.name.toLowerCase(), ...e.aka]) { if (seen[a] && seen[a] !== e.id) bad.push(`${a}: ${seen[a]} / ${e.id}`); seen[a] = e.id; }
    expect(bad).toEqual([]);
  });
  it('every muscle is in the 3D model and has a direct exercise', () => {
    const keys = new Set(map.muscles.map(m => m.key));
    for (const [id, m] of Object.entries(MUSCLES)) { m.keys.forEach(k => expect(keys.has(k), k).toBe(true)); expect(EXERCISES.some(e => e.credits[id as Muscle] === 1), id).toBe(true); }
    expect(new Set(GROUPS.flatMap(g => g.muscles)).size).toBe(Object.keys(MUSCLES).length);
  });
  it('starters and ladders reference real exercises', () => {
    for (const s of STARTERS) s.lifts.forEach(([e]) => expect(EX_BY_ID[e], e).toBeTruthy());
    for (const l of LADDERS) l.steps.forEach(s => expect(EX_BY_ID[s.ex], s.ex).toBeTruthy());
  });
  it('has the lifts other apps miss', () => {
    for (const id of ['kelso-shrug', 'dumbbell-supination', 'dumbbell-pronation', 'jm-press', 'tibialis-raise', 'neck-curl', 'copenhagen-plank', 'katana-extension']) expect(EX_BY_ID[id], id).toBeTruthy();
  });
});

describe('volume', () => {
  it('counts a pulldown as half a biceps set', () => { const v = volumeOf({ 'lat-pulldown': 4 }); expect(v.groups.lats).toBe(4); expect(v.groups.biceps).toBe(2); });
  it('never counts one set twice in a group', () => { const v = volumeOf({ 'barbell-bench-press': 3 }); expect(v.groups.chest).toBe(3); expect(v.muscles.chest_up).toBe(1.5); });
  it('uses edited credits', () => { expect(volumeOf({ 'lat-pulldown': 4 }, { custom: {}, credits: { 'lat-pulldown': { lats: 1, biceps: 0.25 } } }).groups.biceps).toBe(1); });
  it('ignores warm-ups, unfinished and zero-rep sets', () => {
    expect(doneSets([{ id: 'a', name: '', start: 5, items: [{ ex: 'x', lo: 5, hi: 8, sets: [{ w: 1, r: 5, done: true }, { w: 1, r: 5, done: true, warm: true }, { w: 1, r: 5, done: false }, { w: 1, r: 0, done: true }] }] }], 0)).toEqual({ x: 1 });
  });
  it('offers pull-ups for pulldowns', () => { const s = swapsFor('lat-pulldown', undefined, EXERCISES).map(x => x.ex.id); expect(s.slice(0, 12)).toContain('pull-up'); });
});

describe('split switching', () => {
  const report: string[] = [];
  for (const st of STARTERS) for (const sp of SPLITS) it(`${st.id} > ${sp.id}`, () => {
    const t = Object.fromEntries(st.lifts), p = buildPlan(t, sp), w = weeklySets(p);
    expect(Object.keys(w).sort()).toEqual(Object.keys(t).sort());
    const rows = compare(t, w), worst = rows.reduce((a, b) => (Math.abs(b.diff) > Math.abs(a.diff) ? b : a));
    report.push(`${st.id} ${sp.id} worst ${worst.name} ${worst.before}>${worst.after.toFixed(1)} hardest ${hardestSession(p)!.sets} sessions ${p.days.filter(d => d.type !== '-').map(d => d.items.reduce((x, i) => x + i.sets, 0)).join('/')}`);
    if (process.env.SHOW) appendFileSync(process.env.SHOW, report.at(-1) + '\n');
    // One whole set in the rotation is the finest step there is.
    expect(Math.abs(worst.diff), report.at(-1)).toBeLessThanOrEqual(Math.max(1, 7 / sp.days.length));
    p.days.forEach(d => d.type !== '-' && expect(d.items.length, `${sp.id} ${d.name}`).toBeGreaterThan(0));
    p.days.forEach(d => d.items.forEach(i => { expect(Number.isInteger(i.sets) && i.sets > 0).toBe(true); }));
  });
  it('does not drift when switching back and forth', () => {
    const a = starterPlan('gym', 'fb3'); let p = a;
    for (const id of ['ap25', 'ulinf', 'bro', 'fbeod', 'fb3']) p = buildPlan(p.targets, SPLITS.find(s => s.id === id)!, p.reps);
    expect(p.days).toEqual(a.days);
  });
  it('puts lifts on the right day', () => {
    expect(fit('leg-extension', 'P')).toBe(0); expect(fit('stiff-leg-deadlift', 'A')).toBe(0); expect(fit('kelso-shrug', 'P')).toBe(2);
    const p = starterPlan('gym', 'ul4'); p.days.filter(d => d.type === 'U').forEach(d => expect(d.items.map(i => i.ex)).not.toContain('hack-squat'));
  });
  it('survives junk', () => {
    expect(() => buildPlan({}, SPLITS[0])).not.toThrow(); expect(() => buildPlan({ nope: 5, 'leg-press': NaN, 'pull-up': -3 }, SPLITS[0])).not.toThrow();
    expect(() => buildPlan({ 'pull-up': 3 }, { id: 'x', name: 'x', days: [] })).not.toThrow(); expect(() => buildPlan({ 'pull-up': 3 }, { id: 'x', name: 'x', days: ['-'] })).not.toThrow();
  });
});

describe('logging', () => {
  it('cleans numbers', () => {
    expect(cleanNum('-5', 200)).toBe(null); expect(cleanNum('99999', 200)).toBe(200); expect(cleanNum('62,5', 1000, 2)).toBe(62.5); expect(cleanNum('1e9', 200)).toBe(null); expect(cleanNum('', 200)).toBe(null); expect(cleanNum('abc', 200)).toBe(null);
  });
  it('double progression', () => {
    const s = (w: number, r: number) => ({ w, r, done: true });
    expect(advise([s(60, 8), s(60, 8)], 5, 8, 'load', 2.5)).toMatchObject({ w: 62.5, r: 5, up: true });
    expect(advise([s(60, 8), s(60, 6)], 5, 8, 'load', 2.5)).toMatchObject({ w: 60, r: 7, up: false });
    expect(advise([s(20, 8)], 5, 8, 'assist', 5)).toMatchObject({ w: 15, up: true });
    expect(advise([], 5, 8, 'load', 2.5)).toBe(null);
  });
  it('parses run times', () => { expect(parseTime('25:30')).toBe(1530); expect(parseTime('1:02:03')).toBe(3723); expect(parseTime('25')).toBe(1500); expect(parseTime('25:99')).toBe(null); expect(parseTime('x')).toBe(null); });
});
describe('persona regressions', () => {
  it('renaming a day or changing reps keeps the weekly targets', () => {
    const p = buildPlan(starterPlan('gym', 'fb3').targets, SPLITS.find(s => s.id === 'apinf')!);
    expect(edited(p, { ...p, days: p.days.map((d, i) => (i ? d : { ...d, name: 'x', items: d.items.map(x => ({ ...x, hi: 20 })) })) }).targets).toEqual(p.targets);
    const q = edited(p, { ...p, days: p.days.map((d, i) => (i ? d : { ...d, items: d.items.slice(1) })) }), gone = p.days[0].items[0].ex;
    for (const k in p.targets) if (k !== gone) expect(q.targets[k]).toBe(p.targets[k]);
  });
  it('never offers the opposite movement', () => { for (const s of swapsFor('dumbbell-supination', undefined, EXERCISES)) expect(s.ex.pattern).not.toBe('pron'); });
  it('offers sensible swaps', () => {
    const ids = (x: string) => swapsFor(x, undefined, EXERCISES).slice(0, 8).map(s => s.ex.id);
    expect(ids('reverse-nordic')).toContain('leg-extension'); expect(ids('wall-handstand-push-up').some(i => /press|pike/.test(i))).toBe(true); expect(ids('lat-pulldown')).toContain('pull-up'); expect(ids('lat-pulldown')).toContain('pull-up');
  });
  it('special tips point at real lifts', () => TIP_IDS.forEach(id => expect(EX_BY_ID[id], id).toBeTruthy()));
});

describe('keeping changes made during a workout', () => {
  const p = starterPlan('gym', 'fb3'), day = p.days.findIndex(d => d.items.length), d = p.days[day];
  const sess = (f: (x: any[]) => any[]) => ({ id: 'a', name: d.name, start: 0, day, items: f(d.items.map(i => ({ ex: i.ex, lo: i.lo, hi: i.hi, sets: Array.from({ length: i.sets }, () => ({ w: 1, r: 5, done: true })) }))) }) as any;
  it('says nothing when the day was followed, even with a warm-up marked', () => {
    expect(dayChange(sess(x => x), p, x => x)).toBeNull();
    expect(dayChange(sess(x => { x[0].sets[0].warm = true; return x; }), p, x => x)).toBeNull();
  });
  it('offers a swap and an added set', () => {
    const c = dayChange(sess(x => { x[0].ex = 'kelso-shrug'; x[1].sets.push({ w: 1, r: 5, done: true }); return x; }), p, x => x)!;
    expect(c.lines).toHaveLength(2); expect(c.items[0].ex).toBe('kelso-shrug'); expect(c.items[1].sets).toBe(d.items[1].sets + 1);
  });
  it('keeps two entries of one lift apart, and stays quiet if the plan was edited meanwhile', () => {
    const items = [{ ex: 'hack-squat', sets: 2, lo: 5, hi: 8 }, { ex: 'hack-squat', sets: 1, lo: 15, hi: 20 }], q = { ...p, days: p.days.map((x, i) => (i === day ? { ...x, items } : x)) };
    const rows = (n: number) => Array.from({ length: n }, () => ({ w: 1, r: 5, done: true }));
    const a = { id: 'a', name: d.name, start: 0, day, items: [...items.map(i => ({ ...i, sets: rows(i.sets) })), { ex: 'kelso-shrug', lo: 8, hi: 12, sets: rows(2) }] } as any;
    const c = dayChange(a, q, x => x)!; expect(c.items.map(i => [i.ex, i.sets, i.hi])).toEqual([['hack-squat', 2, 8], ['hack-squat', 1, 20], ['kelso-shrug', 2, 12]]); expect(c.lines).toHaveLength(1);
    expect(dayChange({ ...a, planEdited: true }, q, x => x)).toBeNull();
  });
});

describe('switching stays within one set a week', () => {
  // Small seeded generator so a failure can be repeated.
  const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  it.each(STARTERS.map(s => s.id))('every ready-made split, %s', id => {
    const t = Object.fromEntries(STARTERS.find(s => s.id === id)!.lifts);
    for (const s of SPLITS) expect(worst(t, buildPlan(t, s)), s.id).toBeLessThanOrEqual(MARGIN);
  });
  it('random lifts, volumes and home-made rotations', () => {
    const r = rng(7), types = ['F', 'U', 'L', 'A', 'P', 'T', 'M', 'S', 'X', 'G', 'C', 'H', '-', '=chest,triceps', '=quads,calves,abs', '=lats,upback,rdelt'];
    const bad: string[] = [];
    for (let k = 0; k < 250; k++) {
      const t: Record<string, number> = {}; const n = 5 + Math.floor(r() * 25);
      for (let i = 0; i < n; i++) t[EXERCISES[Math.floor(r() * EXERCISES.length)].id] = 1 + Math.floor(r() * 12) / 2;
      const days = Array.from({ length: 1 + Math.floor(r() * 14) }, () => types[Math.floor(r() * types.length)]); if (!days.some(d => d !== '-')) days[0] = 'F';
      const p = buildPlan(t, { id: 'mine', name: 'x', days }), w = worst(t, p);
      if (w > MARGIN + 1e-9) bad.push(`${k}: ${w.toFixed(2)} ${days.join(' ')} n${n}`);
      expect(p.days.length).toBeLessThanOrEqual(28); expect(new Set(p.days.flatMap(d => d.items.map(i => i.ex))).size).toBe(Object.keys(t).length);
    }
    expect(bad).toEqual([]);
  }, 60000);
  it('one switch never moves the shown numbers by more than one set, whatever came before', () => {
    const bad: string[] = [];
    for (const g of STARTERS) { const t = Object.fromEntries(g.lifts); for (const a of SPLITS) { const x = buildPlan(t, a); for (const b of SPLITS) { if (a === b) continue; const y = buildPlan(t, b, x.reps, undefined, x), w = Math.max(worst(weeklySets(x), y), worst(t, y)); if (w > MARGIN + 1e-9) bad.push(`${g.id} ${a.id} ${b.id} ${w.toFixed(2)} ${y.days.length}`); } } }
    expect(bad).toEqual([]);
  }, 60000);
  it('long random chains stay true too', () => {
    const r = rng(11), bad: string[] = [];
    for (let k = 0; k < 40; k++) { const t: Record<string, number> = {}; for (let i = 0; i < 8 + r() * 18; i++) t[EXERCISES[Math.floor(r() * EXERCISES.length)].id] = 1 + Math.floor(r() * 12) / 2; let p = buildPlan(t, SPLITS[0]); for (let i = 0; i < 12; i++) { const s = SPLITS[Math.floor(r() * SPLITS.length)], q = buildPlan(t, s, p.reps, undefined, p), w = Math.max(worst(weeklySets(p), q), worst(t, q)); if (w > MARGIN + 1e-9) bad.push(`${k} ${s.id} ${w.toFixed(2)}`); p = q; } }
    expect(bad).toEqual([]);
  }, 60000);
  it('single sets stay single, and a lift keeps off back-to-back days when it can', () => {
    const t = Object.fromEntries(STARTERS[3].lifts.map(([e]) => [e, 3.5])), one = { days: SPLITS.find(s => s.id === 'fbeod')!.days.map(d => ({ type: d, name: d, items: d === '-' ? [] : Object.keys(t).map(ex => ({ ex, sets: 1, lo: 5, hi: 8 })) })) };
    const p = buildPlan(t, SPLITS.find(s => s.id === 'fbeod')!, {}, undefined, one); for (const d of p.days) for (const i of d.items) expect(i.sets).toBe(1);
    for (const g of STARTERS) { const q = buildPlan(Object.fromEntries(g.lifts), SPLITS.find(s => s.id === 'fb5')!); for (const [ex] of g.lifts) { const on = q.days.flatMap((d, i) => (d.items.some(x => x.ex === ex) ? [i] : [])); if (on.length === 2) expect(Math.min(on[1] - on[0], 7 - on[1] + on[0]), ex).toBeGreaterThan(1); } }
  });
  it('puts lifts on the muscles picked for a home-made day', () => {
    expect(fit('machine-preacher-curl', '=biceps,brach')).toBe(2); expect(fit('leg-extension', '=biceps,brach')).toBe(0);
    const p = buildPlan({ 'pec-deck': 4, 'leg-extension': 4 }, { id: 'mine', name: 'x', days: ['=chest', '=quads', '-'], names: ['Bench day', 'Leg day', 'Rest'] });
    for (const d of p.days) for (const i of d.items) expect(d.name.startsWith(i.ex === 'pec-deck' ? 'Bench day' : 'Leg day')).toBe(true);
  });
});
