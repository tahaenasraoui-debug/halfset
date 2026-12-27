import { useSyncExternalStore } from 'react';
import { say } from './cue';
import { gpsRunning, onFixes, startGps, stopGps, type GpsProblem } from './gps';
import { BOUNDS } from './log';
import { along, BACK, OFF, splitWords, spotAt, trackOf, type Track } from './path';
import { addFix, aligner, LOOSE, MAX_PTS, pack, plus, sumOf, tally, unpack, type Fix, type Pt, type Tally } from './route';
import { onShown, shown } from './shown';
import { dropRoute, get, keepRoute, routeOf, set, uid } from './store';

/** Where someone is on the run or route they follow. */
export interface Follow { /** Metres along it. */ at: number; /** What they had run by then. */ m: number; /** They were on it at least once. */ met: boolean; away: boolean; /** Readings in a row that were off it. */ off: number; /** The same for readings that fit a very different part of it, and where the first of those was. */ far: number; from: number; /** Seconds ahead of last time, or behind when below zero. Null when there is no fair comparison. */ gap: number | null; fair: boolean }
/** The run being recorded. It is written to the phone as it grows, so a restart loses a few seconds at most.
 *  Finished stretches of half a kilometre are set aside and never touched again, so a reading costs the same after five hours as after five minutes. */
export interface Live {
  start: number; paused: boolean; /** The next reading starts a new stretch. */ cut: boolean;
  /** Each of these ends with the point the next one begins with. */ done: Pt[][]; tail: Pt[]; n: number; km: Tally; mi: Tally;
  /** Readings come in, but too loose to measure with. */ weak: boolean; /** The run or route being followed. */ vs: string | null; on: Follow | null;
}
const K = 'halfset:live', KT = `${K}:tail`, KD = (i: number) => `${K}:${i}`, OLD = `${K}:pts`, EVERY = 4000, FULL = 140, KEEP = 40;
let live: Live | null = null, wrote = 0, kept = 0, late = false;
export const allPts = (l: Pick<Live, 'done' | 'tail'>): Pt[] => [...l.done.flatMap(d => d.slice(0, -1)), ...l.tail];
/** Sets aside what is finished. The 200 metres that stay are what the pace right now is taken from. */
function settle(done: Pt[][], tail: Pt[]) { while (tail.length > FULL) { done = [...done, tail.slice(0, FULL - KEEP + 1)]; tail = tail.slice(FULL - KEEP); } return { done, tail }; }

const subs = new Set<() => void>();
function save(all: boolean) {
  try {
    if (!live) { [K, KT, OLD].forEach(k => localStorage.removeItem(k)); for (; kept >= 0; kept--) localStorage.removeItem(KD(kept)); kept = 0; return; }
    if (all) localStorage.setItem(K, JSON.stringify({ start: live.start, paused: live.paused, cut: live.cut, vs: live.vs }));
    // A stretch is on the disk before the line that counts it, so stopping anywhere in between loses nothing.
    for (; kept < live.done.length; kept++) localStorage.setItem(KD(kept), pack(live.done[kept]));
    if (all || Date.now() - wrote > EVERY) { localStorage.setItem(KT, `${live.done.length}|${pack(live.tail)}`); wrote = Date.now(); }
  } catch {}
}
const tell = () => { if (shown()) { late = false; subs.forEach(f => f()); } else late = true; };
onShown(() => { if (late) tell(); });
const put = (x: Live | null, all = true) => { live = x; save(all); tell(); };
function read(): Live | null {
  try {
    const m = JSON.parse(localStorage.getItem(K) ?? 'null'); if (!m || typeof m.start !== 'number' || !(m.start > 0)) return null;
    const text = localStorage.getItem(KT), bar = text?.indexOf('|') ?? -1, n = bar > 0 ? Number(text!.slice(0, bar)) : 0; let done: Pt[][] = [], tail: Pt[] = [];
    if (text !== null && bar > 0) { tail = unpack(text.slice(bar + 1)); for (let i = 0; i < n && i < 2000; i++) { const p = unpack(localStorage.getItem(KD(i))); if (p.length > 1) done.push(p); } if (!tail.length && done.length) tail = done.pop()!; }
    else ({ done, tail } = settle([], unpack(localStorage.getItem(OLD)))); // Recorded by an older version that was updated in the middle of a run.
    kept = done.length === n ? n : 0;
    const all = allPts({ done, tail }); let km = tally(), mi = tally(1.609344); for (let i = 1; i < all.length; i++) { km = plus(km, all[i - 1], all[i]); mi = plus(mi, all[i - 1], all[i]); }
    return { start: m.start, paused: m.paused === true, cut: m.cut === true, done, tail, n: all.length, km, mi, weak: false, vs: typeof m.vs === 'string' && m.vs.length < 60 ? m.vs : null, on: null };
  } catch { return null; }
}
live = read();

