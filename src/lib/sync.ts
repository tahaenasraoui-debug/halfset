import type { Eat, Food } from './food';
import type { Night } from './sleep';
import { born, type Data, safeData, type Tree } from './store';

/** What leaves the phone when someone signs in. The open workout and the timers stay here. */
export type Doc = Pick<Data, 'v' | 'unit' | 'distUnit' | 'plan' | 'lib' | 'mine' | 'weights' | 'restSec' | 'light' | 'stamp' | 'mod' | 'gone' | 'sessions' | 'runs' | 'eats' | 'foods' | 'sleeps' | 'trees' | 'aims' | 'hide' | 'wear' | 'tier'>;
export const toDoc = ({ v, unit, distUnit, plan, lib, mine, weights, restSec, light, stamp, mod, gone, sessions, runs, eats, foods, sleeps, trees, aims, hide, wear, tier }: Data): Doc => ({ v, unit, distUnit, plan, lib, mine, weights, restSec, light, stamp, mod, gone, sessions, runs, eats, foods, sleeps, trees, aims, hide, wear, tier });

const older = 400 * 86400000;
/** Joins two copies. The order does not matter and doing it twice changes nothing.
 *  Items are kept one by one, the newest edit wins, and a delete only loses to a later edit. */
export function merge(a: Doc, b: Doc, cloudFirst = false): Doc {
  const gone: Record<string, number> = { ...a.gone };
  for (const k in b.gone) gone[k] = Math.max(gone[k] ?? 0, b.gone[k]);
  const mod: Record<string, number> = {};
  const join = <T extends { id: string }>(x: T[], y: T[]): T[] => {
    const out = new Map<string, { item: T; at: number }>();
    for (const [list, m] of [[x, a.mod], [y, b.mod]] as const) for (const item of list) {
      const at = m[item.id] ?? born(item), was = out.get(item.id);
      if (!was || at > was.at || (at === was.at && JSON.stringify(item) > JSON.stringify(was.item))) out.set(item.id, { item, at });
    }
    return [...out.values()].filter(({ item, at }) => {
      if ((gone[item.id] ?? 0) > at) return false;
      delete gone[item.id];
      if (at !== born(item)) mod[item.id] = at;
      return true;
    }).map(x => x.item);
  };
  // Older copies have one time for everything.
  const when = (d: Doc, k: string) => d.mod[k] ?? (Object.keys(d.mod).some(x => x[0] === '#') ? 0 : d.stamp);
  const pick = (k: string, f: (d: Doc) => unknown): Doc => { const x = when(a, k), y = when(b, k), t = Math.max(x, y); if (t) mod[k] = t; return x !== y ? (x > y ? a : b) : JSON.stringify(f(b) ?? null) > JSON.stringify(f(a) ?? null) ? b : a; };
  const shape = (d: Doc) => d.plan && { ...d.plan, next: 0, early: undefined };
  // On the first sign-in the split saved online is the real one, not the starter just picked on a new phone.
  let P = pick('#plan', shape); if (cloudFirst && b.plan) P = b; else if (!P.plan) P = a.plan ? a : b;
  const turn = pick('#turn', d => [d.plan?.next, d.plan?.early, d.light]), fits = !!P.plan && turn.plan?.splitId === P.plan.splitId && turn.plan.days.length === P.plan.days.length;
  let plan = P.plan; if (plan && fits) { const { early: _, ...rest } = plan; plan = { ...rest, next: turn.plan!.next, ...(turn.plan!.early ? { early: turn.plan!.early } : {}) }; }
  const set = (k: string, f: (d: Doc) => unknown) => { const d = pick(k, f); return cloudFirst && b.plan ? b : d; };
  const credits = set('#credits', d => d.lib.credits), unit = set('#unit', d => d.unit), rest = set('#rest', d => d.restSec), dist = set('#dist', d => d.distUnit);
  const sessions = join(a.sessions, b.sessions).sort((x, y) => x.start - y.start || (x.id < y.id ? -1 : 1));
  const runs = join(a.runs, b.runs).sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1));
  const weights = join(a.weights, b.weights).sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1));
  const byAt = <T extends { id: string; at: number }>(k: 'eats' | 'foods' | 'sleeps' | 'trees') => (join(a[k] as unknown as T[], b[k] as unknown as T[])).sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1));
  const eats = byAt<Eat>('eats'), foods = byAt<Food>('foods'), sleeps = byAt<Night>('sleeps'), trees = byAt<Tree>('trees'), aims = set('#aims', d => d.aims), hide = set('#hide', d => d.hide), wear = set('#wear', d => d.wear);
  const mine = join(a.mine, b.mine).sort((x, y) => (x.id < y.id ? -1 : 1));
  const custom = Object.fromEntries(join(Object.values(a.lib.custom), Object.values(b.lib.custom)).sort((x, y) => (x.id < y.id ? -1 : 1)).map(x => [x.id, x]));
  const last = Math.max(0, ...Object.values(gone));
  for (const k in gone) if (gone[k] < last - older) delete gone[k];
  return {
    v: 1, unit: unit.unit, distUnit: dist.distUnit, plan, restSec: rest.restSec, light: turn.light, stamp: Math.max(a.stamp, b.stamp),
    lib: { custom, credits: credits.lib.credits },
    mine, weights, sessions, runs, eats, foods, sleeps, trees, aims: aims.aims, hide: hide.hide, wear: wear.wear, tier: Math.max(a.tier, b.tier), mod, gone,
  };
}
/** Puts a merged copy on this phone. The split it replaces stays one tap away. */
export function apply(now: Data, m: Doc): Data {
  const changed = JSON.stringify(now.plan) !== JSON.stringify(m.plan);
  return { ...now, ...m, undo: changed && now.plan && now.plan.splitId !== m.plan?.splitId ? now.plan : now.undo };
}
/** A reply from the server is checked like any other file. */
export const readDoc = (raw: unknown): Doc => toDoc(safeData(raw));
