import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('expo-sqlite/localStorage/install', () => ({}));
import { EXERCISES } from '../src/data/exercises';
import { readDate } from '../src/lib/history';
import { parseProgram } from '../src/lib/importer';
import { adviceFor, build } from '../src/lib/session';
import { adopt, get, keepRoute, routeOf, set } from '../src/lib/store';

const DAY = 86400000, NOW = Date.now(), read = (t: string) => parseProgram([t.split('\n')], EXERCISES).map(d => [d.name, d.items.map(i => `${i.ex} ${i.sets}x${i.lo}-${i.hi}`)]);
const day = (ago: number, lo: number, hi: number, w: number, ...r: number[]) => ({ id: `d${ago}`, name: '', start: NOW - ago * DAY, items: [{ ex: 'barbell-bench-press', lo, hi, sets: r.map(x => ({ w, r: x, done: true })) }] });
const ask = (lo: number, hi: number) => adviceFor('barbell-bench-press', lo, hi, 'load')!;
describe('heavy and light days', () => {
  beforeEach(() => { set({ sessions: [], unit: 'kg', light: 0 }); });
  it('each keeps its own weight', () => {
    set({ sessions: [day(4, 5, 8, 100, 8, 8), day(2, 10, 15, 75, 12, 11)] }); expect(ask(5, 8).w).toBe(102.5); expect(ask(10, 15)).toMatchObject({ w: 75, r: 12 });
    expect(build({ ex: 'barbell-bench-press', sets: 2, lo: 5, hi: 8 }).sets.map(s => [s.w, s.r])).toEqual([[102.5, 5], [102.5, 5]]);
  });
  it('a range never used before gets a careful weight, not the heavy one', () => {
    set({ sessions: [day(2, 5, 8, 100, 8, 8)] }); const a = ask(10, 15); expect(a.w).toBeGreaterThan(80); expect(a.w).toBeLessThan(95); expect(a.why).toMatch(/100 kg for 8/); expect(build({ ex: 'barbell-bench-press', sets: 3, lo: 10, hi: 15 }).sets.every(s => s.w === a.w && s.r === 10)).toBe(true);
    set({ sessions: [day(2, 10, 15, 70, 12)] }); const b = ask(4, 6); expect(b.w).toBeGreaterThan(75); expect(b.w).toBeLessThan(90);
  });
  it('a nearby range or an old one still follows the newest workout', () => { set({ sessions: [day(90, 6, 10, 60, 10), day(3, 5, 8, 90, 7, 7)] }); expect(ask(6, 10).w).toBe(90); });
  it('imported workouts count by their reps', () => { set({ sessions: [day(3, 7, 8, 80, 8, 7)] }); expect(ask(6, 10)).toMatchObject({ w: 80, r: 8 }); });
  it('goes lighter after two misses in a row, not after one', () => {
    set({ sessions: [day(6, 5, 8, 100, 6, 5), day(3, 5, 8, 102.5, 4, 3)] }); expect(ask(5, 8).w).toBe(102.5);
    set({ sessions: [day(6, 5, 8, 102.5, 4, 4), day(3, 5, 8, 102.5, 4, 3)] }); const a = ask(5, 8); expect(a.w).toBe(95); expect(a.why).toMatch(/twice/);
  });
  it('half a year of training climbs steadily and never gets stuck', () => {
    vi.useFakeTimers(); let max = 100, stuck = 0, worst = 0; const all: ReturnType<typeof day>[] = [];
    for (let i = 0; i < 52; i++) {
      max *= 1.003; vi.setSystemTime(NOW + i * 3.5 * DAY); set({ sessions: [...all] }); const rows = build({ ex: 'barbell-bench-press', sets: 3, lo: 5, hi: 8 }).sets, w = rows[0].w ?? 70;
      const reps = rows.map((_, k) => Math.max(1, Math.min(8, Math.round(30 * (max / w - 1)) - (k > 1 ? 1 : 0)))); stuck = reps[0] < 5 ? stuck + 1 : 0; worst = Math.max(worst, stuck); all.push(day(-i * 3.5, 5, 8, w, ...reps));
    }
    vi.useRealTimers(); expect(worst).toBeLessThan(3); expect(all.at(-1)!.items[0].sets[0].w! / max).toBeGreaterThan(0.74);
  });
});
it('a run deleted on another phone takes its map along, others stay', () => {
  const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
  const run = (id: string) => ({ id, at: 5, km: 1, sec: 300, type: 'Easy', gps: true as const }); keepRoute('a', 'x'); keepRoute('b', 'y'); set({ runs: [run('a'), run('b')] }); adopt({ ...get(), runs: [run('b')] }); expect([routeOf('a'), routeOf('b')]).toEqual(['', 'y']); vi.unstubAllGlobals();
});
describe('workouts and programs as people really paste them', () => {
  it('shared from Hevy and Strong', () => {
    expect(read('Push Day\nFriday, Dec 26, 2026 at 5:14pm\n\nBench Press (Barbell)\nSet 1: 80 kg x 8\nSet 2: 80 kg x 7\nSet 3: 80 kg x 6 [Failure]\n\nCable Fly Crossovers\nSet 1: 15 kg x 12\nSet 2: 15 kg x 11\n\n@hevyapp')).toEqual([['Push Day', ['barbell-bench-press 3x6-8', 'cable-fly 2x11-12']]]);
    expect(read('Chest Blast\nFriday, December 26, 2026 at 5:14 PM\n\nSquat (Barbell)\nW: 60 kg × 5\nSet 1: 100 kg × 5\nSet 2: 100 kg × 5\nPlank\nSet 1: 1:00')).toEqual([['Chest Blast', ['back-squat 2x5-5', 'plank 1x60-60']]]);
  });
  it('tables and headings from chat answers and spreadsheets', () => {
    expect(read('**Day 1 - Upper**\n| Exercise | Sets | Reps |\n|---|---|---|\n| Bench Press | 3 | 5-8 |\n| Lat Pulldown | 2 | 8-12 |\n**Day 2 - Lower**\n| Hack Squat | 3 | AMRAP |')).toEqual([['Day 1 - Upper', ['barbell-bench-press 3x5-8', 'lat-pulldown 2x8-12']], ['Day 2 - Lower', ['hack-squat 3x5-8']]]);
    expect(read('Exercise\tReps\tSets\nBench Press\t5-8\t3\nBarbell Row\t8-10\t4')).toEqual([['Day 1', ['barbell-bench-press 3x5-8', 'barbell-row 4x8-10']]]);
    expect(read('### Upper A\n- Bench Press: 3 sets x 6-8 reps\n### Lower A\n- RDL: 2x5-8')).toEqual([['Upper A', ['barbell-bench-press 3x6-8']], ['Lower A', ['romanian-deadlift 2x5-8']]]);
  });
  it('to failure, times, rep lists and warm-ups', () => expect(read('Push\nDips 3 x max\nPlank 3 x 1:00\nIncline DB Press 3 x 8/10/12\nCable fly 15, 12, 10\nBench press - 2 warm up sets, 3 working sets, 5-8 reps')).toEqual([['Push', ['chest-dip 3x5-10', 'plank 3x60-60', 'incline-dumbbell-press 3x8-12', 'cable-fly 3x10-15', 'barbell-bench-press 3x5-8']]]));
  it('accents survive', () => { const [d] = parseProgram([['Jour 1: Haut', 'Développé couché 3x8']], EXERCISES); expect(d.name).toBe('Jour 1: Haut'); expect(d.items[0].raw).toBe('Développé couché'); });
  it('months in other languages', () => { for (const [s, m] of [['20 déc. 2026, 18:21', 11], ['3 févr. 2026', 1], ['3 août 2026', 7], ['5 juin 2026', 5], ['5 juil. 2026', 6], ['20. Dez. 2026', 11], ['20 de dic de 2026', 11], ['1 ene 2026', 0], ['3 mai 2026', 4], ['Dec 5, 2026', 11]] as const) expect(new Date(readDate(s, false)!).getMonth(), s).toBe(m); expect(readDate('20 foo 2026', false)).toBeNull(); });
});
