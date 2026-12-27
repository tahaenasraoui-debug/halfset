import { beforeEach, describe, expect, it, vi } from 'vitest';
const disk = vi.hoisted(() => { const m = new Map<string, string>(); (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (full.on && k.startsWith('halfset:route:')) throw new Error('full'); m.set(k, v); }, removeItem: (k: string) => void m.delete(k) }; const full = { on: false }; return { m, full }; });
vi.mock('expo-sqlite/localStorage/install', () => ({}));
import { backupText } from '../src/lib/backup';
import { speeds, spotAt, trackOf } from '../src/lib/path';
import { toGpx, unpack, type Pt } from '../src/lib/route';
import { bringGpx, broughtWords, lastPlace, nameOf, readWays, restoreWays } from '../src/lib/routes';
import { get, routeOf, set, wipe } from '../src/lib/store';

const line = (n: number, step = 10, sec = 3): Pt[] => Array.from({ length: n }, (_, i) => ({ lat: 48.85 + (i * step) / 111195, lon: 2.35, t: i * sec })), T0 = Date.UTC(2026, 9, 3, 7);
const run = (at = T0, n = 200) => toGpx(line(n), at, 'Morning'), plan = (name = 'Park loop') => `<?xml version="1.0"?><gpx><rte><name>${name}</name>${line(120).map(p => `<rtept lat="${p.lat}" lon="${p.lon}"/>`).join('')}</rte></gpx>`;
beforeEach(() => { disk.full.on = false; wipe(); });

describe('runs and routes from files', () => {
  it('puts runs in the log with their route, and routes without times in the list', () => {
    const b = bringGpx([run(), plan()]); expect(b).toEqual({ runs: 1, ways: 1, again: 0, skipped: 0, full: false }); const r = get().runs[0]; expect(r).toMatchObject({ at: T0, gps: true, note: 'Morning', type: 'Easy' }); expect(r.km).toBeCloseTo(1.99, 2); expect(r.sec).toBe(597); expect(unpack(routeOf(r.id)).length).toBe(200);
    const w = readWays(JSON.parse(localStorage.getItem('halfset:routes')!)); expect(w).toHaveLength(1); expect(w[0]).toMatchObject({ name: 'Park loop' }); expect(w[0].km).toBeCloseTo(1.19, 2); expect(nameOf(w[0].id)).toBe('Park loop'); expect(nameOf(r.id)).toMatch(/^Easy run, /); expect(lastPlace()!.lat).toBeCloseTo(48.85, 4);
  });
  it('a second time changes nothing', () => { bringGpx([run(), plan()]); expect(bringGpx([run(T0 + 20000), plan()])).toMatchObject({ runs: 0, ways: 0, again: 2 }); expect(get().runs).toHaveLength(1); });
  it('leaves out rides and files without a track', () => { const b = bringGpx([run().replace('<type>running</type>', '<type>cycling</type>'), '<gpx></gpx>']); expect(b).toMatchObject({ runs: 0, skipped: 1 }); expect(broughtWords(b)).toBe('Nothing new. 1 was left out, such as rides.'); expect(broughtWords(bringGpx(['<gpx></gpx>']))).toBe('There is no run or route in that file.'); });
  it('a full phone gets nothing instead of half', () => { disk.full.on = true; const b = bringGpx([run(), run(T0 + 9e6)]); expect(b.full).toBe(true); expect(get().runs).toEqual([]); expect(broughtWords(b)).toContain('no room'); });
  it('says what happened', () => { expect(broughtWords({ runs: 2, ways: 1, again: 3, skipped: 1, full: false }, 1)).toBe('2 runs and 1 route added. 3 were already here, 1 was left out, such as rides, 1 file could not be read.'); });
  it('a backup carries them, and deleting everything takes them along', () => {
    bringGpx([run(), plan()]); const file = JSON.parse(backupText()), id = file.ways[0].id; expect(file.ways[0].route.length).toBeGreaterThan(50); wipe(); expect(routeOf(id)).toBe(''); expect(localStorage.getItem('halfset:routes')).toBeNull();
    bringGpx([plan('Other').replace(/2\.35"/g, '2.36"')]); restoreWays(undefined); expect(JSON.parse(localStorage.getItem('halfset:routes')!)).toHaveLength(1); restoreWays(file.ways); const now = JSON.parse(localStorage.getItem('halfset:routes')!); expect(now.map((w: { name: string }) => w.name)).toEqual(['Park loop']); expect(unpack(routeOf(id)).length).toBe(120); expect([...disk.m.keys()].filter(k => k.startsWith('halfset:route:'))).toHaveLength(1);
  });
  it('damaged lists are cleaned', () => { expect(readWays([{ id: '../x', km: 1 }, { id: 'wabcde', km: -1 }, { id: 'wabcde', km: 5, name: 'a\u0000b' }, null])).toEqual([{ id: 'wabcde', name: 'ab', km: 5, at: 0 }]); expect(readWays('x')).toEqual([]); });
  it('a run deleted from the log takes its route along', () => { bringGpx([run()]); const id = get().runs[0].id; set({ runs: [] }); expect(routeOf(id)).toBe(''); expect(lastPlace()).toBeNull(); });
});
describe('the pace chart', () => {
  it('gives the speed of every stretch', () => { const slow = line(101, 10, 5), fast = line(101, 10, 2.5).map(p => ({ ...p, lat: p.lat + 1000 / 111195, t: p.t + 500 })).slice(1), t = trackOf([...slow, ...fast]), v = speeds(t, 10); expect(v).toHaveLength(10); expect(v.slice(0, 5).every(x => Math.abs(x - 2) < 0.05)).toBe(true); expect(v.slice(5).every(x => Math.abs(x - 4) < 0.1)).toBe(true); expect(spotAt(t, 1000).s).toBeCloseTo(500, 0); });
});
