import { dayGroups, DAY_NAME, SPLIT_BY_ID, STARTERS, type Split } from '../data/splits';
import { GROUPS, type GroupId } from '../data/muscles';
import { DAY_MS, doneSets, type Session } from './log';
import { EMPTY_LIB, getCredits, getEx, groupCredit, patternOf, repsFor, volumeOf, type Lib, type SetsByEx } from './volume';

export interface PlanItem { ex: string; sets: number; lo: number; hi: number; /** Done back to back with the next lift. */ link?: boolean }
export interface PlanDay { type: string; name: string; items: PlanItem[] }
export interface Plan { /** Days done before their turn. They are passed over once when it comes. */ early?: number[];
  name: string; splitId: string; days: PlanDay[]; next: number;
  /** The split's days and names as they were when this was built, so an edited split is not mistaken for this one. */ made?: string;
  /** Weekly sets this plan is trying to hit. Survives split switches so rounding never piles up. */
  targets: SetsByEx;
  reps: Record<string, [number, number]>;
}
export const isRest = (d: PlanDay) => d.type === '-';
export const LIMITS = { sets: 20, days: 28, items: 30 };

export function weeklySets(plan: Pick<Plan, 'days'>): SetsByEx {
  const out: SetsByEx = {};
  const len = Math.max(1, plan.days.length);
  for (const d of plan.days) for (const i of d.items) out[i.ex] = (out[i.ex] ?? 0) + (i.sets * 7) / len;
  return out;
}

/** 2 = belongs here, 1 = fine here, 0 = does not fit this day. */
export function fit(ex: string, day: string, lib: Lib = EMPTY_LIB): number {
  if (day === '-') return 0;
  if (day === 'F') return 2;
  const e = getEx(ex, lib);
  if (!e) return 1;
  const own = dayGroups(day);
  if (own) {
    const c = getCredits(ex, lib), all = GROUPS.map(g => [g.id, groupCredit(c, g.id)] as const), top = Math.max(0, ...all.map(x => x[1]));
    const main = all.filter(x => x[1] && x[1] === top), hit = main.filter(x => own.includes(x[0])).length;
    // Most of what the lift is for has to be on this day.
    return hit * 2 > main.length ? 2 : hit ? 1 : 0;
  }
  const [best, ok = ''] = patternOf(e).days.split('/');
  return best.includes(day) ? 2 : ok.includes(day) ? 1 : 0;
}

/** No muscle may move by more than this many sets a week when a split changes. */
export const MARGIN = 1;
/** Biggest change for any muscle, in sets a week. */
export const worst = (targets: SetsByEx, plan: Pick<Plan, 'days'>, lib: Lib = EMPTY_LIB): number => compare(targets, weeklySets(plan), lib).reduce((m, r) => Math.max(m, Math.abs(r.diff)), 0);

/** Moves weekly sets to another rotation. No muscle ends up more than MARGIN from the numbers the plan aims for, nor
 *  from what the plan being replaced really gave. If whole sets cannot do that in one round, the rotation is written
 *  out twice or more, up to 28 days, so the odd sets can alternate between rounds. */
