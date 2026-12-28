import { describe, expect, it, vi } from 'vitest';
vi.mock('expo-sqlite/localStorage/install', () => ({}));
import { EXERCISES } from '../src/data/exercises';
import { parseProgram } from '../src/lib/importer';
import { advise, makeRows } from '../src/lib/log';
import { fromLog } from '../src/lib/plan';
import { starterPlan as sp, starterSets, weeklySets as ws, withReps } from '../src/lib/plan';
import { STARTERS } from '../src/data/splits';
import { repsFor } from '../src/lib/volume';
import { sideOf } from '../src/ui/side';
import { COVER } from '../src/data/muscleCover';

const DAY = 86400000, row = (w: number, r: number) => ({ w, r, done: true });
const read = (...t: string[]) => parseProgram([t], EXERCISES)[0].items;
describe('found while grilling, December 2026', () => {
  it('reads "3 x Name" when the name starts with a letter that looks like a digit', () => {
    const x = read('Push Day', '3 x Lateral Raise (Dumbbell)', '2 x Incline Bench Press (Dumbbell)', '4 × Leg Press', '2 x Lat Pulldown (Cable)', '3 sets Overhead Press (Barbell)');
    expect(x.map(i => [i.ex, i.sets])).toEqual([['dumbbell-lateral-raise', 3], ['incline-dumbbell-press', 2], ['leg-press', 4], ['lat-pulldown', 2], ['overhead-press', 3]]);
    for (const i of x) { expect(i.lo).toBeGreaterThan(1); expect(i.hi).toBeGreaterThanOrEqual(i.lo); }
  });
  it('no lift in the library is misread after "3 x"', () => {
    for (const e of EXERCISES) for (const i of parseProgram([[`3 x ${e.name}`]], EXERCISES).flatMap(d => d.items)) { expect(i.sets, e.name).toBe(3); expect(Number.isInteger(i.lo) && Number.isInteger(i.hi), e.name).toBe(true); }
  }, 60000);
  it('still reads digits that were misread as letters', () => { const [a, b] = read('Bench Press 3 x lO', 'Barbell Row 3x1O-l2'); expect([a.sets, a.lo, b.lo, b.hi]).toEqual([3, 10, 10, 12]); });
  it('counts weeks right when history becomes a split', () => {
    const log = (days: number[]) => days.map((d, i) => ({ id: `${i}`, name: '', start: 1e12 + d * DAY, items: [{ ex: 'barbell-bench-press', lo: 5, hi: 8, sets: Array(4).fill(row(80, 8)) }] }));
    expect(fromLog(log([0, 7, 14]))).toEqual({ 'barbell-bench-press': 4 }); expect(fromLog(log([0, 7, 14, 21, 28, 35, 42, 49]))).toEqual({ 'barbell-bench-press': 4 });
  });
  it('a top set at the top of its range goes up and the back-off sets stay', () => {
    const last = [row(100, 8), row(90, 8), row(90, 7)], a = advise(last, 5, 8, 'load', 2.5)!;
    expect(a.up).toBe(true); expect(makeRows({ ex: 'x', sets: 4, lo: 5, hi: 8 }, last, a).map(s => [s.w, s.r])).toEqual([[102.5, 5], [90, 8], [90, 7], [90, 7]]);
    expect(advise([row(100, 7), row(90, 8)], 5, 8, 'load', 2.5)!.up).toBe(false); expect(advise([row(100, 8), row(90, 4)], 5, 8, 'load', 2.5)!.up).toBe(false);
  });
});

describe('round 5', () => {
  const sum = (x: Record<string, number>) => Object.values(x).reduce((a, b) => a + b, 0);
  it('low, medium and high give clearly different weeks for every kit', () => { for (const s of STARTERS) { const [l, m, h] = (['low', 'mid', 'high'] as const).map(d => sum(starterSets(s.id, d))); expect(l).toBeLessThan(m * 0.8); expect(h).toBeGreaterThan(m * 1.2); expect(Math.abs(sum(ws(sp(s.id, 'ul4', 'low'))) - l)).toBeLessThan(1); } });
  it('one rep range for every weighted lift, holds and bodyweight untouched', () => { const p = sp('cali', 'fb3'), q = withReps(p.days, 4, 6); expect(q.flatMap(d => d.items).filter(x => ['l-sit', 'pull-up'].includes(x.ex))).toEqual(p.days.flatMap(d => d.items).filter(x => ['l-sit', 'pull-up'].includes(x.ex))); expect(withReps(sp('gym', 'fb3').days, 4, 6).every(d => d.items.filter(x => x.ex === 'hack-squat').every(x => x.lo === 4 && x.hi === 6))).toBe(true); });
  it('isometrics are timed in seconds that make sense', () => { for (const id of ['towel-isometric-curl', 'isometric-lateral-raise', 'isometric-push-up', 'isometric-split-squat', 'copenhagen-plank']) { const e = EXERCISES.find(x => x.id === id)!; expect(e.kind).toBe('hold'); expect(repsFor(e)).toEqual([10, 30]); } });
  it('every lift has a picture that shows its main muscle', () => { const blind = EXERCISES.filter(e => { const top = Math.max(...Object.values(e.credits)); return top > 0 && !Object.entries(e.credits).some(([m, v]) => v === top && COVER[sideOf(e.credits)][m as never]); }); expect(blind.map(e => e.name)).toEqual([]); });
  // The small pictures once let a muscle shine through the whole body: lats lit up the belly, and a curl was shown from behind.
  it.each(['upback', 'lowtrap', 'lats', 'erectors', 'rdelt', 'glute_max', 'hams', 'gastroc'] as const)('%s lights up on the back, not on the front', m => { expect(COVER.back[m]).toBeGreaterThan(0.01); expect((COVER.front[m] ?? 0) / COVER.back[m]!).toBeLessThan(0.15); });
  it.each(['chest_up', 'chest_mid', 'fdelt', 'biceps', 'abs', 'rf', 'quads', 'hipflex', 'tib'] as const)('%s lights up on the front, not on the back', m => { expect(COVER.front[m]).toBeGreaterThan(0.005); expect((COVER.back[m] ?? 0) / COVER.front[m]!).toBeLessThan(0.25); });
  it.each([['barbell-bench-press', 'fu'], ['barbell-curl', 'fu'], ['dumbbell-lateral-raise', 'fu'], ['cable-serratus-punch', 'fu'], ['lat-pulldown', 'bu'], ['chin-up', 'bu'], ['barbell-shrug', 'bu'], ['cable-pushdown', 'bu'], ['back-squat', 'fl'], ['leg-press', 'fl'], ['leg-extension', 'fl'], ['romanian-deadlift', 'bl'], ['lying-leg-curl', 'bl'], ['standing-calf-raise', 'bl']])('%s is shown from the side it trains', (id, side) => expect(sideOf(EXERCISES.find(e => e.id === id)!.credits)).toBe(side));
});
