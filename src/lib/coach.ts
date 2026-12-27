import { GROUPS, type GroupId } from '../data/muscles';
import { DAY_MS, doneSets, trend, type Session } from './log';
import { isRest, weeklySets, type Plan, type PlanDay } from './plan';
import { EMPTY_LIB, fmt, getCredits, getEx, groupCredit, volumeOf, type Lib } from './volume';

/** One thing worth changing, with the reason from the person's own log. Nothing happens until they say yes. */
export interface Tip { id: string; kind: 'light' | 'more' | 'less'; group?: GroupId; title: string; why: string; label: string }
const WEEK = 7 * DAY_MS, avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
/** How a lift moved over a window, as a part of where it was. Null when there is too little to say. */
export function moved(sessions: Session[], ex: string, lib: Lib, from: number, least = 4): number | null {
  const kind = getEx(ex, lib)?.kind; if (!kind) return null;
  const { what, data } = trend(sessions, ex, kind), d = data.filter(x => x.at > from).map(x => x.v); if (d.length < least || d.some(v => !(v > 0))) return null;
  const a = avg(d.slice(0, 2)), b = avg(d.slice(-2)); return what === 'help' ? (a - b) / a : (b - a) / a;
}
export function coach(sessions: Session[], plan: Plan | null, lib: Lib = EMPTY_LIB, now = Date.now(), quiet: Record<string, number> = {}, light = 0): Tip | null {
  if (!plan || light > 0 || (quiet.all ?? 0) > now) return null;
  const mine = sessions.filter(s => s.start > now - 6 * WEEK && s.start <= now && s.items.length).sort((a, b) => a.start - b.start), last = mine.at(-1);
  // Needs a month of steady training, and says nothing to someone who is away.
  if (mine.length < 8 || now - last!.start > 10 * DAY_MS || last!.start - mine[0].start < 25 * DAY_MS) return null;
  const open = (id: string) => (quiet[id] ?? 0) <= now, ids = Object.keys(weeklySets(plan)), rested = mine.some((s, i) => s.start > now - 4 * WEEK && (s.light || (i > 0 && s.start - mine[i - 1].start > 6.5 * DAY_MS)));
  const late = ids.flatMap(ex => { const d = moved(mine, ex, lib, now - 3.5 * WEEK, 3); return d === null ? [] : [d]; }), down = late.filter(d => d <= -0.025).length;
  if (open('light') && !rested && down >= 3 && down * 2 >= late.length) return { id: 'light', kind: 'light', title: 'Take a lighter week?', why: `${down} of the ${late.length} lifts you repeat went down in the last three weeks, and you have not had an easy week for a month.`, label: 'Halve the sets for a week' };
  const all = ids.flatMap(ex => { const d = moved(mine, ex, lib, now - 6 * WEEK); return d === null ? [] : [{ ex, d }]; }), plans = volumeOf(weeklySets(plan), lib).groups, did = volumeOf(doneSets(mine, now - 4 * WEEK), lib).groups;
  let best: (Tip & { rank: number }) | null = null;
  for (const g of GROUPS) {
    const direct = all.filter(x => groupCredit(getCredits(x.ex, lib), g.id) === 1), rest = all.filter(x => !groupCredit(getCredits(x.ex, lib), g.id)), n = plans[g.id]; if (!direct.length || rest.length < 3 || n < 2) continue;
    // Sets that were planned but not done are the first thing to fix, and only the person can do that.
    if (did[g.id] / 4 < n * 0.75) continue;
    const d = avg(direct.map(x => x.d)), other = avg(rest.map(x => x.d)), up = `the lifts for other muscles went up ${Math.round(other * 100)}%`, small = g.name[0] + g.name.slice(1).toLowerCase();
    if (d <= -0.025 && other >= 0 && n >= 14 && open(`less-${g.id}`)) { const rank = 10 - d * 100; if (!best || rank > best.rank) best = { rank, id: `less-${g.id}`, kind: 'less', group: g.id, title: `Fewer sets for ${small.toLowerCase()}?`, why: `Its lifts went down ${Math.round(-d * 100)}% in six weeks at ${fmt(n)} sets a week. That can be more than you recover from.`, label: 'Take 3 sets off' }; }
    if (d > -0.025 && d < 0.01 && other >= 0.015 && n <= 12 && open(`more-${g.id}`)) { const rank = (other - d) * 100 - n / 10; if (!best || rank > best.rank) best = { rank, id: `more-${g.id}`, kind: 'more', group: g.id, title: `More sets for ${small.toLowerCase()}?`, why: `Its lifts stood still for six weeks at ${fmt(n)} sets a week, while ${up}.`, label: 'Add 2 sets a week' }; }
  }
  if (!best) return null; const { rank: _, ...tip } = best; return tip;
}
/** The plan's days with a tip carried out: sets go where a lift has the fewest, or come off where it has the most, on different days if possible. */
export function withTip(plan: Plan, tip: Tip, lib: Lib = EMPTY_LIB): PlanDay[] {
  if (tip.kind === 'light') return plan.days;
  const by = tip.kind === 'more' ? 1 : -1, need = Math.max(1, Math.round((tip.kind === 'more' ? 2 : 3) * plan.days.length / 7)), days = plan.days.map(d => ({ ...d, items: d.items.map(x => ({ ...x })) })), used = new Map<number, number>();
  for (let k = 0; k < need; k++) {
    const spots = days.flatMap((d, i) => (isRest(d) ? [] : d.items.filter(x => groupCredit(getCredits(x.ex, lib), tip.group!) === 1 && (by > 0 ? x.sets < 6 : x.sets > 1)).map(x => ({ x, i })))); if (!spots.length) break;
    const pick = spots.reduce((a, b) => { const s = (y: typeof a) => (used.get(y.i) ?? 0) * 10 + by * y.x.sets; return s(b) < s(a) ? b : a; }); pick.x.sets += by; used.set(pick.i, (used.get(pick.i) ?? 0) + 1);
  }
  return days.map((d, i) => (used.has(i) ? d : plan.days[i]));
}
