import { LADDERS } from '../data/exercises';
import { MUSCLES, type Muscle } from '../data/muscles';
import { aimsAt, dayKey, onTarget, type Aims, type Eat } from './food';
import { DAY_MS, isWork, working, type Run, type Session } from './log';
import { hours, perDay, type Night } from './sleep';
import { volumeOf, type Lib } from './volume';
import type { Tree } from './store';

const WEEK = 7 * DAY_MS;
/** What built up over months, 0 to 1. It only fades slowly. `now` is the last weeks, so a bad week dims the glow and takes nothing away. */
export interface Part { built: number; now: number }
export interface Growth { muscles: Partial<Record<Muscle, number>>; /** Weeks with real work for each muscle. */ weeks: Partial<Record<Muscle, number>>; body: Part; lungs: Part; brain: Part; stomach: Part; steps: number }
/** One big session changes nothing you can see. Half a year of steady weeks does most of it, and a muscle never loses more than 40 percent of its best. */
const memo = new WeakMap<Session[], { lib: Lib; week: number; out: Pick<Growth, 'muscles' | 'weeks' | 'body'> }>();
export function muscleGrowth(sessions: Session[], lib: Lib, now: number): Pick<Growth, 'muscles' | 'weeks' | 'body'> {
  const week = Math.floor(now / DAY_MS), was = memo.get(sessions); if (was && was.lib === lib && was.week === week) return was.out;
  const N = 156, by: Record<string, number>[] = Array.from({ length: N }, () => ({})); let first = -1;
  for (const s of sessions) { const back = Math.floor((now - s.start) / WEEK), i = N - 1 - back; if (i < 0 || i >= N) continue; if (first < 0 || i < first) first = i; for (const l of s.items) { const n = working(l).length; if (n) by[i][l.ex] = (by[i][l.ex] ?? 0) + n; } }
  const muscles: Growth['muscles'] = {}, weeks: Growth['weeks'] = {}; let glow = 0, all = 0;
  if (first >= 0) {
    const vol = by.slice(first).map(w => volumeOf(w, lib).muscles);
    for (const m of Object.keys(MUSCLES) as Muscle[]) {
      let g = 0, top = 0, idle = 0, n = 0;
      vol.forEach((v, i) => { const x = v[m] ?? 0, last = i === vol.length - 1; if (x >= 3) { g += (1 - g) * (x >= 8 ? 0.05 : 0.032); idle = 0; n++; } else if (x >= 1.5) idle = 0; else if (!last && ++idle > 3) g = Math.max(top * 0.6, g - 0.008); top = Math.max(top, g); });
      if (g > 0) muscles[m] = g; if (n) weeks[m] = n;
    }
    const main: Muscle[] = ['chest_mid', 'lats', 'upback', 'sdelt', 'biceps', 'tri_long', 'quads', 'hams', 'glute_max', 'gastroc', 'abs'], late = vol.slice(-4);
    all = main.reduce((s, m) => s + (muscles[m] ?? 0), 0) / main.length; glow = main.reduce((s, m) => s + Math.min(1, late.reduce((a, v) => a + (v[m] ?? 0), 0) / Math.max(1, late.length) / 6), 0) / main.length;
  }
  const out = { muscles, weeks, body: { built: all, now: glow } }; memo.set(sessions, { lib, week, out }); return out;
}
/** 150 minutes a week is what the WHO advises at an easy pace. */
export const RUN_WEEK = 150;
export function lungs(runs: Run[], now: number): Part & { weeks: number[] } {
  const w: number[] = Array.from({ length: 156 }, () => 0); for (const r of runs) { const i = Math.floor((now - r.at) / WEEK); if (i >= 0 && i < w.length) w[i] += r.sec / 60; }
  let built = 0, top = 0, idle = 0; for (let i = w.length - 1; i >= 0; i--) { const x = Math.min(1, w[i] / RUN_WEEK); if (x >= 0.15) { built += (1 - built) * 0.05 * (0.4 + 0.6 * x); idle = 0; } else if (i > 0 && ++idle > 3) built = Math.max(top * 0.6, built - 0.012); top = Math.max(top, built); }
  return { built, now: w.slice(0, 4).reduce((s, x) => s + Math.min(1, x / RUN_WEEK), 0) / 4, weeks: w.slice(0, 8).reverse() };
}
export const goodNight = (h: number | null, aim: number) => h !== null && h >= aim - 0.5;
export function brain(list: Night[], aims: Aims, now: number): Part & { good: number } {
  const aim = aims.sleep, last = perDay(list, now, 14), by = new Map<string, { h: number; up: number }>(); for (const n of list) { const k = new Date(n.up).toDateString(), x = by.get(k); if (x) x.h += hours(n); else by.set(k, { h: hours(n), up: n.up }); }
  const good = [...by.values()].filter(x => goodNight(x.h, aimsAt(aims, x.up).sleep)).length; return { built: 1 - 0.982 ** good, now: last.reduce<number>((s, h) => s + (h === null ? 0 : Math.min(1, h / Math.max(1, aim - 0.5)) ** 2), 0) / 14, good };
}
const fed = new WeakMap<Eat[], { aims: Aims; day: number; out: Part & { good: number; week: number } }>();
export function stomach(eats: Eat[], aims: Aims, now: number): Part & { good: number; week: number } {
  const today = dayKey(now), was = fed.get(eats); if (was && was.aims === aims && was.day === today) return was.out; if (!aims.kcal && !aims.protein && !aims.was?.length) return { built: 0, now: 0, good: 0, week: 0 };
  const by = new Map<number, Eat[]>(); for (const e of eats) { const k = dayKey(e.at), l = by.get(k); if (l) l.push(e); else by.set(k, [e]); }
  const ok = (k: number) => { const l = by.get(k); return !!l && onTarget(l, aimsAt(aims, l[0].at)) === true; }, days = Array.from({ length: 14 }, (_, i) => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); return dayKey(d.getTime()); });
  let good = 0; for (const k of by.keys()) if (ok(k)) good++; const out = { built: 1 - 0.982 ** good, now: Math.min(1, days.filter(ok).length / 10), good, week: days.slice(0, 7).filter(ok).length }; fed.set(eats, { aims, day: today, out }); return out;
}

