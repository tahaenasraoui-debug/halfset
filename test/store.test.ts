import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  const m = new Map<string, string>(); (globalThis as any).__DEV__ = true;
  (globalThis as any).disk = { m, full: (_k: string) => false };
  (globalThis as any).localStorage = { getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => m.delete(k), setItem: (k: string, v: string) => { if ((globalThis as any).disk.full(k)) throw new Error('quota'); m.set(k, v); } };
});
vi.mock('expo-sqlite/localStorage/install', () => ({}));
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
import { didSaveFail, get, safeData, set, toCsv, wipe } from '../src/lib/store';
import { editEx, finish, planFor, replacePlan, startSession } from '../src/lib/session';
import { SPLIT_BY_ID } from '../src/data/splits';
import { edited, starterPlan, weeklySets, buildPlan } from '../src/lib/plan';
import { tidyNum, cleanNum } from '../src/lib/log';
import { getEx } from '../src/lib/volume';
const disk = (globalThis as any).disk;
const tick = () => editEx(0, l => ({ ...l, sets: l.sets.map(s => ({ ...s, w: 60, r: 5, done: true })) }));
beforeEach(() => { disk.full = () => false; wipe(); set({ plan: starterPlan('gym', 'fb3') }); });

describe('saving', () => {
  it('keeps the workout open when it cannot be stored, then saves it once there is room', () => {
    startSession(0); tick(); disk.full = (k: string) => k.endsWith('sessions');
    expect(finish()).toBeNull(); expect(didSaveFail()).toBe(true); expect(get().active).toBeTruthy(); expect(get().sessions).toHaveLength(0);
    expect(JSON.parse(disk.m.get('halfset:state')).active).toBeTruthy();
    disk.full = () => false; expect(finish()).toBeTruthy(); expect(didSaveFail()).toBe(false); expect(JSON.parse(disk.m.get('halfset:sessions'))).toHaveLength(1);
  });
  it.each(['runs', 'state'])('a restore that runs out of room at %s changes nothing, then works once there is room', key => {
    startSession(0); tick(); finish(); const before = [...disk.m]; const mine = get().sessions;
    const next = safeData({ v: 1, unit: 'lb', sessions: [{ start: 5, items: [] }], runs: [{ at: 5, sec: 60, km: 1 }] });
    let armed = true; disk.full = (k: string) => armed && k.endsWith(key);
    expect(set(next)).toBe(false); expect(get().sessions).toBe(mine); expect(disk.m.get('halfset:sessions')).toBe(new Map(before).get('halfset:sessions'));
    armed = false; expect(set(next)).toBe(true); expect(get().unit).toBe('lb'); expect(didSaveFail()).toBe(false);
  });
  it('a run, an edit and a delete can be retried', () => {
    startSession(0); tick(); finish(); disk.full = () => true; const n = get().sessions.length;
    expect(set(s => ({ runs: [...s.runs, { id: 'r', at: 1, sec: 60, km: 1, type: 'Easy' }] }))).toBe(false); expect(get().runs).toHaveLength(0);
    expect(set({ sessions: [] })).toBe(false); expect(get().sessions).toHaveLength(n);
    disk.full = () => false; expect(set({ sessions: [] })).toBe(true); expect(get().sessions).toHaveLength(0);
  });
  it('switching split mid-workout starts the new split at its first day', () => {
    startSession(2); tick(); const p = starterPlan('gym', 'ul4'); replacePlan(p); finish(); expect(get().plan!.next).toBe(p.next); expect(get().undo!.splitId).toBe('fb3');
  });
});
describe('switching away and back', () => {
  it('brings hand edits back, keeps an open workout tied to its day, and lets you go back and forth', () => {
    replacePlan(starterPlan('gym', 'ul4')); const p = get().plan!; const mine = edited(p, { ...p, days: p.days.map((d, i) => (i ? d : { ...d, name: 'Heavy upper', items: d.items.map((x, k) => (k ? x : { ...x, lo: 3, link: true })) })) }); set({ plan: mine });
    startSession(0); replacePlan(planFor(SPLIT_BY_ID.fb3, mine.targets).plan); expect(get().plan!.reps[mine.days[0].items[0].ex][0]).toBe(3);
    const back = planFor(SPLIT_BY_ID.ul4, get().plan!.targets); expect(back.mine).toBe(true); expect(back.plan.days).toEqual(mine.days);
    replacePlan(get().undo!); expect(get().plan!.days).toEqual(mine.days); tick(); finish(); expect(get().plan!.next).toBe(1); replacePlan(get().undo!); expect(get().plan!.splitId).toBe('fb3');
  });
  it('skips a day without lifts', () => { const p = buildPlan({ 'leg-extension': 3 }, { id: 'mine-1', name: 'x', days: ['=neck', '=quads', '-'] }); expect(p.days[p.next].items.length).toBeGreaterThan(0); });
});
describe('hostile data', () => {
  it('drops built-in names and clamps dates', () => {
    const d = safeData({ v: 1, plan: { days: [{ type: 'F', name: 'x', items: [{ ex: 'constructor', sets: 2 }, { ex: 'toString', sets: 2 }] }], targets: { toString: 3 } }, sessions: [{ start: 1e20, items: [{ ex: 'lat-pulldown', sets: [{ w: 1, r: 1, done: true }] }] }], lib: { custom: { 'my-x': { name: 'x', pattern: 'constructor' } } } });
    expect(d.plan!.days[0].items).toHaveLength(0); expect(d.plan!.targets).toEqual({}); expect(Object.keys(d.lib.custom)).toHaveLength(0);
    expect(() => toCsv(d, x => x)).not.toThrow(); expect(getEx('constructor')).toBeUndefined();
  });
  it('defuses spreadsheet formulas but leaves numbers alone', () => {
    const d = safeData({ v: 1, sessions: [{ start: 1, name: "-2+3+cmd|' /C calc'!A0", items: [{ ex: 'lat-pulldown', sets: [{ w: 60, r: 5, done: true }] }] }] });
    const c = toCsv(d, x => x); expect(c).toContain("'-2+3"); expect(c).toContain(',60,5,');
  });
});
describe('typing', () => {
  it.each([['99999', 200, 0, '200'], ['8.5', 200, 0, '8.'], ['1.2.3', 1000, 2, '1.23'], ['1,000', 1000, 2, '1000'], ['27,5', 1000, 2, '27,5'], ['27.', 1000, 2, '27.'], ['', 200, 0, '']])('%s', (raw, max, dec, out) => {
    expect(tidyNum(raw, max, dec)).toBe(out); if (out) expect(cleanNum(out, max, dec)).toBe(Number(out.replace(',', '.')));
  });
});
it('a one-day rotation keeps the weekly volume', () => {
  const t = starterPlan('gym', 'fb3').targets, w = weeklySets(buildPlan(t, { id: 'custom', name: 'x', days: ['F'] }));
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0); expect(Math.abs(sum(w) - sum(t))).toBeLessThan(1.5);
});
