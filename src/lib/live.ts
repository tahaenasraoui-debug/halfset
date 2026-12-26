import { useSyncExternalStore } from 'react';
import { gpsRunning, onFixes, startGps, stopGps, type GpsProblem } from './gps';
import { BOUNDS } from './log';
import { addFix, aligner, pack, sumUp, unpack, type Fix, type Pt } from './route';
import { dropRoute, keepRoute, set, uid } from './store';

/** The run being recorded. It is written to the phone as it grows, so a restart loses a few seconds at most. */
export interface Live { start: number; pts: Pt[]; paused: boolean; /** The next reading starts a new stretch. */ cut: boolean }
const K = 'halfset:live', KP = 'halfset:live:pts', EVERY = 4000;
let live: Live | null = null, wrote = 0;
const subs = new Set<() => void>();
const save = (all: boolean) => { try { if (!live) { localStorage.removeItem(K); localStorage.removeItem(KP); return; } if (all) localStorage.setItem(K, JSON.stringify({ start: live.start, paused: live.paused, cut: live.cut })); if (all || Date.now() - wrote > EVERY) { localStorage.setItem(KP, pack(live.pts)); wrote = Date.now(); } } catch {} };
const put = (x: Live | null, all = true) => { live = x; save(all); subs.forEach(f => f()); };
try { const m = JSON.parse(localStorage.getItem(K) ?? 'null'); if (m && typeof m.start === 'number' && m.start > 0) live = { start: m.start, pts: unpack(localStorage.getItem(KP)), paused: m.paused === true, cut: m.cut === true }; } catch {}
let align = aligner();
onFixes((raw: Fix[]) => {
  if (!live) { stopGps(); return; }
  if (live.paused) return;
  let { pts, cut } = live; for (const x of align(raw, Date.now())) { const n = addFix(pts, live.start, x, cut && pts.length > 0); if (n !== pts) { cut = false; pts = n; } }
  if (pts !== live.pts) put({ ...live, pts, cut }, cut !== live.cut);
});
export const getLive = () => live;
export const useLive = (): Live | null => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, getLive, getLive);
/** After a restart: if the phone is no longer taking readings, the run waits on pause instead of pretending. */
export async function checkLive() { if (live && !live.paused && !(await gpsRunning()) && live) put({ ...live, paused: true, cut: true }); }
export async function begin(): Promise<GpsProblem | null> { if (live) return null; align = aligner(); put({ start: Date.now(), pts: [], paused: false, cut: false }); const bad = await startGps(); if (bad) { await stopGps(); put(null); } return bad; }
export async function pause() { if (live && !live.paused) put({ ...live, paused: true, cut: true }); await stopGps(); }
export async function resume(): Promise<GpsProblem | null> { if (!live?.paused) return null; const bad = await startGps(); if (!bad && live) put({ ...live, paused: false }); return bad; }
export async function discard() { await stopGps(); put(null); }
/** Saves the route first, then the run, so a saved run never points at a missing map. Returns its id. */
export async function finish(): Promise<string | null> {
  if (!live) return null; await stopGps();
  const { pts, start } = live, s = sumUp(pts), id = uid(); if (s.km < 0.02) return null;
  if (!keepRoute(id, pack(pts))) return null;
  if (!set(d => ({ runs: [...d.runs, { id, at: start, km: Math.min(BOUNDS.km, Math.round(s.km * 1000) / 1000), sec: Math.max(1, Math.round(s.sec)), type: 'Easy', gps: true }] }))) { dropRoute(id); return null; }
  put(null); return id;
}
