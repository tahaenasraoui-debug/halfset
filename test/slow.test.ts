import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const disk = vi.hoisted(() => { const m = new Map<string, string>(), d = { m, full: (_: string) => false, writes: [] as string[] }; (globalThis as any).localStorage = { getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => m.delete(k), setItem: (k: string, v: string) => { if (d.full(k)) throw new Error('quota'); d.writes.push(k); m.set(k, String(v)); } }; return d; });
vi.mock('expo-sqlite/localStorage/install', () => ({}));
vi.mock('react-native', () => ({ Platform: { OS: 'android' }, PixelRatio: { get: () => 2 } }));
import { keepPace, LEVELS, paceNow, watch } from '../src/lib/pace';
const D = 86400000, now = Date.now(), eat = (id: string, ago: number, name = 'Oats') => ({ id, at: now - ago * D, name, g: 80, amt: '80 g', n: '303,11' });
const open = async () => { vi.resetModules(); disk.writes.length = 0; return import('../src/lib/store'); };
beforeEach(() => { disk.m.clear(); disk.full = () => false; });

describe('years of data on a slow phone', () => {
  it('an update from the version before loses no nights, marks or food', async () => {
    const night = { id: 'n1', at: now - D, up: now - D + 8 * 36e5 };
    disk.m.set('halfset:state', JSON.stringify({ v: 1, sleeps: [night], mod: { n1: 5 }, gone: { x: 7 } })); disk.m.set('halfset:eats', JSON.stringify([eat('a', 400), eat('b', 1)]));
    let s = await open(); s.set({ restSec: 90 }); s = await open(); expect(s.get().sleeps).toEqual([night]); expect(s.get().mod.n1).toBe(5); expect(s.get().gone.x).toBe(7); expect(s.get().eats.map(e => e.id)).toEqual(['a', 'b']);
    s.set(d => ({ eats: [...d.eats, eat('c', 0) as never] })); s = await open(); expect(s.get().eats.map(e => e.id)).toEqual(['a', 'b', 'c']); expect(JSON.parse(disk.m.get('halfset:eats')!)).toHaveLength(2); expect(JSON.parse(disk.m.get('halfset:eats:past')!)).toHaveLength(1);
  });
  it('a changed setting writes one small thing, a meal does not write the old ones again', async () => {
    disk.m.set('halfset:eats', JSON.stringify(Array.from({ length: 500 }, (_, i) => eat(`e${i}`, 800 - i)))); let s = await open(); s.set(d => ({ eats: [...d.eats, eat('x', 0) as never] })); s = await open();
    s.set({ lastSet: 5 }); expect(disk.writes).toEqual(['halfset:state']); disk.writes.length = 0; s.set(d => ({ eats: [...d.eats, eat('y', 0) as never] })); expect(disk.writes).not.toContain('halfset:eats:past'); expect(s.get().eats).toHaveLength(502);
  });
  it('old food can still be changed and deleted', async () => {
    disk.m.set('halfset:eats', JSON.stringify([eat('a', 400), eat('b', 300), eat('c', 1)])); let s = await open(); s.set({ eats: s.get().eats.slice() }); s.set(d => ({ eats: d.eats.filter(e => e.id !== 'a').map(e => (e.id === 'b' ? { ...e, name: 'Rice' } : e)) }));
    s = await open(); expect(s.get().eats.map(e => `${e.id} ${e.name}`)).toEqual(['b Rice', 'c Oats']); expect(s.get().gone.a).toBeGreaterThan(0); expect(s.get().mod.b).toBeGreaterThan(0); s.wipe(); s = await open(); expect(s.get().eats).toEqual([]);
  });
  it('a full phone changes nothing, also halfway', async () => {
    disk.m.set('halfset:eats', JSON.stringify([eat('a', 400), eat('b', 1)])); let s = await open(); s.set({ eats: s.get().eats.slice() }); expect(disk.m.has('halfset:eats:past')).toBe(true);
    for (const k of ['eats', 'eats:past', 'marks', 'state']) { disk.full = x => x === `halfset:${k}`; expect(s.set(d => ({ eats: d.eats.filter(e => e.id !== 'a') })), k).toBe(false); disk.full = () => false; expect(s.get().eats, k).toHaveLength(2); s = await open(); expect(s.get().eats.map(e => e.id), k).toEqual(['a', 'b']); }
  });
  it('nor before old food has its own place', async () => {
    disk.m.set('halfset:eats', JSON.stringify([eat('a', 400), eat('b', 1)])); let s = await open(); disk.full = x => x === 'halfset:state'; expect(s.set(d => ({ eats: d.eats.map(e => (e.id === 'b' ? { ...e, name: 'Rice' } : e)) }))).toBe(false); disk.full = () => false; s = await open(); expect(s.get().eats.map(e => e.name)).toEqual(['Oats', 'Oats']);
  });
  it('a list that was changed behind the app is checked again', async () => {
    let s = await open(); s.set({ eats: [eat('a', 1) as never] }); disk.m.set('halfset:eats', JSON.stringify([eat('a', 1), { id: 5, at: 'no' }, null])); s = await open(); expect(s.get().eats).toHaveLength(1);
  });
  // When this fails because a check was changed on purpose: raise SHAPE in store.ts, then put the new text here.
  it('changed checks raise SHAPE', () => {
    const t = readFileSync('src/lib/store.ts', 'utf8'), from = t.indexOf('const isObj'), to = t.indexOf('/** Damaged text'), sum = createHash('sha1').update(t.slice(from, to)).digest('hex').slice(0, 10), shape = /const SHAPE = (\d+)/.exec(t)![1];
    expect(`${shape} ${sum}`).toBe('2 99d87a3f5a');
  });
});
describe('the 3D body on a slow phone', () => {
  it('starts lighter on a cheap screen, steps down when pictures are slow, and remembers', () => {
    expect(paceNow()).toBe(1); let to = -1; const w = watch(1, n => { to = n; }); for (let i = 0; i < 31; i++) w(120); expect(to).toBe(-1); w(120); expect(to).toBe(2); keepPace(2); expect(paceNow()).toBe(2); expect(paceNow(Date.now() + 40 * D)).toBe(1);
  });
  it('a few slow pictures or a pause change nothing, and the lightest never asks for less', () => { let to = -1; const w = watch(1, n => { to = n; }); for (let i = 0; i < 300; i++) w(i % 4 ? 34 : 400); expect(to).toBe(-1); const l = watch(LEVELS.length - 1, () => { to = 9; }); for (let i = 0; i < 99; i++) l(900); expect(to).toBe(-1); });
});
