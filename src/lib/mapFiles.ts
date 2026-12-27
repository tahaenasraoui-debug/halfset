import { Directory, File, Paths } from 'expo-file-system';
import * as Location from 'expo-location';
import { useSyncExternalStore } from 'react';
import { areaFor, download, localStyle, readAreas, type Area, type Io } from './offmap';
import { uid } from './store';

const K = 'halfset:maps', UA = 'Halfset/1.0 (training app; app.halfset.log)', home = () => new Directory(Paths.document, 'maps'), at = (p: string) => new File(home(), ...p.split('/'));
export const canSave = true;
const io: Io = {
  async get(url) { const c = new AbortController(), h = setTimeout(() => c.abort(), 20000); try { const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: c.signal }); if (r.status === 404 || r.status === 204) return null; if (!r.ok) throw new Error(`${r.status}`); return new Uint8Array(await r.arrayBuffer()); } finally { clearTimeout(h); } },
  // Written under another name first, so a file cut short is never taken for a whole one.
  async write(p, data) { const f = at(p), tmp = at(`${p}.part`); if (!f.parentDirectory.exists) f.parentDirectory.create({ intermediates: true, idempotent: true }); if (tmp.exists) tmp.delete(); tmp.create(); if (data.length) await tmp.write(data); if (f.exists) f.delete(); await tmp.move(f); },
  size(p) { const f = at(p); return f.exists ? f.size ?? 0 : -1; },
};
/** Build 9 took a map as saved before its files were written, so some can be empty. Those go, and the area asks to be finished. */
function mend(a: Area): Area {
  if (a.whole) return a; let gone = 0;
  for (const d of [a.id, 'shared']) try { for (const f of new Directory(home(), d).list()) if (f instanceof File && !f.size) { f.delete(); gone++; } } catch {}
  return { ...a, whole: true, done: a.done && !gone };
}
const load = (): Area[] => { try { const was = readAreas(JSON.parse(localStorage.getItem(K) ?? '[]')), now = was.map(mend); if (now.some((a, i) => a !== was[i])) localStorage.setItem(K, JSON.stringify(now)); return now; } catch { return []; } };
export interface Job { id: string; part: number; bytes: number }
let areas = load(), job: Job | null = null, stop = false; const subs = new Set<() => void>(), sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; }, tell = () => subs.forEach(f => f());
const keep = (next: Area[]) => { areas = next; try { localStorage.setItem(K, JSON.stringify(next)); } catch {} tell(); };
export const useAreas = () => useSyncExternalStore(sub, () => areas, () => areas);
export const useJob = () => useSyncExternalStore(sub, () => job, () => job);
export const newArea = (name: string, lat: number, lon: number, km: number): Area => ({ id: `m${uid()}`, name: name.trim().slice(0, 40) || `Map ${areas.length + 1}`, lat, lon, km, at: Date.now(), bytes: 0, done: false, tiles: '', whole: true });
/** Null when it went well or was stopped, otherwise what to tell the person. */
export async function saveArea(a: Area): Promise<string | null> {
  if (job) return 'Another map is still downloading.';
  if (Paths.availableDiskSpace < 150e6) return 'This phone is almost full. Free up about 150 MB first.';
  stop = false; job = { id: a.id, part: 0, bytes: 0 }; if (!areas.some(x => x.id === a.id)) keep([...areas, a]); let last = 0;
  try {
    const done = await download(a, io, (part, bytes) => { job = { id: a.id, part, bytes }; if (Date.now() - last > 250) { last = Date.now(); tell(); } }, () => stop);
    job = null; if (areas.some(x => x.id === a.id)) keep(areas.map(x => (x.id === a.id ? { ...done, name: x.name } : x))); return null;
  } catch { job = null; tell(); return 'The download stopped. Check your connection, then tap Continue. What was saved is kept.'; }
}
export const stopSaving = () => { stop = true; };
export function dropArea(id: string) { if (job?.id === id) stop = true; try { const d = new Directory(home(), id); if (d.exists) d.delete(); } catch {} keep(areas.filter(a => a.id !== id)); if (!areas.length && !job) dropMaps(); }
export function dropMaps() { stop = true; try { if (home().exists) home().delete(); } catch {} keep([]); try { localStorage.removeItem(K); } catch {} }
/** The look of a saved map that holds all of these points, or null when there is none and the live map is needed. */
export function savedStyle(pts: { lat: number; lon: number }[], dark: boolean): string | null { const a = areaFor(areas, pts); try { return a && localStyle(home().uri.replace(/\/$/, ''), a, dark); } catch { return null; } }
/** Only asks for permission when `ask` is set, from a tap. */
export async function whereAmI(ask: boolean): Promise<{ lat: number; lon: number } | null> {
  try { const p = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync(); if (!p.granted) return null; const l = (await Location.getLastKnownPositionAsync({ maxAge: 3600000 })) ?? (ask ? await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }) : null); return l && { lat: l.coords.latitude, lon: l.coords.longitude }; } catch { return null; }
}