/* Skills. A step is done when one logged set reaches its target, and then so is everything before it. */
const best = new WeakMap<Session[], Record<string, number>>();
export function bests(all: Session[]): Record<string, number> { let o = best.get(all); if (!o) { o = {}; for (const s of all) for (const l of s.items) for (const r of working(l)) if (isWork(r)) o[l.ex] = Math.max(o[l.ex] ?? 0, r.r ?? 0); best.set(all, o); } return o; }
export const reached = (steps: { ex: string; target: number }[], b: Record<string, number>) => steps.reduce((m, s, i) => ((b[s.ex] ?? 0) >= s.target ? i + 1 : m), 0);
/** Every different exercise passed. Two paths that share a pull-up count it once. */
export function stepsDone(sessions: Session[], trees: Tree[]): number { const b = bests(sessions), done = new Set<string>(); for (const l of [...LADDERS, ...trees]) for (const s of l.steps.slice(0, reached(l.steps, b))) done.add(s.ex); return done.size; }
export const BANDS: { at: number; name: string; color: string }[] = [
  { at: 1, name: 'White', color: '#F1F1EC' }, { at: 3, name: 'Yellow', color: '#F2C230' }, { at: 6, name: 'Orange', color: '#EC7A2B' }, { at: 9, name: 'Green', color: '#2F9E58' }, { at: 13, name: 'Blue', color: '#2A6FDB' }, { at: 18, name: 'Purple', color: '#7C4BC8' }, { at: 24, name: 'Brown', color: '#7A4A2B' }, { at: 30, name: 'Black', color: '#1D1F21' }, { at: 34, name: 'Red', color: '#D22B2B' },
];
export const bandFor = (steps: number) => BANDS.filter(b => steps >= b.at).length - 1;
export const nextBand = (steps: number) => BANDS.find(b => steps < b.at) ?? null;

/** Everyone starts as a cat. `at` is the average of all parts in use, from 0 to 1. With fewer than three in use the missing ones count as empty, so one part alone ends at seal and two at brown bear. */
export const LEAST = 3;
export const FORMS: { name: string; at: number }[] = [{ name: 'Cat', at: 0 }, { name: 'Dog', at: 0.12 }, { name: 'Seal', at: 0.28 }, { name: 'Black bear', at: 0.46 }, { name: 'Brown bear', at: 0.64 }, { name: 'Polar bear', at: 0.82 }];
/** Skill steps that count as everything. */
export const ALL_STEPS = 30;
export function form(parts: { body: number; steps: number; lungs: number; brain: number; stomach: number }, hide: readonly string[]): { score: number; tier: number; next: number | null } {
  const l = [parts.body, ...(hide.includes('skills') ? [] : [Math.min(1, parts.steps / ALL_STEPS)]), ...(hide.includes('run') ? [] : [parts.lungs]), ...(hide.includes('food') ? [] : [parts.stomach]), ...(hide.includes('sleep') ? [] : [parts.brain])], score = l.reduce((a, b) => a + b, 0) / Math.max(LEAST, l.length), tier = FORMS.filter(f => score >= f.at).length - 1;
  return { score, tier, next: tier + 1 < FORMS.length ? (score - FORMS[tier].at) / (FORMS[tier + 1].at - FORMS[tier].at) : null };
}
