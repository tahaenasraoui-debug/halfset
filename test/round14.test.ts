import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EXERCISES } from '../src/data/exercises';
import { changeAims, mealOf, NO_AIMS, of, onTarget, pack, unpackN, type Eat } from '../src/lib/food';
import { brain, stomach } from '../src/lib/growth';
import { readDate, readHistory } from '../src/lib/history';
import { typed, type SetRow } from '../src/lib/log';
import { edit, finish, inPlaceOf, replacePlan, startSession } from '../src/lib/session';
import { nap, perDay } from '../src/lib/sleep';
import { get, safeData, set, wipe } from '../src/lib/store';
import { planFor } from '../src/lib/session';
import { SPLITS } from '../src/data/splits';

vi.mock('expo-sqlite/localStorage/install', () => ({}));
const D = 86400000, NOW = new Date(2026, 11, 20, 20).getTime();
const eats = (kcal: number, protein = 200): Eat[] => Array.from({ length: 60 }, (_, i) => ({ id: `${i}`, at: NOW - (i + 1) * D, name: 'x', g: 0, amt: '', n: pack([kcal, protein, 100, 50]) }));
const nights = (h: number, n = 60) => Array.from({ length: n }, (_, i) => { const up = new Date(2026, 11, 19 - i, 7).getTime(); return { id: `${i}`, at: up - h * 3600000, up }; });
beforeEach(() => wipe());

describe('what four testers found', () => {
  it('a starvation day never counts, whatever the target', () => { expect(onTarget(eats(300).slice(0, 1), { kcal: null, protein: 20 })).toBe(false); expect(onTarget(eats(1100).slice(0, 1), { kcal: 1200, protein: null })).toBe(false); expect(onTarget(eats(1250).slice(0, 1), { kcal: 1200, protein: null })).toBe(true); });
  it('a new calorie target does not rewrite past days', () => { const a = { ...NO_AIMS, kcal: 2400, was: [{ to: NOW - 90 * D, kcal: null, protein: null, sleep: 8 }] }; expect(stomach(eats(1210), a, NOW).good).toBe(0); expect(stomach(eats(1210), changeAims(a, { kcal: 1200 }, NOW), NOW).good).toBe(0); expect(stomach(eats(2400), changeAims(a, { kcal: 3500 }, NOW), NOW).good).toBe(60); });
  it('good nights stay when the sleep target goes up', () => { const a = changeAims(NO_AIMS, { sleep: 9 }, NOW); expect(brain(nights(7.6), NO_AIMS, NOW).good).toBe(60); expect(brain(nights(7.6), a, NOW).good).toBe(60); });
  it('several changes in one day keep the target the day began with', () => { let a = { ...NO_AIMS, kcal: 2000 }; for (const kcal of [2100, 2200, 2300]) a = changeAims(a, { kcal }, NOW) as typeof a; expect(a.was).toHaveLength(1); expect(a.was![0].kcal).toBe(2000); });
  it('old targets survive a backup, and junk in them does not', () => { const a = changeAims({ ...NO_AIMS, kcal: 2400 }, { kcal: 2600 }, NOW); expect(safeData({ v: 1, aims: a }).aims).toEqual(a); expect(safeData({ v: 1, aims: { ...a, was: [null, 3, { to: 'x' }, { to: NOW, kcal: 5 }] } }).aims.was).toEqual([{ to: NOW, kcal: null, protein: null, sleep: 8 }]); });
  it('typed calories stay as typed', () => { expect(of(unpackN(pack([1234, 104.6])), 'kcal')).toBe(1234); });
  it('a nap alone is not a night, but adds to one', () => { const up = new Date(2026, 11, 20, 14, 20).getTime(), n = { id: 'n', at: up - 20 * 60000, up }; expect(nap(n)).toBe(true); expect(perDay([...nights(8), n], NOW, 1)).toEqual([null]); const m = new Date(2026, 11, 20, 7).getTime(); expect(perDay([{ id: 'm', at: m - 8 * 3600000, up: m }, n], NOW, 1)[0]).toBeCloseTo(8.33, 1); });
  it('a meal does not pass off a gap as a measurement', () => { const known = unpackN(pack([100, 1, 20, 1])).map((x, i) => (i > 3 ? 10 : x)), e = (id: string, n: string): Eat => ({ id, at: NOW, name: id, g: 100, amt: '', n }); const m = unpackN(mealOf('Lunch', [e('a', pack(known)), e('b', pack([700]))], 'm', NOW).n); expect(m[0]).toBe(400); expect(m.slice(4).every(x => x === null)).toBe(true); });
  it('refuses dates that do not exist or have not come', () => { expect(readDate('2024-02-31', false)).toBeNull(); expect(readDate('2024-02-29', false)).not.toBeNull(); const h = readHistory('Date,Exercise,Weight (kg),Reps\n2062-05-05,Hack squat,300,8\n2024-02-31,Hack squat,60,8\nnot a date,Hack squat,60,8\n2026-12-01,Hack squat,60,8', EXERCISES)!; expect(h.rows).toHaveLength(1); expect(h.undated).toBe(3); expect(h.skipped).toBe(0); });
  it('correcting a ticked weight corrects the sets that copied it', () => {
    const s = (w: number | null, done: boolean, from?: number | null): SetRow => ({ w, r: 5, done, ...(from === undefined ? {} : { from }) }), w = (l: SetRow[]) => l.map(x => x.w);
    expect(w(typed([s(6, true, null), s(6, false), s(6, false)], 0, { w: 60 }))).toEqual([60, 60, 60]);
    expect(w(typed([s(6, true, null), s(50, false, 6), s(6, false)], 0, { w: 60 }))).toEqual([60, 50, 60]);
    expect(w(typed([s(6, false, null), s(6, false)], 0, { w: 60 }))).toEqual([60, 6]);
    expect(w(typed([s(6, true, null), s(6, true)], 0, { w: 60 }))).toEqual([60, 6]);
    expect(w(typed([s(6, true, null), s(6, false)], 0, { r: 8 }))).toEqual([6, 6]);
  });
  it('warm-ups alone do not finish a planned day', () => {
    replacePlan(planFor(SPLITS[0], Object.fromEntries(EXERCISES.filter(e => e.kind === 'load').slice(0, 30).map(e => [e.id, 4]))).plan); const p = get().plan!, i = p.days.findIndex(d => d.items.length); if (i < 0) throw new Error('no lifts in the plan'); set({ plan: { ...p, next: i } });
    startSession(i); edit(s => ({ ...s, items: s.items.map((l, k) => (k ? l : { ...l, sets: [{ w: 20, r: 5, done: true, warm: true }] })) })); expect(finish()).not.toBeNull(); expect(get().plan!.next).toBe(i);
    startSession(i); edit(s => ({ ...s, items: s.items.map((l, k) => (k ? l : { ...l, sets: [{ w: 20, r: 5, done: true }] })) })); finish(); expect(get().plan!.next).not.toBe(i);
  });
  it('a swap keeps a rep range set by hand', () => { const load = EXERCISES.filter(e => e.kind === 'load'), hold = EXERCISES.find(e => e.kind === 'hold')!; expect(inPlaceOf({ ex: load[0].id, lo: 13, hi: 17 }, load[1].id)).toMatchObject({ ex: load[1].id, lo: 13, hi: 17 }); expect(inPlaceOf({ ex: load[0].id, lo: 13, hi: 17 }, hold.id).lo).not.toBe(13); });
});