export function buildPlan(targets: SetsByEx, split: Pick<Split, 'id' | 'name' | 'days' | 'names'>, reps: Plan['reps'] = {}, lib: Lib = EMPTY_LIB, old: Pick<Plan, 'days'> | null = null): Plan {
  const now = old && weeklySets(old);
  // Someone who does single sets often should not get double sets half as often.
  const single = new Set(old ? Object.keys(targets).filter(ex => { const x = old.days.flatMap(d => d.items.filter(i => i.ex === ex)); return x.length > 0 && x.reduce((a, i) => a + i.sets, 0) / x.length < 1.5; }) : []);
  const aims = [targets];
  if (now) aims.push(Object.fromEntries(Object.keys(targets).map(ex => [ex, now[ex] ? (targets[ex] + now[ex]) / 2 : targets[ex]])));
  let best: Plan | null = null, off = Infinity;
  for (let k = 1; k === 1 || (split.days.length && off > MARGIN + 1e-9 && split.days.length * k <= LIMITS.days); k++) for (const aim of aims) {
    const p = build(aim, split, k, reps, lib, single), o = Math.max(worst(targets, p, lib), now ? worst(now, p, lib) : 0);
    if (o < off - 1e-9 && (off > MARGIN + 1e-9)) { best = p; off = o; }
  }
  return { ...best!, targets: { ...targets } };
}
/** Spread weekly sets over a rotation, keeping weekly volume per muscle as close as whole sets allow. */
function build(targets: SetsByEx, split: Pick<Split, 'id' | 'name' | 'days' | 'names'>, rounds: number, reps: Plan['reps'], lib: Lib, single: Set<string>): Plan {
  // A one-day rotation would force every lift in daily. Repeating it leaves room to spread the sets.
  let cycle = Array.from({ length: rounds }, () => split.days).flat();
  while (cycle.length && cycle.length < 6) cycle = [...cycle, ...split.days];
  const len = cycle.length;
  const label = (t: string, i: number) => split.names?.[i % split.days.length] || DAY_NAME[t] || (dayGroups(t) ?? []).slice(0, 2).map(g => GROUPS.find(x => x.id === g)?.name ?? '').filter(Boolean).join(' and ') || 'Day';
  const names: Record<string, number> = {};
  const count: Record<string, number> = {};
  cycle.forEach((t, i) => (count[label(t, i)] = (count[label(t, i)] ?? 0) + 1));
  const days: PlanDay[] = cycle.map((t, i) => {
    const base = label(t, i), n = (names[base] = (names[base] ?? 0) + 1);
    return { type: t, name: t !== '-' && count[base] > 1 ? `${base} ${count[base] > 26 ? n : String.fromCharCode(64 + n)}` : base, items: [] };
  });
  const training = days.map((d, i) => ({ d, i })).filter(x => !isRest(x.d));
  const exs = Object.keys(targets).filter(e => targets[e] > 0 && getEx(e, lib));
  if (!training.length || !exs.length) return { name: split.name, splitId: split.id, days, next: 0, targets: { ...targets }, reps };

  // 1. Whole sets per rotation, corrected until no single change brings the muscles closer to target.
  const ideal = exs.map(e => (targets[e] * len) / 7);
  const n = ideal.map(x => Math.max(1, Math.round(x)));
  const gc = exs.map(e => GROUPS.map(g => groupCredit(getCredits(e, lib), g.id)));
  // Cost = squared error per muscle plus a small pull toward each lift's own number. Changes are updated, not recomputed.
  const dot = gc.map(a => gc.map(b => a.reduce((t, x, g) => t + x * b[g], 0)));
  const slope = exs.map((_, i) => exs.reduce((t, _e, j) => t + (n[j] - ideal[j]) * dot[i][j], 0));
  const cost = (i: number, d: number) => 2 * d * slope[i] + dot[i][i] + 0.35 * (2 * d * (n[i] - ideal[i]) + 1);
  const apply = (i: number, d: number) => { n[i] += d; for (let j = 0; j < exs.length; j++) slope[j] += d * dot[i][j]; };
  for (let guard = 0; guard < 400; guard++) {
    let best = -1e-6, bi = -1, bd = 0, bj = -1;
    for (let i = 0; i < exs.length; i++) for (const d of [-1, 1]) {
      if (n[i] + d < 1) continue;
      const c = cost(i, d);
      if (c < best) { best = c; bi = i; bd = d; bj = -1; }
      // Trade one set between two lifts.
      for (let j = 0; j < exs.length; j++) {
        if (j === i || n[j] - d < 1) continue;
        const c2 = c + cost(j, -d) - 2 * dot[i][j];
        if (c2 < best) { best = c2; bi = i; bd = d; bj = j; }
      }
    }
    if (bi < 0) break;
    apply(bi, bd);
    if (bj >= 0) apply(bj, -bd);
  }

  // 2. Place them: right kind of day first, then the day with the least work for those muscles.
  const load = days.map(() => ({ total: 0, g: {} as Partial<Record<GroupId, number>> }));
  const order = exs.map((_, i) => i).sort((a, b) => n[b] - n[a] || a - b);
  const placed: { day: number; ex: number; sets: number }[] = [];
  for (const i of order) {
    let pool = training.filter(t => fit(exs[i], t.d.type, lib) === 2);
    if (!pool.length) pool = training.filter(t => fit(exs[i], t.d.type, lib) === 1);
    if (!pool.length) pool = training;
    const k = Math.min(pool.length, Math.max(1, single.has(exs[i]) ? n[i] : Math.ceil(n[i] / 2)));
    const mine: number[] = [];
    for (let s = 0; s < k; s++) {
      const sets = Math.floor(n[i] / k) + (s < n[i] % k ? 1 : 0);
      const free = pool.filter(t => !mine.includes(t.i));
      const score = (t: { i: number }) => {
        const l = load[t.i];
        let v = l.total * 0.5;
        GROUPS.forEach((g, gi) => { if (gc[i][gi]) v += (l.g[g.id] ?? 0) * gc[i][gi]; });
        // Keep repeats of one lift apart.
        for (const m of mine) { const gap = Math.abs(m - t.i); const near = Math.max(1, Math.min(gap, len - gap)); v += near === 1 ? 60 : 12 / near; }
        return v;
      };
      const pick = free.reduce((a, b) => (score(b) < score(a) - 1e-9 ? b : a));
      mine.push(pick.i);
      load[pick.i].total += sets;
      GROUPS.forEach((g, gi) => { if (gc[i][gi]) load[pick.i].g[g.id] = (load[pick.i].g[g.id] ?? 0) + sets * gc[i][gi]; });
      placed.push({ day: pick.i, ex: i, sets });
    }
  }
  for (const p of placed.sort((a, b) => a.ex - b.ex)) {
    const e = getEx(exs[p.ex], lib)!;
    const [lo, hi] = reps[e.id] ?? repsFor(e);
    days[p.day].items.push({ ex: e.id, sets: p.sets, lo, hi });
  }
  return { name: split.name, splitId: split.id, days, next: nextTraining({ days }, 0), targets: { ...targets }, reps };
}

