import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../app.json';
import { box, dirs, disk } from './fs';

const phone = vi.hoisted(() => ({ m: new Map<string, string>(), go: null as null | ((x: string) => void), shared: '' }));
vi.mock('expo-sqlite/localStorage/install', () => ({}));
vi.mock('expo-file-system', async () => await import('./fs'));
vi.mock('expo-sharing', async () => { const { disk: d } = await import('./fs'); return { shareAsync: async (uri: string) => { phone.shared = String(d.get(uri)); } }; });
vi.mock('expo-location', () => ({}));
vi.mock('react-native', () => ({ Platform: { OS: 'android', Version: 34 }, Share: {}, AppState: { currentState: 'active', addEventListener: (_: string, f: (x: string) => void) => { phone.go = f; return { remove: () => { phone.go = null; } }; } } }));
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => phone.m.get(k) ?? null, setItem: (k: string, v: string) => { phone.m.set(k, String(v)); }, removeItem: (k: string) => { phone.m.delete(k); } } });

const D = 864e5, T0 = new Date(2026, 11, 1, 20).getTime(), lift = (i: number) => ({ id: `s${i}`, name: 'Upper', start: T0 + i * D, end: T0 + i * D + 36e5, items: [{ ex: 'bench', lo: 6, hi: 10, sets: [{ w: 80, r: 8, done: true }] }] });
const load = async () => { vi.resetModules(); const [store, copies, share, back] = await Promise.all([import('../src/lib/store'), import('../src/lib/copies'), import('../src/lib/share'), import('../src/lib/backup')]); return { ...store, ...copies, ...share, ...back }; };
beforeEach(() => { phone.m.clear(); disk.clear(); dirs.clear(); dirs.add('file:///doc'); dirs.add('file:///cache'); Object.assign(box, { full: false, cut: 0, gone: false, picked: 'content://docs/tree/primary%3ABackups' }); vi.useRealTimers(); });
const days = async (h: Awaited<ReturnType<typeof load>>, n: number, from = 0) => { for (let i = from; i < from + n; i++) { h.set(d => ({ sessions: [...d.sessions, lift(i)] })); h.autoCopy(false, T0 + i * D); } };

