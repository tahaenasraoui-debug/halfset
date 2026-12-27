import type { Kind } from '../data/exercises';
import type { PlanItem } from './plan';
import type { SetsByEx } from './volume';

export type How = 'rest' | 'part';
export interface SetRow { w: number | null; r: number | null; done: boolean; warm?: boolean; /** Lighter reps straight after the set before it. Part of that set, so it adds no volume. */ drop?: boolean; /** What came after the set when it was not a drop: a short rest and more reps, or reps in the stretched half only. */ how?: How; /** Put next to the planned sets, so it never hides one that was removed. */ add?: boolean; /** The weight before it was changed by hand, only while training. */ from?: number | null }
export interface LoggedEx { ex: string; lo: number; hi: number; sets: SetRow[]; note?: string; /** Done back to back with the next lift. */ link?: boolean; /** Sets done before the rest was swapped for this lift. */ part?: string }
export interface Weigh { id: string; at: number; kg: number }
export interface Session { id: string; name: string; start: number; end?: number; day?: number; /** The split that day belongs to. */ split?: string; items: LoggedEx[]; /** The planned day was edited while this workout was open. */ planEdited?: boolean; /** Done in a lighter week, with half the sets. */ light?: boolean }
export interface Run { id: string; at: number; km: number; sec: number; type: string; note?: string; /** Recorded with GPS. The route is stored apart and stays on the phone that recorded it. */ gps?: true }

export const DAY_MS = 86400000;
export const BOUNDS = { w: 1000, r: 200, hold: 3600, note: 500, name: 60, km: 500, runSec: 86400 * 2 };

/** What a number field shows while typing, so the screen never differs from what is saved. */
export function tidyNum(raw: string, max: number, decimals = 0): string {
  // Whole numbers keep the typed separator on screen, so 7.5 reps stays 7 and never becomes 75.
  if (!decimals) { const m = raw.replace(/^\D+/, '').match(/^(\d+)(\D?)/); if (!m) return ''; const n = Number(m[1]); return n > max ? String(max) : m[1] + (m[2] ? '.' : ''); }
  let s = (raw.match(/[\d.,]+/)?.[0] ?? '');
  if (/^\d{1,3},\d{3}$/.test(s)) s = s.replace(',', '');
  const [a, ...rest] = s.split(/[.,]/);
  if (rest.length && decimals) s = `${a}${s[a.length]}${rest.join('').slice(0, decimals)}`; else s = a;
  const n = cleanNum(s, Infinity, decimals);
  return n !== null && n > max ? String(max) : s;
}
/** Anything typed becomes a sane number or null. Accepts a comma decimal. */
export function cleanNum(raw: string, max: number, decimals = 0): number | null {
  const t = raw.replace(',', '.').trim();
  if (!/^\d*\.?\d*$/.test(t) || t === '' || t === '.') return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return null;
  const f = 10 ** decimals;
  return Math.min(max, Math.round(n * f) / f);
}
export const cleanText = (s: string, max: number) => s.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, max);

