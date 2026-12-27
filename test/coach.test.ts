import { describe, expect, it } from 'vitest';
import { coach, moved, withTip } from '../src/lib/coach';
import { DAY_MS, type Session } from '../src/lib/log';
import { isRest, starterPlan, weeklySets } from '../src/lib/plan';
import { EMPTY_LIB, getCredits, groupCredit, volumeOf } from '../src/lib/volume';
import type { GroupId } from '../src/data/muscles';
const NOW = Date.UTC(2026, 6, 1, 18), plan = starterPlan('gym', 'fb3', 'mid'), direct = (ex: string, g: GroupId) => groupCredit(getCredits(ex), g) === 1;
/** Follows the plan for some weeks. `at` gives how strong a lift is in a week, 1 = as at the start. */
const log = (weeks: number, at: (ex: string, week: number) => number, o: Partial<Session> = {}): Session[] => { const out: Session[] = []; for (let w = 0; w < weeks; w++) plan.days.forEach((d, i) => { if (isRest(d)) return; const start = NOW - (weeks - w) * 7 * DAY_MS + i * DAY_MS; out.push({ id: `${w}-${i}`, name: d.name, start, end: start + 36e5, day: i, split: plan.splitId, items: d.items.map(x => ({ ex: x.ex, lo: x.lo, hi: x.hi, sets: Array.from({ length: x.sets }, () => ({ w: Math.round(100 * at(x.ex, w) * 4) / 4, r: 8, done: true })) })), ...o }); }); return out; };
const up = (_: string, w: number) => 1 + w * 0.01;
describe('suggestions', () => {
  it('says nothing while things go well, to beginners, without a split or after a break', () => {
    expect(coach(log(6, up), plan, EMPTY_LIB, NOW)).toBeNull(); expect(coach(log(2, () => 1), plan, EMPTY_LIB, NOW)).toBeNull(); expect(coach([], plan, EMPTY_LIB, NOW)).toBeNull(); expect(coach(log(6, up), null, EMPTY_LIB, NOW)).toBeNull();
    expect(coach(log(6, (_, w) => 1 - w * 0.02), plan, EMPTY_LIB, NOW + 20 * DAY_MS)).toBeNull();
  });
  it('offers a lighter week when most lifts drop, but not right after one', () => {
    const drop = (_: string, w: number) => (w < 3 ? 1 : 1 - (w - 2) * 0.03), t = coach(log(6, drop), plan, EMPTY_LIB, NOW); expect(t?.kind).toBe('light'); expect(t!.why).toMatch(/^\d+ of the \d+ lifts/); expect(coach(log(6, drop), plan, EMPTY_LIB, NOW, {}, 3)).toBeNull();
    expect(coach(log(6, drop).map((s, i, a) => (i > a.length - 4 ? { ...s, light: true } : s)), plan, EMPTY_LIB, NOW)?.kind).not.toBe('light'); expect(coach(log(6, drop), plan, EMPTY_LIB, NOW, { light: NOW + 1 })?.kind).not.toBe('light');
  });
  it('offers more sets for a muscle that stands still while the others go up', () => {
    const t = coach(log(6, (ex, w) => (direct(ex, 'calves') ? 1 : up(ex, w))), plan, EMPTY_LIB, NOW)!; expect([t.kind, t.group]).toEqual(['more', 'calves']); expect(t.why).toMatch(/while the lifts for other muscles went up [2-5]%/);
    const next = { ...plan, days: withTip(plan, t) }, a = volumeOf(weeklySets(plan)).groups, b = volumeOf(weeklySets(next)).groups; expect(b.calves - a.calves).toBeCloseTo(2, 5); expect(b.chest).toBe(a.chest); expect(coach(log(6, (ex, w) => (direct(ex, 'calves') ? 1 : up(ex, w))), plan, EMPTY_LIB, NOW, { 'more-calves': NOW + 1 })?.group).not.toBe('calves'); expect(coach(log(6, (ex, w) => (direct(ex, 'calves') ? 1 : up(ex, w))), plan, EMPTY_LIB, NOW, { all: NOW + 1 })).toBeNull();
  });
  it('not when the planned sets were skipped', () => { const s = log(6, (ex, w) => (direct(ex, 'calves') ? 1 : up(ex, w))).map((x, i) => (i % 3 ? { ...x, items: x.items.filter(l => !direct(l.ex, 'calves')) } : x)); expect(coach(s, plan, EMPTY_LIB, NOW)?.group).not.toBe('calves'); });
  it('takes sets off where there are many and it goes down', () => {
    const big = { ...plan, days: plan.days.map(d => ({ ...d, items: d.items.map(x => (direct(x.ex, 'triceps') ? { ...x, sets: x.sets * 3 } : x)) })) }, t = { id: 'less-triceps', kind: 'less' as const, group: 'triceps' as const, title: '', why: '', label: '' }, a = volumeOf(weeklySets(big)).groups.triceps, b = volumeOf(weeklySets({ days: withTip(big, t) })).groups.triceps; expect(a - b).toBeCloseTo(3, 5); expect(withTip(big, t).every(d => d.items.every(x => x.sets >= 1))).toBe(true);
  });
  it('reads help on an assisted lift the other way round', () => { const s = (i: number, w: number): Session => ({ id: String(i), name: 'x', start: NOW - (10 - i) * DAY_MS, items: [{ ex: 'assisted-pull-up', lo: 5, hi: 10, sets: [{ w, r: 8, done: true }] }] }); expect(moved([s(1, 40), s(2, 40), s(3, 30), s(4, 30)], 'assisted-pull-up', EMPTY_LIB, 0)).toBeCloseTo(0.25, 5); });
});