describe('automatic copies', () => {
  it('one a day, only when something is new, and the last five', async () => {
    const h = await load(); expect(h.autoCopy(false, T0)).toBe(false); expect(h.copies()).toEqual([]);
    await days(h, 1); expect(h.copies()).toHaveLength(1); h.set(d => ({ sessions: [...d.sessions, lift(50)] })); h.autoCopy(false, T0 + 3600e3); expect(h.copies()).toHaveLength(1);
    h.autoCopy(false, T0 + D); expect(h.copies()).toHaveLength(2); h.autoCopy(false, T0 + 5 * D); expect(h.copies()).toHaveLength(2);
    await days(h, 8, 10); const all = h.copies(); expect(all).toHaveLength(5); expect(all[0]).toMatchObject({ lifts: 10, runs: 0 }); expect(JSON.parse(await h.readCopy(all[0])).sessions).toHaveLength(10); expect([...disk.keys()].some(k => k.endsWith('.part'))).toBe(false);
  });
  it('the fullest one stays when a log suddenly shrinks', async () => { const h = await load(); await days(h, 7); const most = h.copies()[0]; h.set({ sessions: [] }); for (let i = 0; i < 9; i++) { h.set(d => ({ weights: [...d.weights, { id: `w${i}`, at: T0 + i, kg: 80 }] })); h.autoCopy(false, T0 + (20 + i) * D); } expect(h.copies().map(c => c.name)).toContain(most.name); expect(h.copies()).toHaveLength(6); });
  it('a copy cut short by a full phone is not kept', async () => { const h = await load(); await days(h, 2); const was = h.copies(); h.set(d => ({ sessions: [...d.sessions, lift(9)] })); box.cut = 20; expect(h.autoCopy(false, T0 + 9 * D)).toBe(false); expect(h.copies()).toEqual(was); box.full = true; expect(h.autoCopy(false, T0 + 9 * D)).toBe(false); expect(h.copies()).toEqual(was); box.full = false; expect(h.autoCopy(false, T0 + 9 * D)).toBe(true); });
  it('a damaged log does not push out the good copies', async () => { let h = await load(); await days(h, 3); const was = h.copies(); phone.m.set('halfset:sessions', '[{"id":'); h = await load(); expect(h.damaged()).not.toBe(''); h.set(d => ({ weights: [...d.weights, { id: 'w', at: T0, kg: 80 }] })); expect(h.autoCopy(true, T0 + 9 * D)).toBe(false); expect(h.copies()).toEqual(was); });
  it('is made when the app goes to the background, and before something is replaced', async () => { const h = await load(), off = h.watchCopies(); h.set({ sessions: [lift(1)] }); phone.go!('inactive'); expect(h.copies()).toHaveLength(0); phone.go!('background'); expect(h.copies()).toHaveLength(1); off(); await new Promise(r => setTimeout(r, 3)); expect(h.autoCopy(true)).toBe(true); expect(h.copies()).toHaveLength(2); h.dropCopies(); expect(h.copies()).toEqual([]); expect(phone.m.has('halfset:copied')).toBe(false); });
});
describe('a folder outside the app', () => {
  const inside = () => [...disk.entries()].filter(([k]) => k.startsWith('content:'));
  it('two files take turns and each is whole', async () => {
    const h = await load(); await days(h, 2); expect(await h.pickFolder()).toBe(''); expect(h.folder()).toMatchObject({ name: 'Backups', bad: false }); expect(inside()).toHaveLength(1); expect(h.lastBackup()).toBeGreaterThan(0);
    await days(h, 5, 10); expect(inside().map(([k]) => k.split('/').at(-1)).sort()).toEqual(['halfset-backup-1.json', 'halfset-backup-2.json']); expect(inside().map(([, v]) => JSON.parse(String(v)).sessions.length).sort()).toEqual([6, 7]);
    box.cut = 15; h.set(d => ({ sessions: [...d.sessions, lift(30)] })); h.autoCopy(false, T0 + 30 * D); expect(h.folder()!.bad).toBe(false);
  });
  it('says when it cannot be written, keeps the copies here, and finds its files again', async () => {
    const h = await load(); await days(h, 1); await h.pickFolder(); box.gone = true; await days(h, 1, 5); expect(h.folder()!.bad).toBe(true); expect(h.copies()).toHaveLength(2); expect(await h.pickFolder()).toMatch(/Pick another/); box.gone = false;
    h.dropFolder(); expect(h.folder()).toBeNull(); await h.pickFolder(); await days(h, 2, 10); expect(inside()).toHaveLength(2); box.picked = ''; expect(await h.pickFolder()).toBe(''); expect(h.folder()).not.toBeNull();
  });
});
describe('files that have to be whole', () => {
  it('a backup is complete before it is shared', async () => { const h = await load(); h.set({ sessions: [lift(1), lift(2)] }); await h.saveText('halfset-x.json', h.backupText(), 'application/json'); expect(JSON.parse(phone.shared).sessions).toHaveLength(2); box.full = true; await expect(h.saveText('halfset-y.json', 'x', 'text/plain')).rejects.toThrow(); });
  it('a map saved by build 9 with empty files asks to be finished, once', async () => {
    const old = (id: string) => ({ id, name: 'Home', lat: 48.8, lon: 2.3, km: 5, at: 1, bytes: 9, done: true, tiles: '' }), stored = () => JSON.parse(phone.m.get('halfset:maps')!) as { id: string; done: boolean; whole?: boolean }[]; dirs.add('file:///doc/maps').add('file:///doc/maps/mgood1').add('file:///doc/maps/mbad11').add('file:///doc/maps/shared');
    for (const [k, v] of [['mgood1/8-1-1.pbf', 'xx'], ['mbad11/8-1-1.pbf', ''], ['mbad11/9-1-1.pbf', 'xx'], ['shared/regular-0-255.pbf', 'xx']]) disk.set(`file:///doc/maps/${k}`, v);
    phone.m.set('halfset:maps', JSON.stringify([old('mgood1'), old('mbad11')])); vi.resetModules(); await import('../src/lib/mapFiles');
    expect(stored().map(a => [a.id, a.done, a.whole])).toEqual([['mgood1', true, true], ['mbad11', false, true]]); expect([...disk.keys()].map(k => k.replace('file:///doc/maps/', '')).sort()).toEqual(['mbad11/9-1-1.pbf', 'mgood1/8-1-1.pbf', 'shared/regular-0-255.pbf']);
    disk.set('file:///doc/maps/mgood1/9-1-1.pbf', ''); vi.resetModules(); await import('../src/lib/mapFiles'); expect(stored()[0].done).toBe(true); expect(disk.has('file:///doc/maps/mgood1/9-1-1.pbf')).toBe(true);
  });
  it('every saved map tile has its content', async () => {
    vi.resetModules(); const was = globalThis.fetch, tile = new Uint8Array([1, 2, 3, 4]); globalThis.fetch = (async (u: string) => new Response(u.endsWith('/planet') ? JSON.stringify({ tiles: ['https://tiles.openfreemap.org/planet/x/{z}/{x}/{y}.pbf'] }) : tile)) as unknown as typeof fetch;
    try { const m = await import('../src/lib/mapFiles'), a = m.newArea('Home', 48.8, 2.3, 2); expect(await m.saveArea(a)).toBeNull(); const own = [...disk.entries()]; expect(own.length).toBeGreaterThan(20); expect(own.filter(([, v]) => v.length !== 4)).toEqual([]); expect(own.some(([k]) => k.endsWith('.part'))).toBe(false); } finally { globalThis.fetch = was; }
  });
});
describe('the problem log', () => {
  it('keeps the last twenty, not the same one over and over, and nothing about the person', async () => {
    const h = await load(), p = await import('../src/lib/problems'); p.forgetProblems(); expect(p.problems()).toEqual([]); const e = new Error('Cannot read x'); e.stack = 'Error: Cannot read x\n    at Foo (http://localhost:8081/some/where/entry.bundle:10:5)\n    at bar (file:///data/user/0/app.halfset.log/files/index.js:1:2)'; p.noted(e, 'a screen'); p.noted(e, 'a screen'); expect(p.problems()).toHaveLength(1);
    expect(p.problemText()).toContain(`Halfset ${app.expo.version} (${app.expo.android.versionCode})`); expect(p.problemText()).toContain('a screen: at Foo entry.bundle:10:5 < at bar index.js:1:2'); expect(p.problemText()).not.toMatch(/localhost|\/data\/user/);
    for (let i = 0; i < 30; i++) p.noted(`problem ${i}`, 'app'); expect(p.problems()).toHaveLength(20); p.noted(undefined, 'x'); p.noted({ message: 'y'.repeat(9999) }, 'x'); expect(p.problems().at(-1)!.what).toHaveLength(300); localStorage.setItem('halfset:problems', '{"a"'); expect(p.problems()).toEqual([]); h.wipe(); expect(localStorage.getItem('halfset:problems')).toBeNull();
  });
});
describe('the licence page', () => {
  it('names everything the app is built with', async () => { const have = new Set((await import('../src/data/licences.json')).default.map(x => x[0])), deps = Object.keys((await import('../package.json')).default.dependencies); expect(deps.filter(d => !have.has(d))).toEqual([]); });
});