/** Everything that can follow a set. All of them are part of that set, so none adds volume. */
export type Extra = 'drop' | How;
export const EXTRA: Record<Extra, { mark: string; name: string; csv: string }> = { drop: { mark: 'D', name: 'Drop set', csv: 'drop' }, rest: { mark: 'R', name: 'Rest-pause', csv: 'rest-pause' }, part: { mark: 'P', name: 'Stretched partials', csv: 'partials' } };
export const extraOf = (s: SetRow): Extra | null => (s.drop ? s.how ?? 'drop' : null);
export const markOf = (s: SetRow) => (s.warm ? 'W' : s.drop ? EXTRA[extraOf(s)!].mark : '');
/** Puts an extra right after the set at i and the extras it already has. A drop starts a fifth lighter, the others keep the weight. */
export function addExtra(sets: SetRow[], i: number, x: Extra, kind: Kind, round = 2.5): SetRow[] {
  const base = sets[i]; if (!base || !isWork(base) || sets.length >= 40) return sets;
  let j = i + 1; while (sets[j]?.drop) j++;
  const from = sets[j - 1], less = (w: number) => (kind === 'assist' ? Math.min(BOUNDS.w, w + round) : Math.max(0, Math.min(w - round, Math.round((w * 0.8) / round) * round)));
  const w = x === 'drop' && from.w ? less(from.w) : from.w, r = Math.max(1, x === 'drop' ? base.r ?? 1 : Math.round((base.r ?? 2) / (x === 'rest' ? 3 : 2)));
  return [...sets.slice(0, j), { w: w || (kind === 'load' ? w : null), r, done: false, drop: true, add: true, ...(x === 'drop' ? {} : { how: x }) }, ...sets.slice(j)];
}
/** A number typed into set i. Correcting a ticked weight also corrects the open sets that copied it, but none changed by hand. */
export function typed(sets: SetRow[], i: number, p: Partial<SetRow>): SetRow[] {
  const x = sets[i], next: SetRow = { ...x, ...p, ...('w' in p && x.from === undefined ? { from: x.w } : {}) };
  const follow = 'w' in p && isWork(x) && (x.done || !!p.done);
  return sets.map((r, j) => (j === i ? next : follow && j > i && isWork(r) && !r.done && r.from === undefined && r.w === x.w ? { ...r, w: next.w } : r));
}
/** The next set to add by hand copies the last working set, never a drop or a warm-up. */
export const nextSet = (sets: SetRow[], lo: number): SetRow => { const l = sets.filter(isWork).at(-1); return { w: l?.w ?? null, r: l?.r ?? lo, done: false }; };
export const isWork = (s: SetRow) => !s.warm && !s.drop;
export const working = (l: LoggedEx) => l.sets.filter(s => s.done && !s.warm && !s.drop && (s.r ?? 0) > 0);
export function doneSets(sessions: Session[], from: number, to = Infinity): SetsByEx {
  const out: SetsByEx = {};
  for (const s of sessions) if (s.start > from && s.start <= to) for (const i of s.items) { const n = working(i).length; if (n) out[i.ex] = (out[i.ex] ?? 0) + n; }
  return out;
}
type Last = { at: number; sets: SetRow[] };
const seen = new WeakMap<Session[], Map<string, Last>>();
/** Looked up on every key, so the whole log is read once and not once per lift. */
export function lastTime(sessions: Session[], ex: string): Last | null {
  let m = seen.get(sessions);
  if (!m) { m = new Map(); for (const s of sessions) for (const i of s.items) { const was = m.get(i.ex); if (was && was.at >= s.start) continue; const w = working(i); if (w.length) m.set(i.ex, { at: s.start, sets: w }); } seen.set(sessions, m); }
  return m.get(ex) ?? null;
}
type Past = Last & { lo: number; hi: number };
const log = new WeakMap<Session[], Map<string, Past[]>>();
/** Last time in about these reps. A lift done heavy on one day and light on another has a last time for each. `far` when it was never done in this range. */
export function lastFor(sessions: Session[], ex: string, lo: number, hi: number, kind: Kind): (Last & { far?: true; before?: SetRow[] }) | null {
  let m = log.get(sessions);
  if (!m) { m = new Map(); for (const s of sessions) for (const i of s.items) { const w = working(i); if (w.length) { const p = { at: s.start, sets: w, lo: i.lo, hi: i.hi }, l = m.get(i.ex); if (l) l.push(p); else m.set(i.ex, [p]); } } for (const l of m.values()) l.sort((a, b) => b.at - a.at); log.set(sessions, m); }
  const all = m.get(ex); if (!all) return null;
  if (kind === 'hold') return all[0];
  const reps = (p: Past) => bestSet(p.sets, kind)?.r ?? 0, fits = (p: Past) => (p.lo === lo && p.hi === hi) || (reps(p) >= lo - 1 && reps(p) <= hi + 2);
  const same = all.find(p => p.lo === lo && p.hi === hi), near = all.find(fits), hit = same && all[0].at - same.at < 28 * DAY_MS ? same : near;
  if (!hit) return { ...all[0], far: true };
  const before = all.slice(all.indexOf(hit) + 1).find(fits); return before ? { ...hit, before: before.sets } : hit;
}
/** Two workouts in a row under the range at this weight or more: a lighter weight, or null. */
export function tooHeavy(now: SetRow[], before: SetRow[] | undefined, lo: number, step: number): number | null {
  const a = bestSet(now, 'load'), b = before && bestSet(before, 'load');
  if (!a?.w || !b?.w || (a.r ?? 0) >= lo || (b.r ?? 0) >= lo || b.w < a.w - 1e-6) return null;
  const w = Math.round(Math.min(a.w - step, Math.floor((a.w * 0.93) / step + 1e-6) * step) * 100) / 100; return w > 0 ? w : null;
}
/** A first weight for a rep range never used before, on the careful side. */
export function carryOver(last: SetRow[], lo: number, step: number): number | null {
  const est = Math.max(...last.map(s => e1rm(s.w ?? 0, s.r ?? 0))), w = Math.floor(est / (1 + Math.min(lo + 2, 20) / 30) / step + 1e-6) * step;
  return w > 0 ? Math.round(w * 100) / 100 : null;
}
export interface Advice { w: number | null; r: number; why: string; up: boolean; /** With lighter back-off sets: which of last time's sets go up. The others stay. */ only?: boolean[] }
/** Double progression: fill the rep range, then add the smallest useful load. */
export function advise(last: SetRow[] | undefined, lo: number, hi: number, kind: Kind, step: number, hold = ''): Advice | null {
  if (!last?.length) return null;
  const unit = kind === 'hold' ? 's' : ' reps';
  const top = last.reduce((m, s) => (kind === 'assist' ? Math.min(m, s.w ?? 0) : Math.max(m, s.w ?? 0)), last[0].w ?? 0);
  const at = last.filter(s => (s.w ?? 0) === top);
  const worst = Math.min(...at.map(s => s.r ?? 0));
  if (hold) return { w: top || null, r: Math.max(1, Math.min(worst, hi)), why: hold, up: false };
  if (at.length === last.length && worst >= hi) {
    // Reps come first without added weight. Nobody gets a plate they did not ask for.
    if (kind === 'body' && !top) return { w: null, r: worst + 1, why: `Every set hit ${worst}. Go for ${worst + 1}, or add weight.`, up: true };
    if (kind === 'assist' && !top) return { w: 0, r: worst + 1, why: 'No help needed any more. Swap to the full lift.', up: true };
    if (kind === 'hold') return { w: top || null, r: worst + 1, why: `Every hold reached ${hi}s. Add a second or move to the next step.`, up: true };
    const go = (x: number) => (Math.abs(top * 4 - Math.round(top * 4)) > 0.01 ? Math.round(x / step) * step : Math.round(x * 100) / 100); // 220.46 lb goes to 225, not 225.46
    if (kind === 'assist') return { w: Math.max(0, go(top - step)), r: lo, why: `Every set hit ${hi}. Take off ${step}.`, up: true };
    return { w: go(top + step), r: lo, why: `Every set hit ${hi}. Add ${step}.`, up: true };
  }
  if (kind === 'load' && top && at.length < last.length && worst >= hi && last.every(s => (s.r ?? 0) >= lo)) return { w: Math.abs(top * 4 - Math.round(top * 4)) > 0.01 ? Math.round((top + step) / step) * step : Math.round((top + step) * 100) / 100, r: lo, why: `Your heaviest ${at.length === 1 ? 'set' : 'sets'} hit ${worst}. Add ${step}.`, up: true, only: last.map(s => (s.w ?? 0) === top) };
  if (worst < lo) return { w: top || null, r: lo, why: `A set fell under ${lo}${unit}. Keep the load.`, up: false };
  return { w: top || null, r: Math.min(hi, worst + 1), why: `Same load. Beat ${worst}${unit}.`, up: false };
}
/** Planned item to blank rows, filled with what to beat so one tap logs the set. */
export function makeRows(item: PlanItem, last: SetRow[] | undefined, a: Advice | null): SetRow[] {
  return Array.from({ length: Math.max(1, item.sets) }, (_, i) => {
    const prev = last?.[Math.min(i, (last?.length ?? 1) - 1)];
    if (a?.up && (!a.only || a.only[Math.min(i, a.only.length - 1)])) return { w: a.w, r: a.r, done: false };
    return { w: prev?.w ?? null, r: prev?.r ?? item.lo, done: false };
  });
}
/** Up to three lighter sets on the way to the working weight, in the unit on screen. */
export function ramp(w: number, step: number, floor: number): { w: number; r: number }[] {
  const out: { w: number; r: number }[] = [];
  for (const [p, r] of [[0.5, 6], [0.7, 3], [0.85, 1]]) { const x = Math.max(floor, Math.round((w * p) / step) * step); if (x > 0 && x < w && x > (out.at(-1)?.w ?? 0)) out.push({ w: Math.round(x * 100) / 100, r }); }
  return out;
}
const PLATES = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] }, BAR = { kg: 20, lb: 45 };
/** What goes on each side of a normal bar. */
export function plates(w: number, unit: 'kg' | 'lb'): { side: number[]; left: number } | null {
  let x = (w - BAR[unit]) / 2; if (x < 0 || w > 600) return null;
  const side: number[] = [];
  for (const p of PLATES[unit]) while (x >= p - 1e-9) { side.push(p); x -= p; }
  return { side, left: Math.round(x * 100) / 100 };
}
/** Higher is better. Help on an assisted lift counts against it. */
const loadOf = (s: SetRow, kind: Kind) => (kind === 'assist' ? -(s.w ?? 0) : s.w ?? 0);
/** The heaviest set, then the one with the most reps. */
export const bestSet = (sets: SetRow[], kind: Kind): SetRow | null => sets.reduce<SetRow | null>((a, s) => { const d = a ? loadOf(s, kind) - loadOf(a, kind) : 1; return d > 1e-6 || (d > -1e-6 && (s.r ?? 0) > (a!.r ?? 0)) ? s : a; }, null);
export type Measure = 'e1rm' | 'load' | 'help' | 'reps';
/** One number per workout for a lift: estimated 1RM, added weight, help used, or best reps or seconds. */
export function trend(sessions: Session[], ex: string, kind: Kind): { what: Measure; data: { at: number; v: number }[] } {
  const all = sessions.map(s => ({ at: s.start, sets: s.items.filter(i => i.ex === ex).flatMap(working) })).filter(x => x.sets.length).sort((a, b) => a.at - b.at);
  const what: Measure = kind === 'load' ? 'e1rm' : kind === 'assist' ? 'help' : all.filter(x => x.sets.some(s => s.w)).length * 2 >= Math.max(1, all.length) ? 'load' : 'reps';
  const v = (s: SetRow) => (what === 'e1rm' ? e1rm(s.w ?? 0, s.r ?? 0) : what === 'reps' ? s.r ?? 0 : s.w ?? 0);
  // One weighted day does not hide months of reps, and its few reps are not a step back.
  const use = what === 'reps' ? all.map(x => ({ ...x, sets: x.sets.filter(s => !s.w) })).filter(x => x.sets.length) : all;
  return { what, data: use.map(x => ({ at: x.at, v: (what === 'help' ? Math.min : Math.max)(...x.sets.map(v)) })) };
}
/** Lifts that beat everything logged before this workout. A first time is not a record. */
export function records(s: Session, sessions: Session[], kindOf: (ex: string) => Kind | undefined): { ex: string; set: SetRow; kind: Kind }[] {
  const before = sessions.filter(x => x.id !== s.id && x.start < s.start), of = (l: Session[], ex: string) => l.flatMap(x => x.items.filter(i => i.ex === ex).flatMap(working));
  return [...new Set(s.items.map(i => i.ex))].flatMap(ex => {
    const kind = kindOf(ex), now = of([s], ex), old = of(before, ex); if (!kind || !now.length || !old.length) return [];
    // Heavier than ever, or more reps at the heaviest weight so far.
    const a = bestSet(now, kind)!; if (bestSet([...old, a], kind) === a) return [{ ex, set: a, kind }];
    if (kind !== 'load') return [];
    const est = (x: SetRow) => e1rm(x.w ?? 0, x.r ?? 0), b = now.reduce((m, x) => (est(x) > est(m) ? x : m));
    return est(b) > Math.max(...old.map(est)) + 1e-6 ? [{ ex, set: b, kind }] : [];
  });
}
/** Rep formulas get unreliable past 20 reps, so more than that adds nothing. */
export const e1rm = (w: number, r: number) => (r <= 1 ? w : w * (1 + Math.min(r, 20) / 30));
export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.round(sec)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
}
/** "25" = 25 min, "25:30" = mm:ss, "1:02:03" = h:mm:ss */
export function parseTime(t: string): number | null {
  if (!/^\d{1,4}(:\d{1,2}){0,2}$/.test(t.trim())) return null;
  const p = t.trim().split(':').map(Number);
  if (p.slice(1).some(x => x > 59)) return null;
  const s = p.length === 1 ? p[0] * 60 : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 3600 + p[1] * 60 + p[2];
  return s > 0 && s <= BOUNDS.runSec ? s : null;
}
