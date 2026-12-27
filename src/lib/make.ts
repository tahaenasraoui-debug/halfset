import { GROUPS, type GroupId } from '../data/muscles';
import { SPLITS, SPLIT_BY_ID, STARTERS, type Split } from '../data/splits';
import { isWork, type Session } from './log';
import { buildPlan, DOSE, isRest, nextTraining, retarget, starterPlan, weeklySets, type Dose, type Plan, type PlanItem } from './plan';
import { EMPTY_LIB, getCredits, getEx, groupCredit, patternOf, volumeOf, type Lib, type SetsByEx } from './volume';

/** What someone asks for. `min` is the longest session in minutes, 0 for no limit. */
export interface Wish { gear: string; split: string; dose: Dose; min: number; more: GroupId[]; skip: GroupId[] }
export const TIMES = [30, 45, 60, 75, 90], MOST = 3;

/** Second and third choices per muscle, for when it gets extra work or lost its usual lift: gym | free weights | bodyweight | home. */
const EXTRA: Record<GroupId, string> = {
  chest: 'cable-fly machine-chest-press | dumbbell-fly barbell-bench-press | ring-fly deficit-push-up | dumbbell-fly deficit-push-up',
  fdelt: 'cable-front-raise | dumbbell-front-raise | elevated-pike-push-up | dumbbell-front-raise',
  sdelt: 'machine-lateral-raise | lean-away-lateral-raise | isometric-lateral-raise | lean-away-lateral-raise',
  rdelt: 'cable-rear-delt-fly face-pull | rear-delt-row | band-pull-apart | rear-delt-row',
  lats: 'cable-pullover seated-cable-row | dumbbell-pullover chin-up | front-lever-raise neutral-grip-pull-up | kroc-row',
  upback: 'wide-grip-cable-row cable-kelso-shrug | barbell-row bench-kelso-shrug | scapular-row inverted-row | helms-row',
  traps: 'machine-shrug | barbell-shrug | handstand-shrug | dumbbell-shrug',
  biceps: 'bayesian-curl | barbell-curl dumbbell-preacher-curl | pelican-curl | incline-dumbbell-curl concentration-curl',
  brach: 'rope-hammer-curl reverse-curl | preacher-hammer-curl reverse-curl | | incline-hammer-curl dumbbell-reverse-curl',
  triceps: 'cable-pushdown katana-extension | dumbbell-overhead-extension close-grip-bench-press | diamond-push-up triceps-dip | dumbbell-skullcrusher diamond-push-up',
  forearms: 'cable-wrist-curl cable-wrist-extension | barbell-wrist-curl reverse-wrist-curl | dead-hang towel-hang | dumbbell-wrist-curl dumbbell-wrist-extension',
  quads: 'leg-press bulgarian-split-squat | front-squat reverse-lunge | sissy-squat shrimp-squat | reverse-lunge sissy-squat',
  hams: 'lying-leg-curl romanian-deadlift | sliding-leg-curl single-leg-romanian-deadlift | sliding-leg-curl glute-ham-raise | single-leg-romanian-deadlift',
  glutes: 'machine-hip-thrust hip-abduction-machine | barbell-hip-thrust walking-lunge | side-lying-hip-raise frog-pump | single-leg-hip-thrust side-lying-hip-raise',
  adductors: 'cable-hip-adduction | copenhagen-plank | copenhagen-plank cossack-squat | copenhagen-plank',
  calves: 'seated-calf-raise leg-press-calf-raise | smith-calf-raise | single-leg-calf-raise | single-leg-calf-raise',
  abs: 'hanging-leg-raise cable-woodchop | hanging-leg-raise side-plank | dragon-flag side-plank | side-plank hollow-hold',
  erectors: 'back-extension machine-back-extension | good-morning jefferson-curl | | jefferson-curl',
  neck: 'neck-curl neck-extension | neck-curl neck-extension | neck-curl neck-extension | neck-curl neck-extension',
  small: 'cable-external-rotation tibialis-raise | side-lying-external-rotation tibialis-raise | push-up-plus tibialis-raise | side-lying-external-rotation tibialis-raise',
};
const SIDE: Record<string, number> = { gym: 0, min: 0, free: 1, cali: 2, home: 3 };
export const extrasFor = (g: GroupId, gear: string): string[] => EXTRA[g].split('|')[SIDE[gear] ?? 0].trim().split(' ').filter(Boolean);
const baseOf = (gear: string) => (STARTERS.find(x => x.id === gear) ?? STARTERS[0]).lifts;
/** Whether this equipment has a lift that is really for this muscle. */
export const canGrow = (g: GroupId, gear: string): boolean => extrasFor(g, gear).length > 0 || baseOf(gear).some(([ex]) => groupCredit(getCredits(ex), g) === 1);

