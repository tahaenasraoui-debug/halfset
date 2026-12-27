import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => { const m = new Map<string, string>(); (globalThis as any).__DEV__ = true; (globalThis as any).localStorage = { getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => m.delete(k), setItem: (k: string, v: string) => m.set(k, v) }; });
vi.mock('expo-sqlite/localStorage/install', () => ({}));
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
import { EXERCISES } from '../src/data/exercises';
import { GROUP_BY_ID } from '../src/data/muscles';
import { musclesOf, SPLIT_BY_ID, SPLITS, STARTERS, typeOf } from '../src/data/splits';
import { readDate, readHistory, toSessions } from '../src/lib/history';
import { nameOf, parseProgram, planText, repeats } from '../src/lib/importer';
import { advise, trend, cleanNum, tidyNum, plates, ramp, records, working } from '../src/lib/log';
import { advance, starterPlan } from '../src/lib/plan';
import { dayChange, deleteCustom, editDays, planFor, replacePlan, swapEverywhere, edit, editEx, dropOffer, finish, keepChange, openOffer, shift, startSession, swapLift, without } from '../src/lib/session';
import { adopt, get, restore, safeData, safeSplit, set, toCsv, wipe } from '../src/lib/store';
import { apply, merge, readDoc, toDoc, type Doc } from '../src/lib/sync';
import { getEx } from '../src/lib/volume';
const kind = (x: string) => getEx(x)?.kind;
const ses = (id: string, start: number, w = 60, r = 5) => ({ id, name: 'A', start, items: [{ ex: 'lat-pulldown', lo: 5, hi: 8, sets: [{ w, r, done: true }] }] });
beforeEach(() => { vi.useRealTimers(); wipe(); });