export type Dose = 'low' | 'mid' | 'high';
export const DOSE: Record<Dose, number> = { low: 0.6, mid: 1, high: 1.35 };
/** A starter's weekly sets for someone who wants fewer hard sets, or more. No lift drops under 2 a week. */
export const starterSets = (starterId: string, dose: Dose = 'mid'): SetsByEx => Object.fromEntries((STARTERS.find(x => x.id === starterId) ?? STARTERS[0]).lifts.map(([ex, n]) => [ex, dose === 'mid' ? n : Math.max(2, Math.round(n * DOSE[dose]))]));
export function starterPlan(starterId: string, splitId: string, dose: Dose = 'mid'): Plan {
  return buildPlan(starterSets(starterId, dose), SPLIT_BY_ID[splitId] ?? SPLIT_BY_ID.fb3);
}

/** One rep range for every weighted lift. Bodyweight lifts and holds keep theirs, since their load cannot be chosen as freely. */
export const withReps = (days: PlanDay[], lo: number, hi: number, lib: Lib = EMPTY_LIB): PlanDay[] => days.map(d => ({ ...d, items: d.items.map(x => (getEx(x.ex, lib)?.kind === 'load' ? { ...x, lo, hi } : x)) }));

export interface SwitchRow { group: GroupId; name: string; before: number; after: number; diff: number }
export function compare(before: SetsByEx, after: SetsByEx, lib: Lib = EMPTY_LIB): SwitchRow[] {
  const a = volumeOf(before, lib).groups, b = volumeOf(after, lib).groups;
  return GROUPS.map(g => ({ group: g.id, name: g.name, before: a[g.id], after: b[g.id], diff: b[g.id] - a[g.id] })).filter(r => r.before || r.after);
}
/** Volume per muscle in the hardest session, for spotting overloaded days. */
export function hardestSession(plan: Plan, lib: Lib = EMPTY_LIB): { day: string; name: string; sets: number } | null {
  let best: { day: string; name: string; sets: number } | null = null;
  for (const d of plan.days) {
    const v = volumeOf(Object.fromEntries(d.items.map(i => [i.ex, d.items.filter(x => x.ex === i.ex).reduce((t, x) => t + x.sets, 0)])), lib).groups;
    for (const g of GROUPS) if (!best || v[g.id] > best.sets) best = { day: d.name, name: g.name, sets: v[g.id] };
  }
  return best;
}
/** After an edit, only the lifts whose sets changed move their weekly target. Renaming a day changes nothing. */
export function edited(old: Plan, next: Plan): Plan {
  const a = weeklySets(old), b = weeklySets(next), targets = { ...old.targets };
  for (const ex of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = (b[ex] ?? 0) - (a[ex] ?? 0);
    if (Math.abs(d) < 1e-9) continue;
    if (!b[ex]) delete targets[ex]; else targets[ex] = Math.max(0.25, (targets[ex] ?? a[ex] ?? 0) + d);
  }
  // One rep range is kept per lift. The one just changed counts, even if the same lift sits on another day too.
  const reps = { ...retarget(next).reps, ...Object.fromEntries(Object.keys(b).filter(ex => old.reps[ex] && a[ex]).map(ex => [ex, old.reps[ex]])) };
  next.days.forEach((d, i) => { const o = old.days[i]; if (o && o !== d) d.items.forEach(x => { const was = o.items.filter(y => y.ex === x.ex); if (was.length && !was.some(y => y.lo === x.lo && y.hi === x.hi)) reps[x.ex] = [x.lo, x.hi]; }); });
  return { ...next, targets, reps };
}
/** Use the plan as written as its own target. For plans that were typed in or imported. */
export const retarget = (p: Plan): Plan => ({ ...p, targets: weeklySets(p), reps: { ...p.reps, ...Object.fromEntries(p.days.flatMap(d => d.items.map(i => [i.ex, [i.lo, i.hi] as [number, number]]))) } });

