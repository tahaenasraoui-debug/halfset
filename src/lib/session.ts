import { repsFor, getEx, volumeOf, type SetsByEx } from './volume';
import { isWork, advise, bestSet, carryOver, lastFor, makeRows, tooHeavy, type LoggedEx, type Session } from './log';
import { advance, buildPlan, edited, isRest, LIMITS, MARGIN, nextTraining, weeklySets, worst, type Plan, type PlanDay, type PlanItem } from './plan';
import type { Split } from '../data/splits';
import { DAY_MS } from './log';
import { fromUnit, get, set, toUnit, uid, type Offer } from './store';

export function build(item: PlanItem, light = false): LoggedEx {
  const d = get(), e = getEx(item.ex, d.lib), kind = e?.kind ?? 'load', last = lastFor(d.sessions, item.ex, item.lo, item.hi, kind);
  return { ex: item.ex, lo: item.lo, hi: item.hi, ...(item.link ? { link: true } : {}), sets: makeRows(item, last?.sets, adviceFor(item.ex, item.lo, item.hi, kind, light)) };
}
/** Works in the unit on screen, so pounds go up in round pounds. */
export function adviceFor(ex: string, lo: number, hi: number, kind: 'load' | 'body' | 'assist' | 'hold', light = false) {
  const d = get(), last = lastFor(d.sessions, ex, lo, hi, kind);
  const small = ['Dumbbell', 'Cable'].includes(getEx(ex, d.lib)?.equip ?? '');
  const step = d.unit === 'lb' ? 5 : small ? 2 : 2.5;
  const was = last?.sets.map(s => ({ ...s, w: toUnit(s.w, d.unit) }));
  if (last?.far && kind === 'load') { const top = bestSet(was!, kind)!, w = carryOver(was!, lo, step); if (w) return { w: fromUnit(w, d.unit), r: lo, up: true, why: `Last time was ${top.w} ${d.unit} for ${top.r}. For ${lo === hi ? lo : `${lo} to ${hi}`} reps, start around ${w}.` }; }
  if (kind === 'load' && !light && was) { const w = tooHeavy(was, last!.before?.map(s => ({ ...s, w: toUnit(s.w, d.unit) })), lo, step); if (w) return { w: fromUnit(w, d.unit), r: lo, up: true, why: `Under ${lo} reps twice in a row. Go down to ${w} ${d.unit} and build back up.` }; }
  const a = advise(was, lo, hi, kind, step, light ? 'Lighter week. Same weight, fewer sets.' : last && Date.now() - last.at > 21 * DAY_MS ? `${Math.floor((Date.now() - last.at) / (7 * DAY_MS))} weeks since last time. Start where you were, or lighter.` : '');
  return a && { ...a, why: a.why.replace(/(Add|Take off) ([\d.]+)\.$/, `$1 $2 ${d.unit}.`), w: fromUnit(a.w, d.unit) };
}
export function startSession(day: number | null) {
  const d = get();
  if (d.active) return;
  const pd = day !== null ? d.plan?.days[day] : null;
  const light = !!pd && d.light > 0;
  const s: Session = { id: uid(), name: pd?.name ?? 'Free workout', start: Date.now(), ...(pd ? { day: day!, split: d.plan!.splitId } : {}), ...(light ? { light: true } : {}), items: (pd?.items ?? []).filter(i => getEx(i.ex, d.lib)).map(i => build(light ? { ...i, sets: Math.ceil(i.sets / 2) } : i, light)) };
  set({ active: s, lastSet: null });
}
/** The planned day an open workout came from. Gone while another split is in use, back when that split is. */
export const dayOf = (a: Session, plan: Plan | null) => { const d = a.day === undefined ? null : plan?.days[a.day]; return d && d.name === a.name && (!a.split || a.split === plan!.splitId) ? a.day! : null; };
/** A changed day, with the open workout kept in step: a new name still counts as the same day. */
export const editDays = (f: (d: PlanDay, i: number) => PlanDay) => set(s => {
  if (!s.plan) return {};
  const days = s.plan.days.map(f), k = s.active ? dayOf(s.active, s.plan) : null, hit = k !== null && days[k] !== s.plan.days[k];
  return { plan: edited(s.plan, { ...s.plan, days }), ...(hit ? { active: { ...s.active!, name: days[k!].name, planEdited: true } } : {}) };
});
export const swapEverywhere = (from: string, to: string) => editDays(d => (d.items.some(y => y.ex === from) ? { ...d, items: d.items.map(y => (y.ex === from ? { ...y, ...inPlaceOf(y, to) } : y)) } : d));
/** Deletes a home-made lift from the split and from every version kept of it. Logged sets stay. */
export const deleteCustom = (id: string) => set(d => {
  const { [id]: _, ...custom } = d.lib.custom, { [id]: __, ...credits } = d.lib.credits;
  const clean = <P extends Plan | null>(p: P): P => (p && (p.targets[id] !== undefined || p.reps[id] || p.days.some(x => x.items.some(i => i.ex === id))) ? drop(p) as P : p);
  const drop = (p: Plan): Plan => { const n = edited(p, { ...p, days: p.days.map(x => ({ ...x, items: rearrange(x.items, x.items.filter(i => i.ex !== id)) })) }), { [id]: a, ...targets } = n.targets, { [id]: b, ...reps } = n.reps; return { ...n, targets, reps }; };
  return { lib: { custom, credits }, plan: clean(d.plan), undo: clean(d.undo), past: Object.fromEntries(Object.entries(d.past ?? {}).map(([k, p]) => [k, clean(p)])) };
});
/** The split being left is kept twice: as the one to go back to, and as that split's latest version. */
export const replacePlan = (plan: Plan) => set(d => {
  const past = { ...d.past }; if (d.plan) { delete past[d.plan.splitId]; past[d.plan.splitId] = d.plan; for (const k of Object.keys(past).slice(0, -12)) delete past[k]; }
  return { plan, undo: d.plan?.days === plan.days ? d.undo : d.plan, past };
});
/** The plan for a split. A version changed by hand earlier comes back as it was, if it still gives the same weekly sets. */
export function planFor(split: Split, from: SetsByEx): { plan: Plan; mine: boolean; now: boolean } {
  const { plan, past, lib, sessions } = get(), here = plan?.splitId === split.id, old = here ? plan : past[split.id], made = JSON.stringify(split.days.map((d, i) => [d, split.names?.[i] ?? '']));
  // Built from these very days? Plans from before that was noted: the same days, once or more in a row.
  const same = !!old && (old.made ? old.made === made : old.days.length % split.days.length === 0 && old.days.every((d, i) => d.type === split.days[i % split.days.length]));
  if (here && same) return { plan: { ...plan!, name: split.name, made }, mine: true, now: true };
  const fresh = buildPlan(from, split, plan?.reps, lib, plan);
  const again = old && same && plan && Math.max(worst(from, old, lib), worst(weeklySets(plan), old, lib)) <= MARGIN + 1e-9 && Object.keys(from).every(ex => old.targets[ex]) && Object.keys(old.targets).every(ex => from[ex]);
  // Rep ranges changed since then count here too. Ones that were already part of that version stay as they were.
  const range = (ex: string, x: PlanItem): PlanItem => { const now = plan?.reps[ex], was = old?.reps[ex] ?? [x.lo, x.hi]; return now && (now[0] !== was[0] || now[1] !== was[1]) ? { ...x, lo: now[0], hi: now[1] } : x; };
  const p = again ? { ...old, name: split.name, targets: { ...from }, days: old.days.map(d => ({ ...d, items: d.items.map(x => range(x.ex, x)) })), reps: { ...old.reps, ...plan!.reps } } : fresh;
  // Trained in the last day and a half: start with the day that repeats the least of it.
  const last = sessions.reduce<Session | null>((a, s) => (!a || s.start > a.start ? s : a), null);
  let next = nextTraining(p, 0);
  if (last && Date.now() - last.start < 1.5 * DAY_MS) {
    const did = volumeOf(Object.fromEntries(last.items.map(i => [i.ex, i.sets.length])), lib).groups; let low = Infinity;
    p.days.forEach((d, i) => { if (isRest(d) || !d.items.length) return; const v = volumeOf(Object.fromEntries(d.items.map(x => [x.ex, x.sets])), lib).groups, o = Object.keys(v).reduce((a, g) => a + Math.min(v[g as 'chest'], did[g as 'chest']), 0); if (o < low - 1) { low = o; next = i; } });
  }
  const { early: _, ...rest } = p; return { plan: { ...rest, next, made }, mine: !!again, now: false };
}
export const edit = (f: (s: Session) => Session) => set(d => (d.active ? { active: f(d.active) } : {}));
export const editEx = (k: number, f: (l: LoggedEx) => LoggedEx) => edit(s => ({ ...s, items: s.items.map((l, i) => (i === k ? f(l) : l)) }));
/** A superset is two lifts done together, so it only survives a change that keeps them side by side. */
export function rearrange<T extends { link?: boolean }>(old: T[], next: T[]): T[] {
  const pairs = old.flatMap((x, i) => (x.link && old[i + 1] ? [[x, old[i + 1]]] : []));
  return next.map((x, i) => { const on = !!next[i + 1] && pairs.some(([a, b]) => (a === x && b === next[i + 1]) || (b === x && a === next[i + 1])); if (!!x.link === on) return x; const { link: _, ...rest } = x; return (on ? { ...rest, link: true } : rest) as T; });
}
export const shift = <T extends { link?: boolean }>(xs: T[], k: number, by: 1 | -1): T[] => { const a = [...xs]; [a[k], a[k + by]] = [a[k + by], a[k]]; return rearrange(xs, a); };
export const without = <T extends { link?: boolean }>(xs: T[], k: number): T[] => rearrange(xs, xs.filter((_, i) => i !== k));
/** Sets already done stay with the old lift. The rest, and the superset, go to the new one. */
export const swapLift = (k: number, id: string) => edit(s => {
  const old = s.items[k]; if (!old) return s;
  const kept = old.sets.filter(x => x.done), next: LoggedEx = { ...build({ ...inPlaceOf(old, id), sets: Math.max(1, old.sets.length - kept.length) }, !!s.light), ...(old.link ? { link: true } : {}) };
  const items = s.items.map(x => (x.part === old.ex ? { ...x, part: id } : x)); items[k] = next;
  // What was done stays next to it, but never between two lifts of a superset.
  if (kept.length) { const { link: _, ...was } = old; let at = k; if (items[k - 1]?.link) { at = k + 1; while (items[at - 1]?.link && at < items.length) at++; } items.splice(at, 0, { ...was, sets: kept, part: id }); }
  return { ...s, items: items.slice(0, 60) };
});
/** A lift for another one. A rep range set by hand stays, unless one is counted in seconds. */
export function inPlaceOf(was: { ex: string; lo: number; hi: number }, ex: string): Omit<PlanItem, 'sets'> {
  const { sets: _, ...d } = defaultItem(ex), own = defaultItem(was.ex), hold = (id: string) => getEx(id, get().lib)?.kind === 'hold';
  return (was.lo !== own.lo || was.hi !== own.hi) && hold(was.ex) === hold(ex) ? { ...d, lo: was.lo, hi: was.hi } : d;
}
export const defaultItem = (ex: string): PlanItem => { const e = getEx(ex, get().lib), [lo, hi] = e ? repsFor(e) : [6, 10]; return { ex, sets: 2, lo, hi }; };
/** The workout as planned: a lift swapped halfway counts as one, with all its sets. */
const whole = (xs: LoggedEx[]): LoggedEx[] => {
  const to = new Map<LoggedEx, LoggedEx>(); for (const x of xs) { const y = x.part ? xs.find(o => !o.part && o.ex === x.part) : undefined; if (y) to.set(x, y); }
  return xs.filter(x => !to.has(x)).map(y => { const done = xs.filter(x => to.get(x) === y).flatMap(x => x.sets); return done.length ? { ...y, sets: [...done, ...y.sets] } : y; });
};
export interface DayChange { day: number; name: string; lines: string[]; items: PlanItem[] }
/** What was swapped, added or removed compared with the planned day, so it can be kept for next time. */
export function dayChange(from: Session, plan: Plan | null, name: (ex: string) => string): DayChange | null {
  const a = { ...from, items: whole(from.items) };
  const at = dayOf(a, plan), d = at === null ? null : plan!.days[at];
  if (!d || a.planEdited || a.light) return null;
  // A lift can be in a day twice with different reps, so each appearance is compared on its own.
  const key = (xs: { ex: string }[]) => { const n: Record<string, number> = {}; return xs.map(x => `${x.ex}#${(n[x.ex] = (n[x.ex] ?? 0) + 1)}`); };
  const pk = key(d.items), ak = key(a.items), was = new Map(pk.map((k, i) => [k, d.items[i].sets]));
  const now = new Map(ak.map((k, i) => {
    const all = a.items[i].sets.filter(s => !s.add).length, work = a.items[i].sets.filter(s => !s.warm && !s.drop).length, plan = was.get(k);
    // Marking a planned set as a warm-up is not a change to the plan.
    return [k, plan === undefined ? work : Math.max(work, Math.min(plan, all))];
  }));
  const title = (k: string) => name(k.slice(0, k.lastIndexOf('#'))), sets = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;
  const out = pk.filter(k => !now.get(k)), into = ak.filter(k => !was.has(k) && now.get(k)), moved = pk.filter(k => now.get(k) && now.get(k) !== was.get(k));
  const stay = ak.filter(k => was.has(k) && now.get(k)), order = stay.join() !== pk.filter(k => now.get(k)).join();
  const pairs = (xs: { ex: string; link?: boolean }[]) => xs.flatMap((x, i) => (x.link && xs[i + 1] ? [`${x.ex}+${xs[i + 1].ex}`] : [])).join(), linked = pairs(a.items) !== pairs(d.items);
  if (!out.length && !into.length && !moved.length && !order && !linked) return null;
  // A swap is one lift taking the place of another. Anything else is a removal and an addition.
  const swap = out.length === 1 && into.length === 1 && Math.abs(pk.indexOf(out[0]) - ak.indexOf(into[0])) <= (a.items.length > d.items.length ? 1 : 0);
  const lines = [
    ...(swap ? [`${title(out[0])} swapped for ${title(into[0])}, ${sets(now.get(into[0])!)}`] : [...out.map(k => `${title(k)}: removed`), ...into.map(k => `${title(k)}: added, ${sets(now.get(k)!)}`)]),
    ...moved.map(k => `${title(k)}: ${was.get(k)} to ${sets(now.get(k)!)}`),
    ...(order ? ['New order'] : []), ...(linked ? [a.items.some(x => x.link) ? 'Supersets as you did them' : 'No supersets'] : []),
  ];
  const items: PlanItem[] = a.items.flatMap((l, i) => { const n = now.get(ak[i])!; return n > 0 ? [{ ex: l.ex, lo: l.lo, hi: l.hi, sets: Math.min(LIMITS.sets, n), ...(l.link ? { link: true } : {}) }] : []; });
  return items.length && items.length <= LIMITS.items ? { day: a.day!, name: d.name, lines, items } : null;
}
/** A planned day as one line of text, to see whether it was edited since. */
const textOf = (xs: PlanItem[]) => xs.map(x => `${x.ex} ${x.sets} ${x.lo} ${x.hi}${x.link ? ' +' : ''}`).join('|');
/** The offer nobody answered yet, as long as the day in the plan is still the one it was made for. */
export const openOffer = ({ offer: o, plan }: { offer: Offer | null; plan: Plan | null }): DayChange | null => { const d = o && plan?.splitId === o.split ? plan.days[o.day] : null; return d && d.name === o!.name && textOf(d.items) === o!.was ? o : null; };
export const dropOffer = () => { if (get().offer) set({ offer: null }); };
export const keepChange = (c: DayChange) => set(s => (s.plan?.days[c.day]?.name === c.name ? { offer: null, plan: edited(s.plan, { ...s.plan, days: s.plan.days.map((d, i) => (i === c.day ? { ...d, items: c.items } : d)) }) } : {}));
/** Keeps only what was done, then moves the rotation on. */
export function finish(change: DayChange | null = null): Session | null {
  const { active: a, plan, sessions, offer } = get();
  if (!a) return null;
  const items = a.items.map(({ part: _, ...l }) => ({ ...l, sets: l.sets.filter(s => s.done && (s.r ?? 0) > 0).map(({ add: _a, from: _f, ...r }) => r) })).filter(l => l.sets.length);
  if (!items.length) { set({ active: null, lastSet: null }); return null; }
  // Warm-ups alone are kept, but the planned day still has to be done.
  const work = items.some(l => l.sets.some(isWork));
  // Left open for hours: it ended with the last set.
  const last = get().lastSet, now = Date.now(), s: Session = { ...a, items, end: last && last > a.start && now - last > 3600000 ? last : now };
  // Written with the workout, so the offer is still there when the app closes on the next page.
  const made = change && plan ? { ...change, split: plan.splitId, was: textOf(plan.days[change.day].items) } : offer?.day === a.day ? null : offer;
  const ok = set({ active: null, lastSet: null, offer: made, sessions: [...sessions, s], ...(a.light && work ? { light: Math.max(0, get().light - 1) } : {}), ...(plan && work && dayOf(a, plan) !== null ? { plan: advance(plan, a.day!, sessions.some(x => x.day === a.day && x.split === a.split && x.start > a.start - plan.days.length * DAY_MS)) } : {}) });
  return ok || !get().active ? s : null;
}
/** One set of skill work, outside a workout. Everything from one day shares a workout in the log. During a workout it goes there. */
export function logSkill(ex: string, r: number, target: number, now = Date.now()): boolean {
  const row = { w: null, r, done: true }, put = (s: Session): Session => { const i = s.items.findIndex(x => x.ex === ex); return { ...s, items: i < 0 ? [...s.items, { ex, lo: target, hi: target, sets: [row] }] : s.items.map((x, k) => (k === i ? { ...x, sets: [...x.sets.filter(y => y.done), row, ...x.sets.filter(y => !y.done)].slice(0, 40) } : x)) }; };
  if (get().active) return set(d => ({ active: put(d.active!) }));
  const day = new Date(now).toDateString();
  return set(d => { const was = d.sessions.find(s => s.id.startsWith('skill-') && new Date(s.start).toDateString() === day); return { sessions: was ? d.sessions.map(s => (s === was ? { ...put(s), end: now } : s)) : [...d.sessions, put({ id: `skill-${uid()}`, name: 'Skill practice', start: now, end: now, items: [] })] }; });
}