describe('history from other apps', () => {
  it('reads Hevy', () => {
    const h = readHistory('"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"\n"Pull","28 Mar 2024, 17:29","28 Mar 2024, 18:29","","Lat Pulldown (Cable)",,"",0,"warmup",40,10,,,\n"Pull","28 Mar 2024, 17:29","28 Mar 2024, 18:29","","Lat Pulldown (Cable)",,"",1,"normal",60,8,,,\n"Pull","28 Mar 2024, 17:29","","","Lat Pulldown (Cable)",,"",2,"dropset",40,6,,,', EXERCISES)!;
    expect(h.needsUnit).toBe(false); expect(h.names[0]).toMatchObject({ ex: 'lat-pulldown', sets: 3 });
    const s = toSessions(h, { 'Lat Pulldown (Cable)': 'lat-pulldown' }, 'lb', kind); expect(s).toHaveLength(1); expect(s[0].items[0].sets).toHaveLength(3); expect(working(s[0].items[0])).toHaveLength(1); expect(new Date(s[0].start).getHours()).toBe(17);
  });
  it('reads Strong, with its unit missing and its rest rows', () => {
    const h = readHistory('Date;Workout Name;Duration;Exercise Name;Set Order;Weight;Reps;Distance;Seconds;Notes\n2023-01-05 18:00:00;Legs;1h;Squat (Barbell);1;225;5;0;0;"a; ""b"""\n2023-01-05 18:00:00;Legs;1h;Squat (Barbell);Rest Timer;0;0;0;90;\n2023-01-05 18:00:00;Legs;1h;Squat (Barbell);2;225;5;0;0;', EXERCISES)!;
    expect(h.needsUnit).toBe(true); const s = toSessions(h, { 'Squat (Barbell)': 'back-squat' }, 'lb', kind); expect(s[0].items[0].sets).toHaveLength(2); expect(s[0].items[0].sets[0].w).toBeCloseTo(102.06, 1); expect(s[0].items[0].note).toBe('a; "b"');
  });
  it('reads FitNotes and spots day-first dates', () => {
    const h = readHistory('Date,Exercise,Category,Weight,Weight Unit,Reps,Distance,Distance Unit,Time,Comment\n03/04/2024,Plank,Abs,,,,,,0:01:30,\n25/04/2024,Lat Pulldown,Back,60,kgs,8,,,,', EXERCISES)!;
    expect(new Date(h.rows[0].at).getMonth()).toBe(3); expect(h.rows[0].sec).toBe(90); expect(h.guessedDates).toBe(false);
  });
  it('reads its own export back, without body weight or runs', () => {
    set({ plan: starterPlan('gym', 'fb3') }); startSession(0); editEx(0, l => ({ ...l, sets: l.sets.map(x => ({ ...x, w: 100, r: 5, done: true })) })); finish(); set({ weights: [{ id: 'w', at: 5e11, kg: 80 }] });
    const h = readHistory(toCsv(get(), id => getEx(id)!.name), EXERCISES)!; expect(h.names).toHaveLength(1); expect(h.names[0]).toMatchObject({ ex: 'hack-squat', sure: true }); expect(h.needsUnit).toBe(false);
  });
  it('refuses junk', () => { for (const x of ['', 'a', 'a,b\n1,2', '\0\0', 'date,exercise,reps\n,,', '"'.repeat(999)]) expect(readHistory(x, EXERCISES)).toBeNull(); expect(readDate('99/99/2024', false)).toBeNull(); expect(readDate('Mar 3, 2024 5:05 PM', false)).toBe(new Date(2024, 2, 3, 17, 5).getTime()); });
});
describe('small tools', () => {
  it('presets and muscles are the same choice', () => { for (const k of 'FULAPTMSXGCHcbsr') { const m = musclesOf(k); expect(typeOf([...m].reverse())).toMatch(k === 'L' || k === 'G' ? /[LG]/ : new RegExp(`^${k}$`)); expect(m.every(g => g in GROUP_BY_ID)).toBe(true); } expect(typeOf(['chest', 'triceps'])).toBe('=chest,triceps'); });
  it('plates and ramp sets', () => { expect(plates(100, 'kg')).toEqual({ side: [25, 15], left: 0 }); expect(plates(15, 'kg')).toBeNull(); expect(plates(101, 'kg')!.left).toBe(0.5); expect(plates(225, 'lb')!.side).toEqual([45, 45]); expect(ramp(100, 2.5, 20)).toEqual([{ w: 50, r: 6 }, { w: 70, r: 3 }, { w: 85, r: 1 }]); expect(ramp(20, 2.5, 20)).toEqual([]); });
  it('a first time is not a record, a heavier set or more reps is', () => {
    const lift = (id: string, start: number, ex: string, w: number | null, r: number) => ({ ...ses(id, start), items: [{ ex, lo: 5, hi: 8, sets: [{ w, r, done: true }] }] }), best = (ex: string, a: [number | null, number], b: [number | null, number]) => { const x = lift('a', 1, ex, ...a), y = lift('b', 2, ex, ...b); expect(records(x, [x], kind as never)).toEqual([]); return records(y, [x, y], kind as never).length; };
    expect(best('lat-pulldown', [60, 5], [65, 5])).toBe(1); expect(best('lat-pulldown', [60, 5], [50, 5])).toBe(0); expect(best('cable-lateral-raise', [10, 12], [10, 20])).toBe(1); expect(best('cable-lateral-raise', [10, 25], [10, 28])).toBe(1);
    expect(best('pull-up', [null, 8], [10, 5])).toBe(1); expect(best('pull-up', [10, 8], [25, 8])).toBe(1); expect(best('pull-up', [10, 8], [null, 12])).toBe(0); expect(best('push-up', [null, 8], [null, 9])).toBe(1);
    const a = EXERCISES.find(e => e.kind === 'assist')!.id; expect(best(a, [30, 8], [20, 8])).toBe(1); expect(best(a, [20, 8], [30, 12])).toBe(0);
  });
  it('never puts weight on a bodyweight lift by itself', () => { const s = (w: number | null) => [{ w, r: 8, done: true }, { w, r: 8, done: true }]; expect(advise(s(null), 5, 8, 'body', 2.5)).toMatchObject({ w: null, r: 9 }); expect(advise(s(10), 5, 8, 'body', 2.5)).toMatchObject({ w: 12.5, r: 5 }); expect(advise(s(0), 5, 8, 'assist', 2.5)).toMatchObject({ w: 0, r: 9 }); expect(advise(s(80), 5, 8, 'load', 2.5, 'Lighter week.')).toMatchObject({ w: 80, up: false }); });
  it('split names that give a number of days are right', () => { for (const x of SPLITS) { const m = x.name.match(/(\d) days?$/), n = x.days.filter(d => d !== '-').length * 7 / x.days.length; if (m) expect(Math.abs(n - +m[1]), x.name).toBeLessThan(0.51); } });
  it('a lighter week halves the sets once and never changes the plan', () => {
    set({ plan: starterPlan('gym', 'fb3'), light: 1 }); const p = get().plan!; startSession(0); const a = get().active!;
    expect(a.items[0].sets).toHaveLength(Math.ceil(p.days[0].items[0].sets / 2)); expect(dayChange(a, p, x => x)).toBeNull(); editEx(0, l => ({ ...l, sets: l.sets.map(x => ({ ...x, w: 1, r: 5, done: true })) })); finish(); expect(get().light).toBe(0);
  });
  it('keeps only real home-made splits', () => { expect(safeSplit({ id: 'mine-1', name: ' ', days: ['=chest,constructor', 'U', '=chest', 'zz'], names: ['x', 'Up', 'Bench', 'n'] })).toEqual({ id: 'mine-1', name: 'My split', note: '', days: ['U', '=chest'], names: ['Up', 'Bench'] }); expect(safeSplit({ id: 'fb3', days: ['U'] })).toBeNull(); });
});
describe('what the personas broke', () => {
  const L = (ex: string, link = false) => ({ ex, lo: 5, hi: 8, sets: [{ w: 50, r: 5, done: false }], ...(link ? { link: true } : {}) });
  it('a superset never pairs up with a stranger', () => {
    const xs = [L('a', true), L('b'), L('c'), L('d')], see = (ys: typeof xs) => ys.map(y => y.ex + (y.link ? '+' : '')).join(' ');
    expect(see(without(xs, 1))).toBe('a c d'); expect(see(without(xs, 2))).toBe('a+ b d'); expect(see(shift(xs, 0, 1))).toBe('b+ a c d'); expect(see(shift(xs, 1, 1))).toBe('a c b d'); expect(see(shift(xs, 3, -1))).toBe('a+ b d c');
  });
  it('a swap inside a superset takes the place of the old lift', () => {
    set({ plan: starterPlan('gym', 'fb3') }); startSession(0); const d = get().active!.items; edit(s => ({ ...s, items: s.items.map((x, i) => (i === 1 ? { ...x, link: true } : x)) })); editEx(2, x => ({ ...x, sets: x.sets.map((r, i) => (i ? r : { ...r, w: 20, r: 8, done: true })) }));
    swapLift(2, 'seated-cable-row'); const now = get().active!.items; expect(now.map(x => x.ex).slice(0, 4)).toEqual([d[0].ex, d[1].ex, 'seated-cable-row', d[2].ex]); expect(now[1].link).toBe(true); expect(now[2].link).toBeUndefined();
    const c = dayChange(get().active!, get().plan, x => x)!; expect(c.lines).toEqual([`${d[2].ex} swapped for seated-cable-row, ${d[2].sets.length} sets`, 'Supersets as you did them']); expect(c.items.map(x => x.ex)).toEqual(d.map((x, i) => (i === 2 ? 'seated-cable-row' : x.ex)));
    swapLift(2, 'pendlay-row'); expect(dayChange(safeData({ ...get(), v: 1 }).active!, get().plan, x => x)!.lines[0]).toContain('swapped for pendlay-row'); set({ active: null });
  });
  it('a new superset or order alone is offered for next time, and a removal plus an addition is not called a swap', () => {
    set({ plan: starterPlan('gym', 'fb3'), active: null }); startSession(0); edit(s => ({ ...s, items: s.items.map((x, i) => (i ? x : { ...x, link: true })) })); expect(dayChange(get().active!, get().plan, x => x)!.lines).toEqual(['Supersets as you did them']);
    edit(s => ({ ...s, items: [...s.items.slice(1).map(x => ({ ...x, link: undefined })), L('hip-thrust')] })); const l = dayChange(get().active!, get().plan, x => x)!.lines.join('; '); expect(l).toContain('removed'); expect(l).not.toContain('swapped'); set({ active: null });
  });
  it('a changed day is still offered after the app closed, until it is answered or the day is edited', () => {
    const go = () => { set({ plan: starterPlan('gym', 'fb3'), active: null, offer: null, sessions: [] }); startSession(0); edit(s => ({ ...s, items: [...s.items, L('hip-thrust')].map(l => ({ ...l, sets: l.sets.map(r => ({ ...r, w: 50, r: 8, done: true })) })) })); const c = dayChange(get().active!, get().plan, x => x)!; expect(finish(c)).not.toBeNull(); return c; };
    const c = go(), back = safeData(JSON.parse(JSON.stringify({ ...get() }))); expect(openOffer(back)!.lines).toEqual(c.lines); expect(openOffer(back)!.items).toEqual(c.items);
    keepChange(openOffer(get())!); expect(get().offer).toBeNull(); expect(get().plan!.days[0].items.at(-1)!.ex).toBe('hip-thrust');
    go(); dropOffer(); expect(openOffer(get())).toBeNull();
    go(); editDays((d, i) => (i ? d : { ...d, items: d.items.slice(1) })); expect(openOffer(get())).toBeNull();
    go(); set({ plan: starterPlan('gym', 'ul4') }); expect(openOffer(get())).toBeNull();
    expect(safeData({ v: 1, offer: { split: 'fb3', day: -1, was: '', lines: [], items: [] } }).offer).toBeNull(); expect(toDoc(get())).not.toHaveProperty('offer'); set({ plan: null, offer: null, sessions: [] });
  });
  it('doing a later day first keeps the waiting day next, and is not repeated', () => {
    let p = starterPlan('gym', 'ul4'); const days = p.days.flatMap((d, i) => (d.type === '-' ? [] : [i])); p = { ...p, next: days[1] };
    p = advance(p, days[2]); expect(p.next).toBe(days[1]); p = advance(p, days[1]); expect(p.next).toBe(days[3]); expect(p.early).toBeUndefined(); p = advance(p, days[2]); expect(p.next).toBe(days[3]); p = advance(p, days[3]); expect(p.next).toBe(days[0]);
  });
  it('numbers never join up while typing', () => { const type = (s: string, m = 200, d = 0) => [...s].reduce((a, c) => tidyNum(a + c, m, d), ''); for (const [a, b] of [['7.5', 7], ['10-12', 10], ['8,5', 8], ['12', 12], ['999', 200]] as const) expect(cleanNum(type(a), 200)).toBe(b); expect(cleanNum(type('102.5', 1000, 2), 1000, 2)).toBe(102.5); });
  it('pounds stay loadable after a change of unit', () => { const s = [{ w: 220.46, r: 8, done: true }]; expect(advise(s, 5, 8, 'load', 5)!.w).toBe(225); expect(advise([{ w: 81.25, r: 8, done: true }], 5, 8, 'load', 2.5)!.w).toBe(83.75); expect(plates(137.5, 'lb')!.left).toBe(1.25); });
  it('every split comes back from its own text exactly, with rest days, supersets and names', () => {
    for (const g of STARTERS) for (const sp of SPLITS) { const p = starterPlan(g.id, sp.id); p.days.find(d => d.items.length > 1)!.items[0].link = true; const txt = planText(p, id => getEx(id, { custom: {}, credits: {} })?.name), d = parseProgram([txt.split('\n').filter(l => !repeats(l))], EXERCISES), train = p.days.flatMap((x, i) => (x.items.length ? [[i + 1, x.name, x.items.map(i => [i.ex, i.sets, i.lo, i.hi, !!i.link])]] : []));
      expect(d.map(x => [x.at, x.name, x.items.map(i => [i.ex, i.sets, i.lo, i.hi, !!i.link])]), `${g.id} ${sp.id}`).toEqual(train); expect(nameOf(txt)).toBe(p.name); }
  }, 60000);
  it('reads chat messages and days on one line', () => {
    const a = parseProgram([['[24/12, 17:31] Sam: Day 1 - Push', '[24/12, 17:31] Sam: bench 80kg 4x8', '24/12/2025, 17:32 - Sam: Day 2 - Lower', '24/12/2025, 17:32 - Sam: back squat 5x5', '[24/12, 17:33] Sam: weighted pull ups 4 sets of 6']], EXERCISES);
    expect(a.map(d => d.items.length)).toEqual([1, 2]); expect(a[1].items[0].ex).toBe('back-squat'); expect([a[1].items[1].sets, a[1].items[1].lo]).toEqual([4, 6]);
    const b = parseProgram([['Push: bench 4x8, incline db press 3x10, lateral raise 4x15', 'Pull: pull up 4x8, barbell curl 3x10']], EXERCISES); expect(b.map(d => [d.name, d.items.length])).toEqual([['Push', 3], ['Pull', 2]]);
  });
  it('history: month first, short years, thousands and every note', () => {
    const f = (d: string) => `Date,Exercise,Weight (lbs),Reps,Notes\n${d},Deadlift,"1,080",5,first\n${d},Deadlift,500,5,second`, h = readHistory(f('03/04/25'), EXERCISES)!, m = readHistory(f('03/04/25'), EXERCISES, 'month')!; expect(new Date(h.rows[0].at).getMonth()).toBe(3); expect(new Date(m.rows[0].at).getMonth()).toBe(2); expect(m.guessedDates).toBe(true);
    const s = toSessions(h, { Deadlift: 'conventional-deadlift' }, 'lb', () => 'load')[0]; expect(s.items[0].note).toBe('first. second'); expect(Math.round(s.items[0].sets[0].w!)).toBe(490);
  });
  it('a workout on one phone never undoes a split switch or a setting on the other', () => {
    set({ ...get(), plan: starterPlan('gym', 'ul4'), sessions: [], runs: [], gone: {}, mod: { '#plan': 5, '#turn': 5 }, active: null, restSec: 0 }); const base = get();
    const real = Date.now, now = real(); Date.now = () => now + 2000; set({ plan: starterPlan('gym', 'fb3') }); set({ lib: { ...get().lib, credits: { 'pull-up': { lats: 1 } } } }); const A = toDoc(get()); Date.now = real;
    adopt(base); startSession(0); editEx(0, l => ({ ...l, sets: l.sets.map(r => ({ ...r, w: 9, r: 5, done: true })) })); Date.now = () => now + 5000; finish(); set({ restSec: 90 }); Date.now = real; const B = toDoc(get());
    for (const m of [merge(A, B), merge(B, A)]) { expect(m.plan!.splitId).toBe('fb3'); expect(m.restSec).toBe(90); expect(m.lib.credits['pull-up']).toEqual({ lats: 1 }); expect(m.sessions).toHaveLength(1); } expect(merge(A, B)).toEqual(merge(B, A));
  });
  it('restoring an old backup brings back what is in it and deletes nothing online', () => {
    const w = (id: string, start: number) => ({ id, name: 'x', start, end: start + 1, items: [] }); set({ sessions: [w('a', 1), w('b', 2)] as never }); const cloud = toDoc(get()), file = get(); set({ sessions: [w('b', 2), w('c', 3)] as never }); const cloud2 = merge(cloud, toDoc(get())); expect(cloud2.sessions.map(s => s.id)).toEqual(['b', 'c']);
    restore(file); expect(merge(cloud2, toDoc(get())).sessions.map(s => s.id)).toEqual(['a', 'b', 'c']);
  });
});
describe('second round', () => {
  it('added warm-ups do not hide a removed set', () => { set({ plan: starterPlan('gym', 'fb3'), active: null }); startSession(0); const k = get().active!.items.findIndex(x => x.sets.length > 1), n = get().active!.items[k].sets.length; editEx(k, l => ({ ...l, sets: [{ w: 20, r: 6, done: true, warm: true, add: true }, ...l.sets.slice(0, -1)] })); expect(dayChange(get().active!, get().plan, x => x)!.lines[0]).toContain(`: ${n} to ${n - 1}`); set({ active: null }); });
  it('one weighted day does not hide months of reps', () => { const s = [6, 8, 10].map((r, i) => ({ id: `${i}`, name: '', start: i + 1, items: [{ ex: 'pull-up', lo: 5, hi: 8, sets: [{ w: null, r, done: true }] }] })), w = { id: 'w', name: '', start: 9, items: [{ ex: 'pull-up', lo: 5, hi: 8, sets: [{ w: 2.5, r: 5, done: true }] }] }; expect(trend([...s, w], 'pull-up', 'body')).toEqual({ what: 'reps', data: [{ at: 1, v: 6 }, { at: 2, v: 8 }, { at: 3, v: 10 }] }); expect(trend([s[0], w, { ...w, start: 10 }], 'pull-up', 'body').what).toBe('load'); });
  it('a wrong clock never beats a later change, either way', () => {
    const real = Date.now, at = (n: number) => { Date.now = () => n; }, t = real(); try {
      at(t); set({ sessions: [ses('a', t - 5000)] as never }); const A = toDoc(get()); at(t - 600000); set({ sessions: [] }); expect(merge(A, toDoc(get())).sessions).toEqual([]);
      at(t + 3 * 86400000); set({ plan: starterPlan('gym', 'ul4') }); const fast = toDoc(get()); at(t + 1000); set({ plan: starterPlan('gym', 'fb3') }); expect(merge(fast, toDoc(get())).plan!.splitId).toBe('fb3');
    } finally { Date.now = real; }
  });
  it('restoring undoes a later bad edit online too', () => { set({ sessions: [ses('a', 1000)] as never }); const file = get(); set({ sessions: [ses('a', 1000, 999)] as never }); const cloud = toDoc(get()); restore(file); for (const m of [merge(cloud, toDoc(get())), merge(toDoc(get()), cloud)]) expect(m.sessions[0].items[0].sets[0].w).toBe(60); });
  const own = (days: string[], names: string[] = []) => ({ id: 'mine-x', name: 'Mine', note: '', days, names }), use = (s: ReturnType<typeof own>) => replacePlan(planFor(s, get().plan!.targets).plan);
  it('an edited split is built from its new days and names, an untouched one comes back', () => {
    set({ plan: starterPlan('gym', 'fb3') }); const a = own(['U', 'L', '-', 'U', 'L', '-', '-']); use(a); editDays((d, i) => (i ? d : { ...d, name: 'MONDAY' })); replacePlan(planFor(SPLIT_BY_ID.fb3, get().plan!.targets).plan);
    expect(planFor(a, get().plan!.targets).plan.days[0].name).toBe('MONDAY');
    for (const b of [own(a.days.slice(0, -1)), own(['U', 'L']), own(a.days, ['HEAVY'])]) { const p = planFor(b, get().plan!.targets); expect(p.mine).toBe(false); expect(p.plan.days.length % b.days.length).toBe(0); expect(p.plan.days.slice(0, b.days.length).map(d => d.type)).toEqual(b.days); }
    expect(planFor(own(a.days, ['HEAVY']), get().plan!.targets).plan.days[0].name).toContain('HEAVY'); const kept = safeData({ ...get(), v: 1 }); expect(kept.plan!.made).toBe(get().plan!.made);
  });
  it('the current split is the plan as it is now', () => {
    set({ plan: starterPlan('gym', 'fb3') }); replacePlan(planFor(SPLIT_BY_ID.ul4, get().plan!.targets).plan); replacePlan(planFor(SPLIT_BY_ID.fb3, get().plan!.targets).plan); editDays((d, i) => (i ? d : { ...d, name: 'MY MONDAY' }));
    const p = planFor(SPLIT_BY_ID.fb3, get().plan!.targets), undo = get().undo; expect(p.now).toBe(true); expect(p.plan.days[0].name).toBe('MY MONDAY'); replacePlan(p.plan); expect(get().undo).toBe(undo);
  });
  const done = () => { edit(s => ({ ...s, items: s.items.map(l => ({ ...l, sets: l.sets.map(r => ({ ...r, w: 20, r: 6, done: true })) })) })); finish(); };
  it('a day renamed during its workout still moves the rotation on', () => { set({ plan: starterPlan('gym', 'fb3'), active: null }); startSession(0); editDays((d, i) => (i ? d : { ...d, name: 'Monday' })); done(); expect(get().plan!.next).not.toBe(0); expect(get().sessions.at(-1)!.name).toBe('Monday'); });
  it('the last day done first is passed over once, a repeat is not', () => {
    for (const id of ['fb3', 'ul4']) { set({ plan: starterPlan('gym', id), active: null, sessions: [] }); const D = get().plan!.days.flatMap((d, i) => (d.type === '-' ? [] : [i])), last = D.at(-1)!; startSession(last); done(); const seen: number[] = []; for (let k = 0; k < D.length; k++) { seen.push(get().plan!.next); startSession(get().plan!.next); done(); } expect(seen, id).toEqual([...D.slice(0, -1), D[0]]); }
    set({ plan: starterPlan('gym', 'fb3'), active: null, sessions: [] }); for (let k = 0; k < 3; k++) { startSession(get().plan!.next); done(); } startSession(get().sessions.at(-1)!.day!); done(); expect(get().plan!.next).toBe(0); expect(get().plan!.early).toBeUndefined();
  });
  it('a version brought back does not remember days done early', () => { set({ plan: starterPlan('gym', 'ppl6') ?? null, active: null, sessions: [] }); const id = get().plan!.splitId, D = get().plan!.days.flatMap((d, i) => (d.type === '-' ? [] : [i])); startSession(D[2]); done(); expect(get().plan!.early).toEqual([D[2]]); replacePlan(planFor(SPLIT_BY_ID.fb3, get().plan!.targets).plan); expect(planFor(SPLIT_BY_ID[id], get().plan!.targets).plan.early).toBeUndefined(); });
  it('a deleted lift is gone from every kept version, and a swap everywhere is not offered back', () => {
    set({ plan: starterPlan('gym', 'fb3'), active: null, lib: { credits: {}, custom: { 'c-row': { ...EXERCISES.find(e => e.id === 'seated-cable-row')!, id: 'c-row', name: 'Door row', custom: true } } } }); editDays((d, i) => (i ? d : { ...d, items: [...d.items, { ex: 'c-row', sets: 2, lo: 6, hi: 10 }] })); replacePlan(planFor(SPLIT_BY_ID.ul4, get().plan!.targets).plan); deleteCustom('c-row');
    expect(JSON.stringify([get().plan, get().undo, get().past])).not.toContain('c-row');
    startSession(0); const ex = get().active!.items[0].ex; swapEverywhere(ex, 'hip-thrust'); expect(dayChange(get().active!, get().plan, x => x)).toBeNull(); set({ active: null });
  });
  it('reads a time-first chat copy, dashes, and two days with one name', () => {
    const f = (...l: string[]) => parseProgram([l], EXERCISES).map(d => [d.name, d.items.map(i => [i.ex, i.sets])]);
    const want = [['Push', [['barbell-bench-press', 4], ['dip', 3]]], ['Pull', [['pull-up', 4], ['barbell-curl', 3]]]];
    for (const g of [(a: string, b: string) => `[17:31, 24/12/2026] Sam: ${a}: ${b}`, (a: string, b: string) => `${a} - ${b}`]) expect(f(g('Push', 'bench press 4x8, dips 3x10'), g('Pull', 'pull up 4x8, barbell curl 3x10')).map(d => [d[0], (d[1] as unknown[][]).map(x => x[1])])).toEqual(want.map(d => [d[0], (d[1] as unknown[][]).map(x => x[1])]));
    for (const n of ['Day 1: ', '']) expect(f(`${n}Upper`, 'bench press 3x10', n ? 'Day 3: Upper' : 'Upper', 'bench press 4x6', 'row 3x8').map(d => (d[1] as unknown[]).length)).toEqual([1, 2]);
    expect(f('Push', 'bench press 1x5', 'bench press 3x10')[0][1]).toHaveLength(2); expect(parseProgram([['Push', 'bench press 3x10'], ['Push', 'bench press 3x10', 'dips 3x8']], EXERCISES)).toHaveLength(1);
  });
});
describe('sync', () => {
  const doc = (p: Partial<Doc>): Doc => ({ ...toDoc(safeData({})), ...p });
  const same = (a: Doc, b: Doc) => { const x = merge(a, b), y = merge(b, a); expect(x).toEqual(y); expect(merge(x, b)).toEqual(x); expect(merge(x, a)).toEqual(x); return x; };
  it('keeps workouts from both phones', () => { expect(same(doc({ sessions: [ses('a', 1)] }), doc({ sessions: [ses('b', 2)] })).sessions.map(s => s.id)).toEqual(['a', 'b']); });
  it('newest edit wins, and a delete beats an older edit but not a later one', () => {
    expect(same(doc({ sessions: [ses('a', 1, 50)], mod: { a: 9 } }), doc({ sessions: [ses('a', 1, 70)], mod: { a: 5 } })).sessions[0].items[0].sets[0].w).toBe(50);
    expect(same(doc({ gone: { a: 9 } }), doc({ sessions: [ses('a', 1)], mod: { a: 5 } })).sessions).toHaveLength(0);
    const x = same(doc({ gone: { a: 4 } }), doc({ sessions: [ses('a', 1)], mod: { a: 5 } })); expect(x.sessions).toHaveLength(1); expect(x.gone).toEqual({});
  });
  it('random edits on three phones end up the same everywhere', () => {
    let seed = 3; const r = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    for (let k = 0; k < 200; k++) {
      const mk = () => { const d = doc({ stamp: r(5), sessions: [], mod: {}, gone: {} }); for (let i = 0; i < 6; i++) { const id = `s${i}`, w = r(3); if (w === 0) { d.sessions.push(ses(id, 1 + r(2), 50 + r(5))); if (r(2)) d.mod[id] = 3 + r(6); } else if (w === 1) d.gone[id] = 2 + r(8); } return d; };
      const [a, b, c] = [mk(), mk(), mk()]; same(a, b);
      const x = merge(merge(a, b), c), y = merge(a, merge(c, b)); expect(x.sessions.map(s => s.id)).toEqual(y.sessions.map(s => s.id));
    }
  });
  it('tracks edits and deletes made through the app, and starting over deletes nothing online', () => {
    set({ sessions: [ses('a', 1), ses('b', 2)] }); expect(get().mod).toEqual({}); set(d => ({ sessions: d.sessions.filter(s => s.id !== 'a').map(s => ({ ...s, name: 'New' })) }));
    expect(Object.keys(get().gone)).toEqual(['a']); expect(Object.keys(get().mod)).toEqual(['b']); wipe(); expect(get().gone).toEqual({});
  });
  it('signing in on a new phone keeps the online split and leaves the starter one tap away', () => {
    set({ plan: starterPlan('gym', 'fb3') }); const cloud = doc({ plan: starterPlan('gym', 'ul4'), stamp: 5 }), m = merge(toDoc(get()), cloud, true); expect(m.plan!.splitId).toBe('ul4'); const n = apply(get(), m); expect(n.undo!.splitId).toBe('fb3');
  });
  it('a hostile server reply cannot break anything', () => { for (const x of [null, 5, 'x', [], { sessions: 'x', mod: { __proto__: 1, constructor: 5 }, gone: [1] }, { pro: true, plan: { days: [{ type: '=nope' }] } }]) { const d = readDoc(x); expect(d.mod).toEqual({}); expect(() => merge(d, doc({}))).not.toThrow(); } });
});