export function nextTraining(p: Pick<Plan, 'days'>, from: number): number {
  const find = (ok: (d: PlanDay) => boolean) => { for (let k = 0; k < p.days.length; k++) { const i = (from + k) % p.days.length; if (ok(p.days[i])) return i; } return -1; };
  // A day without lifts cannot be started, so it is only next when there is nothing else.
  const full = find(d => !isRest(d) && d.items.length > 0);
  return full >= 0 ? full : Math.max(0, find(d => !isRest(d)));
}

/** The rotation is a queue. Doing a later day first keeps the waiting day next. `lately`: that day was also done within the last rotation, so this may be a repeat. */
export function advance(p: Plan, day: number, lately = true): Plan {
  if (day !== p.next) {
    const n = p.days.length, ahead = (day - p.next + n) % n, behind = (p.next - day + n) % n;
    return (ahead <= behind || !lately) && !p.early?.includes(day) ? { ...p, early: [...(p.early ?? []), day] } : p;
  }
  let next = nextTraining(p, day + 1); const early = [...(p.early ?? [])];
  for (let k = 0; k < p.days.length && early.includes(next); k++) { early.splice(early.indexOf(next), 1); next = nextTraining(p, next + 1); }
  const { early: _, ...rest } = p; return { ...rest, next, ...(early.length ? { early } : {}) };
}
/** Weekly sets per lift from what was really done in the last eight weeks of training, for people who bring their history. */
export function fromLog(sessions: Session[]): SetsByEx {
  const end = sessions.reduce((m, s) => Math.max(m, s.start), 0), from = end - 56 * DAY_MS, use = sessions.filter(s => s.start > from), span = end - use.reduce((m, s) => Math.min(m, s.start), end),
    // From the first to the last workout is one gap short: three weekly workouts are three weeks, not two.
    weeks = Math.min(8, Math.max(1, (span * use.length) / Math.max(1, use.length - 1) / (7 * DAY_MS)));
  return use.length < 3 ? {} : Object.fromEntries(Object.entries(doneSets(use, 0)).map(([ex, n]) => [ex, Math.round((n / weeks) * 2) / 2] as const).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]).slice(0, 40));
}
/** What a new split starts from: the current plan, then the log, then a balanced starter. */
export const baseSets = (plan: Plan | null, sessions: Session[]): { sets: SetsByEx; from: 'plan' | 'log' | 'starter' } => {
  if (plan && Object.values(plan.targets).some(n => n > 0)) return { sets: plan.targets, from: 'plan' };
  const l = fromLog(sessions); return Object.keys(l).length >= 4 ? { sets: l, from: 'log' } : { sets: Object.fromEntries(STARTERS[0].lifts), from: 'starter' };
};
