import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => { const m = new Map<string, string>(); (globalThis as any).__DEV__ = true; (globalThis as any).localStorage = { getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => m.delete(k), setItem: (k: string, v: string) => m.set(k, v) }; });
vi.mock('expo-sqlite/localStorage/install', () => ({}));
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
import { addExtra, doneSets, extraOf, lastTime, nextSet, type SetRow } from '../src/lib/log';
import { starterPlan } from '../src/lib/plan';
import { dayChange, startSession } from '../src/lib/session';
import { get, safeSession, set, toCsv } from '../src/lib/store';

const base: SetRow[] = [{ w: 80, r: 9, done: true }, { w: 80, r: 8, done: false }];
describe('extras after a set', () => {
  it('go right after the set and its other extras', () => {
    const a = addExtra(base, 0, 'drop', 'load'), b = addExtra(a, 0, 'part', 'load');
    expect(b.map(s => [s.w, extraOf(s)])).toEqual([[80, null], [65, 'drop'], [65, 'part'], [80, null]]);
    expect(addExtra(base, 0, 'rest', 'load')[1]).toMatchObject({ w: 80, r: 3, done: false });
  });
  it('make sense for bodyweight, help and tiny weights', () => {
    expect(addExtra([{ w: null, r: 10, done: true }], 0, 'drop', 'body')[1].w).toBeNull();
    expect(addExtra([{ w: 20, r: 10, done: true }], 0, 'drop', 'assist')[1].w).toBe(22.5);
    expect(addExtra([{ w: 2.5, r: 10, done: true }], 0, 'drop', 'load')[1].w).toBe(0);
  });
  it('never follow a warm-up or another extra, and stop at 40 rows', () => {
    const w: SetRow[] = [{ w: 40, r: 5, done: true, warm: true }]; expect(addExtra(w, 0, 'drop', 'load')).toBe(w);
    const a = addExtra(base, 0, 'drop', 'load'); expect(addExtra(a, 1, 'rest', 'load')).toBe(a);
    const full = Array.from({ length: 40 }, () => base[0]); expect(addExtra(full, 0, 'drop', 'load')).toBe(full);
  });
  it('add no volume and stay out of next time', () => {
    const sets = (['drop', 'rest', 'part'] as const).reduce((s, x) => addExtra(s, 0, x, 'load'), base).map(s => ({ ...s, done: true }));
    const log = [{ id: 'a', name: '', start: 5, items: [{ ex: 'x', lo: 5, hi: 8, sets }] }];
    expect(doneSets(log, 0)).toEqual({ x: 2 }); expect(lastTime(log, 'x')!.sets).toHaveLength(2);
  });
  it('a set added by hand copies the last working set', () => { expect(nextSet(addExtra(base, 1, 'drop', 'load'), 5)).toEqual({ w: 80, r: 8, done: false }); });
  it('survive saving, and unknown kinds become a plain drop', () => {
    const s = (how: unknown) => safeSession({ start: 1, items: [{ ex: 'pull-up', sets: [{ w: 1, r: 1, done: true, drop: true, how }] }] })!.items[0].sets[0];
    expect(extraOf(s('rest'))).toBe('rest'); expect(extraOf(s('<b>'))).toBe('drop');
  });
  it('do not ask to change the plan, nor hide a removed set', () => {
    set({ plan: starterPlan('gym', 'fb3'), active: null }); startSession(0); const a = get().active!, k = a.items.findIndex(x => x.sets.length > 1), change = (sets: SetRow[]) => dayChange({ ...a, items: a.items.map((x, i) => (i === k ? { ...x, sets } : x)) }, get().plan, x => x);
    expect(change(addExtra(a.items[k].sets, 0, 'rest', 'load'))).toBeNull();
    expect(change(addExtra(a.items[k].sets.slice(0, -1), 0, 'rest', 'load'))).not.toBeNull();
  });
  it('are named in the spreadsheet', () => {
    const items = [{ ex: 'x', lo: 1, hi: 1, sets: addExtra(base, 0, 'part', 'load').map(s => ({ ...s, done: true })) }];
    expect(toCsv({ ...get(), sessions: [{ id: 'a', name: 'A', start: 1, items }] }, x => x)).toContain('partials');
  });
});