/** Minutes for one set with its rest, and for getting a lift ready. Heavy lifts need more of both. */
const cost = (ex: string, lib: Lib) => { const e = getEx(ex, lib), big = !!e && !!patternOf(e).big && e.kind !== 'hold'; return { set: big ? 2.7 : 2.1, ready: big ? 2.5 : 1.2 }; };
export function minutes(items: Pick<PlanItem, 'ex' | 'sets' | 'link'>[], lib: Lib = EMPTY_LIB, pace = 1): number {
  // In a superset the second lift is done during the rest of the first.
  const t = items.reduce((a, x, i) => { const c = cost(x.ex, lib); return a + c.ready + x.sets * c.set * (items[i - 1]?.link ? 0.45 : 1); }, items.length ? 3 : 0);
  return t * pace;
}
const paces = new WeakMap<Session[], number>();
/** How long this person really takes compared with the guess above, from their last workouts. */
export function paceOf(sessions: Session[], lib: Lib = EMPTY_LIB): number {
  const known = paces.get(sessions); if (known) return known;
  const r = sessions.filter(s => s.end).sort((a, b) => b.start - a.start).slice(0, 8).flatMap(s => {
    const items = s.items.map(l => ({ ex: l.ex, link: l.link, sets: l.sets.filter(isWork).length })).filter(x => x.sets), n = items.reduce((a, x) => a + x.sets, 0), m = (s.end! - s.start) / 60000;
    return n >= 6 && m >= 8 && m < 240 ? [m / minutes(items, lib)] : [];
  }).sort((a, b) => a - b);
  const p = r.length < 3 ? 1 : Math.min(1.8, Math.max(0.5, r[Math.floor(r.length / 2)])); paces.set(sessions, p); return p;
}
/** Rounded the way people say it. */
export const about = (min: number) => Math.max(5, Math.round(min / 5) * 5);

/** Weekly sets each muscle should get. */
export function goals(w: Wish): Record<GroupId, number> {
  const v = volumeOf(Object.fromEntries(baseOf(w.gear))).groups;
  for (const g of GROUPS) v[g.id] = w.skip.includes(g.id) ? 0 : w.more.includes(g.id) ? Math.max(v[g.id] * 1.5, v[g.id] + 4) * DOSE[w.dose] : v[g.id] * DOSE[w.dose];
  return v;
}
/** What one more set is worth: muscles far from their goal count most, ones past it count against. */
const worth = (c: number[], have: number[], goal: number[], k: number) => { let t = 0; for (let g = 0; g < c.length; g++) if (c[g]) t += c[g] * (goal[g] ? Math.max(-0.4, 1 - (have[g] + (k * c[g]) / 2) / goal[g]) : -0.05); return t; };
const ids = GROUPS.map(g => g.id), creditRow = (ex: string, lib: Lib) => ids.map(g => groupCredit(getCredits(ex, lib), g));

/** Picks lifts and weekly sets for a wish, the most useful per minute first, until the goals or the time are reached. */
export function compose(w: Wish, lib: Lib = EMPTY_LIB, pace = 1): SetsByEx {
  const split = SPLIT_BY_ID[w.split] ?? SPLIT_BY_ID.fb3, days = split.days.filter(d => d !== '-').length * 7 / split.days.length, base = baseOf(w.gear), want = goals(w), goal = ids.map(g => want[g]);
  const row = new Map<string, number[]>(), of = (ex: string) => row.get(ex) ?? row.set(ex, creditRow(ex, lib)).get(ex)!, main = (ex: string, g: GroupId) => of(ex)[ids.indexOf(g)] === 1;
  const fine = (ex: string) => !!getEx(ex, lib) && !w.skip.some(g => main(ex, g)), pool = new Map<string, number>();
  for (const [ex, n] of base) if (fine(ex)) pool.set(ex, Math.max(2, Math.round(n * DOSE[w.dose] * (w.more.some(g => main(ex, g)) ? 1.5 : 1))));
  // A muscle that gets more work also gets another lift, and so does one that lost too much of its usual work.
  ids.forEach((g, i) => { if (!want[g]) return; const could = () => [...pool].reduce((a, [ex, n]) => a + n * of(ex)[i], 0); extrasFor(g, w.gear).filter(ex => !pool.has(ex) && fine(ex)).forEach((ex, k) => { if (could() < want[g] * 0.85 || (!k && w.more.includes(g))) pool.set(ex, Math.max(2, Math.round(4 * DOSE[w.dose]))); }); });
  const have = goal.map(() => 0), n = new Map<string, number>(); let left = w.min ? days * (w.min / pace - 3) : Infinity;
  for (let guard = 0; guard < 400; guard++) {
    let best = '', top = 0, k = 0, price = 0;
    for (const [ex, cap] of pool) {
      const now = n.get(ex) ?? 0, add = now ? 1 : 2; if (now + add > cap) continue;
      const c = cost(ex, lib), t = add * c.set + (now % 2 === 0 ? c.ready : 0); if (t > left) continue;
      const v = worth(of(ex), have, goal, add); if (v > 0.08 && v * add / t > top) { top = v * add / t; best = ex; k = add; price = t; }
    }
    if (!best) break;
    n.set(best, (n.get(best) ?? 0) + k); left -= price; of(best).forEach((c, g) => { have[g] += k * c; });
  }
  // Heavy lifts first, and among equals the ones for what was asked for.
  const place = (ex: string) => (getEx(ex, lib) && patternOf(getEx(ex, lib)!).big ? 0 : 2) + (w.more.some(g => main(ex, g)) ? 0 : 1), at = [...pool.keys()];
  return Object.fromEntries([...n].sort(([a], [b]) => place(a) - place(b) || at.indexOf(a) - at.indexOf(b)));
}

