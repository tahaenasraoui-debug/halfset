/** Routes to follow and runs from other apps, read from GPX files. Like recorded routes they stay on this phone, outside the online copy. */
import { useSyncExternalStore } from 'react';
import { BOUNDS, cleanText, type Run } from './log';
import { fromGpx, trackOf } from './path';
import { pack, unpack } from './route';
import { dropRoute, get, keepRoute, routeOf, set, uid } from './store';
import { when } from './when';

/** A path without times, such as one planned on a map. */
export interface Way { id: string; name: string; km: number; at: number }
const K = 'halfset:routes', MOST = 200;
export const readWays = (raw: unknown): Way[] => (Array.isArray(raw) ? raw : []).filter(w => w && typeof w === 'object' && /^w[a-z0-9]{4,30}$/.test(w.id) && typeof w.km === 'number' && w.km > 0 && w.km <= 1000).slice(0, MOST).map(w => ({ id: w.id, name: cleanText(String(w.name ?? ''), 40).trim() || 'Route', km: w.km, at: Number(w.at) || 0 }));
let text = '', list: Way[] = []; const subs = new Set<() => void>(), sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** Always what is on the phone, so deleting everything elsewhere is seen here too. */
const ways = (): Way[] => { try { const now = localStorage.getItem(K) ?? ''; if (now !== text) { text = now; list = readWays(JSON.parse(now || '[]')); } } catch { list = []; } return list; };
const keep = (next: Way[]): boolean => { try { if (next.length) localStorage.setItem(K, JSON.stringify(next)); else localStorage.removeItem(K); return true; } catch { return false; } finally { subs.forEach(f => f()); } };
export const useWays = () => useSyncExternalStore(sub, ways, ways);
export const dropWay = (id: string) => { if (keep(ways().filter(w => w.id !== id))) dropRoute(id); };
/** What a run or a route is called where one is followed. */
export const nameOf = (id: string): string => { const w = ways().find(x => x.id === id), r = w ? null : get().runs.find(x => x.id === id); return w ? w.name : r ? `${r.type} run, ${when(r.at, 'day')}` : 'Route'; };

export interface Brought { runs: number; ways: number; /** Already in the log. */ again: number; /** Rides, swims and empty tracks. */ skipped: number; /** The phone is full. */ full: boolean }
/** Puts every run and route of some GPX files where it belongs. A run that is in the log already is left alone. */
export function bringGpx(texts: string[]): Brought {
  const out: Brought = { runs: 0, ways: 0, again: 0, skipped: 0, full: false }, runs: Run[] = [], fresh: Way[] = [], have = get().runs, undo = () => { for (const x of [...runs, ...fresh]) dropRoute(x.id); };
  for (const x of texts) {
    const { found, skipped } = fromGpx(x); out.skipped += skipped;
    for (const f of found) {
      const t = trackOf(f.pts), km = Math.min(BOUNDS.km, Math.round(t.m.at(-1)!) / 1000), sec = Math.max(1, Math.round(t.s.at(-1)!));
      if (f.start !== null) {
        if (f.start > Date.now() || f.start < 0) { out.skipped++; continue; }
        if ([...have, ...runs].some(r => Math.abs(r.at - f.start!) < 60000)) { out.again++; continue; }
        const id = uid(); if (!keepRoute(id, pack(f.pts))) { undo(); return { ...out, runs: 0, ways: 0, full: true }; } runs.push({ id, at: f.start, km, sec: Math.min(BOUNDS.runSec, sec), type: 'Easy', gps: true, ...(f.name ? { note: f.name } : {}) });
      } else {
        if (ways().length + fresh.length >= MOST) { out.skipped++; continue; } const packed = pack(f.pts); if (ways().some(w => routeOf(w.id) === packed)) { out.again++; continue; }
        const id = `w${uid()}`; if (!keepRoute(id, packed)) { undo(); return { ...out, runs: 0, ways: 0, full: true }; } fresh.push({ id, name: cleanText(f.name, 40).trim() || `Route ${ways().length + fresh.length + 1}`, km, at: Date.now() });
      }
    }
  }
  if ((runs.length && !set(d => ({ runs: [...d.runs, ...runs].sort((a, b) => a.at - b.at) }))) || (fresh.length && !keep([...fresh, ...ways()]))) { undo(); return { ...out, full: true }; }
  return { ...out, runs: runs.length, ways: fresh.length };
}
const some = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
/** What to tell someone about it. */
export function broughtWords(b: Brought, unread = 0): string {
  if (b.full) return 'Nothing was added. There is no room left to save it.'; const got = [b.runs ? some(b.runs, 'run') : '', b.ways ? some(b.ways, 'route') : ''].filter(Boolean).join(' and ');
  const rest = [b.again ? `${some(b.again, 'was', 'were')} already here` : '', b.skipped ? `${some(b.skipped, 'was', 'were')} left out, such as rides` : '', unread ? `${some(unread, 'file')} could not be read` : ''].filter(Boolean);
  return `${got ? `${got} added.` : rest.length ? 'Nothing new.' : 'There is no run or route in that file.'}${rest.length ? ` ${rest.join(', ')}.` : ''}`;
}
/** For the backup file. Routes of runs travel with the runs. */
export const waysText = () => ways().map(w => ({ ...w, route: routeOf(w.id) }));
/** Puts back the routes of a backup. One made before there were any leaves what is here. */
export function restoreWays(raw: unknown) { if (!Array.isArray(raw)) return; const next = readWays(raw).filter(w => { const r = raw.find(x => x?.id === w.id)?.route; return unpack(r).length > 1 && keepRoute(w.id, r); }), old = ways(); if (keep(next)) for (const w of old) if (!next.some(x => x.id === w.id)) dropRoute(w.id); }
/** Where the last recorded run began. Only the first point is read. */
export function lastPlace(): { lat: number; lon: number } | null { const runs = get().runs; for (let i = runs.length - 1; i >= 0; i--) { if (!runs[i].gps) continue; const s = routeOf(runs[i].id), p = unpack(s.slice(0, s.indexOf(';') < 0 ? undefined : s.indexOf(';')))[0]; if (p) return { lat: p.lat, lon: p.lon }; } return null; }