let path: { id: string; track: Track } | null = null;
/** The run or route being followed, worked out once. */
export function pathOf(id: string | null): Track | null { if (!id) return null; if (path?.id !== id) path = { id, track: trackOf(unpack(routeOf(id))) }; return path.track.pts.length > 1 ? path.track : null; }
export const miles = () => (get().distUnit ?? (get().unit === 'lb' ? 'mi' : 'km')) === 'mi';
function follow(t: Track, was: Follow | null, p: Pt, km: Tally): Follow {
  const f = was ?? { at: 0, m: 0, met: false, away: false, off: 0, far: 0, from: 0, gap: null, fair: false }, on = along(t, p, f.at, km.m - f.m), timed = (t.s.at(-1) ?? 0) > 0;
  // Where a path passes itself, its end can look closer than the way back to it. Such a leap only counts once someone has really run along there. Coming back where they left it is none, however long the way round was.
  const leap = f.met && on.off <= OFF && (on.at > f.at + (km.m - f.m) + 400 || on.at < f.at - 100), far = leap ? f.far + 1 : 0, from = far > 1 ? f.from : on.at, moved = far > 9 && on.at - from > 40;
  if (on.off > (f.met && !f.away ? OFF : BACK) || (leap && !moved)) return { ...f, far, from, off: f.off + 1, away: f.away || (f.met && f.off >= 2), gap: f.met && f.off >= 2 ? null : f.gap };
  // Racing last time only means something when both runs began at the same place.
  const fair = f.met ? f.fair : timed && on.at < 150 && km.m < 300;
  return { at: on.at, m: km.m, met: true, away: false, off: 0, far: 0, from: 0, fair: fair && !leap, gap: fair && !leap ? spotAt(t, on.at).s - km.sec : null };
}
let align = aligner(), loose = 0;
onFixes((raw: Fix[]) => {
  if (!live) { stopGps(); return; }
  if (live.paused) return;
  const was = live, t = pathOf(live.vs); let { tail, cut, n, km, mi, on } = live;
  for (const x of align(raw, Date.now())) {
    loose = x.acc !== null && x.acc > LOOSE ? loose + 1 : 0; const next = n < MAX_PTS ? addFix(tail, live.start, x, cut && tail.length > 0) : tail; if (next === tail) continue;
    const p = next.at(-1)!; cut = false; if (next.length > tail.length) { n++; const q = tail.at(-1); if (q) { km = plus(km, q, p); mi = plus(mi, q, p); } }
    tail = next; if (t) on = follow(t, on, p, km);
  }
  const weak = loose > 4; if (tail === live.tail && weak === live.weak) return;
  put({ ...live, ...settle(live.done, tail), cut, n, km, mi, on, weak }, cut !== live.cut);
  const mile = miles(), a = mile ? was.mi : was.km, b = mile ? mi : km;
  if (on?.away !== was.on?.away && was.on) say(on?.away ? 'You left the route.' : 'Back on the route.');
  else if (b.splits.length > a.splits.length) say(splitWords(b.splits.length, b.splits.at(-1)!.sec, mile, on?.gap ?? null));
});
export const getLive = () => live;
export const watchLive = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useLive = (): Live | null => useSyncExternalStore(watchLive, getLive, getLive);
/** Whether a run is going, for screens that would otherwise redraw with every step of it. */
const state = () => (!live ? 'none' : live.paused ? 'paused' : 'on');
export const useLiveState = (): 'none' | 'on' | 'paused' => useSyncExternalStore(watchLive, state, state);
export const nowOf = (l: Live, mi: boolean) => sumOf(mi ? l.mi : l.km, l.tail);
/** After a restart: if the phone is no longer taking readings, the run waits on pause instead of pretending. */
export async function checkLive() { if (live && !live.paused && !(await gpsRunning()) && live) put({ ...live, paused: true, cut: true }); }
export async function begin(vs: string | null = null): Promise<GpsProblem | null> { if (live) return null; align = aligner(); loose = 0; put({ start: Date.now(), paused: false, cut: false, done: [], tail: [], n: 0, km: tally(), mi: tally(1.609344), weak: false, vs: pathOf(vs) ? vs : null, on: null }); const bad = await startGps(); if (bad) { await stopGps(); put(null); } return bad; }
export async function pause() { if (live && !live.paused) put({ ...live, paused: true, cut: true, weak: false }); await stopGps(); }
export async function resume(): Promise<GpsProblem | null> { if (!live?.paused) return null; loose = 0; const bad = await startGps(); if (!bad && live) put({ ...live, paused: false }); return bad; }
export async function discard() { await stopGps(); put(null); }
/** Saves the route first, then the run, so a saved run never points at a missing map. Returns its id. */
export async function finish(): Promise<string | null> {
  if (!live) return null; await stopGps();
  const { start, km } = live, id = uid(); if (km.m < 20) return null;
  if (!keepRoute(id, pack(allPts(live)))) return null;
  if (!set(d => ({ runs: [...d.runs, { id, at: start, km: Math.min(BOUNDS.km, Math.round(km.m) / 1000), sec: Math.max(1, Math.round(km.sec)), type: 'Easy', gps: true }] }))) { dropRoute(id); return null; }
  put(null); return id;
}