/** A whole program: lifts, sets and days, with no day longer than asked. Without wishes it is the starter, picked by hand. */
export function makePlan(w: Wish, lib: Lib = EMPTY_LIB, pace = 1): Plan {
  if (!w.more.length && !w.skip.length) { const p = starterPlan(w.gear, w.split, w.dose); if (!w.min || span(p, lib, pace)[1] <= w.min + 0.5) return p; }
  const split: Split = SPLIT_BY_ID[w.split] ?? SPLIT_BY_ID.fb3, sets = compose(w, lib, pace), p = buildPlan(sets, split, {}, lib), want = goals(w), goal = ids.map(g => want[g]), week = 7 / p.days.length;
  if (!w.min) return { ...p, targets: weeklySets(p) };
  const have = ids.map(g => volumeOf(weeklySets(p), lib).groups[g]), rows = new Map(Object.keys(sets).map(ex => [ex, creditRow(ex, lib)])), days = p.days.map(d => ({ ...d, items: d.items.map(x => ({ ...x })) })), fits = (items: PlanItem[]) => minutes(items, lib, pace) <= w.min + 0.5;
  const move = (x: PlanItem, by: number) => { x.sets += by; rows.get(x.ex)!.forEach((c, g) => { have[g] += by * c * week; }); };
  for (const d of days) {
    if (isRest(d)) continue;
    // Too long: the set that is missed least goes first. A lift left with one set gives up its setup time as well.
    while (d.items.length > 1 && !fits(d.items)) { const low = d.items.reduce((a, x) => { const v = (y: PlanItem) => { const c = cost(y.ex, lib); return worth(rows.get(y.ex)!, have, goal, -week) / (c.set + (y.sets === 1 ? c.ready : 0)); }; return v(x) < v(a) ? x : a; }); move(low, -1); if (!low.sets) d.items = d.items.filter(x => x !== low); }
    // Room left over goes to whatever is still short.
    for (let guard = 0; guard < 30; guard++) {
      const can = d.items.filter(x => x.sets < 4 && worth(rows.get(x.ex)!, have, goal, week) > 0.12 && fits(d.items.map(y => (y === x ? { ...y, sets: y.sets + 1 } : y)))); if (!can.length) break;
      move(can.reduce((a, x) => (worth(rows.get(x.ex)!, have, goal, week) > worth(rows.get(a.ex)!, have, goal, week) ? x : a)), 1);
    }
  }
  const out = retarget({ ...p, days }); return { ...out, next: nextTraining(out, 0) };
}
/** Shortest and longest training day in minutes. */
export function span(p: Pick<Plan, 'days'>, lib: Lib = EMPTY_LIB, pace = 1): [number, number] {
  const m = p.days.filter(d => !isRest(d) && d.items.length).map(d => minutes(d.items, lib, pace)); return m.length ? [Math.min(...m), Math.max(...m)] : [0, 0];
}
const USUAL: Record<number, string> = { 2: 'fb2', 3: 'fb3', 4: 'ul4', 5: 'pplul', 6: 'ppl6' };
/** Splits for a number of days a week, the usual one first. */
export function splitsFor(n: number): Split[] {
  const off = (s: Split) => Math.abs((s.days.filter(d => d !== '-').length * 7) / s.days.length - n), rank = (s: Split) => (s.id === USUAL[n] ? -1 : Math.round(off(s) * 10) + (s.common ? 0 : 0.5));
  return SPLITS.filter(s => off(s) <= 0.5).sort((a, b) => rank(a) - rank(b));
}
export const PLAIN: Wish = { gear: 'gym', split: 'fb3', dose: 'mid', min: 0, more: [], skip: [] };
/** Reads saved wishes back, leaving out anything this version does not know. */
export function wishFrom(raw: string | null): Wish {
  try {
    const x = JSON.parse(raw ?? 'null') as Partial<Wish> | null, list = (v: unknown, most: number) => (Array.isArray(v) ? [...new Set(v)].filter(g => ids.includes(g as GroupId)).slice(0, most) as GroupId[] : []); if (!x || typeof x !== 'object') return PLAIN;
    const more = list(x.more, MOST); return { gear: STARTERS.some(s => s.id === x.gear) ? x.gear! : 'gym', split: typeof x.split === 'string' && Object.prototype.hasOwnProperty.call(SPLIT_BY_ID, x.split) ? x.split : 'fb3', dose: x.dose === 'low' || x.dose === 'high' ? x.dose : 'mid', min: TIMES.includes(x.min!) ? x.min! : 0, more, skip: list(x.skip, 8).filter(g => !more.includes(g)) };
  } catch { return PLAIN; }
}
