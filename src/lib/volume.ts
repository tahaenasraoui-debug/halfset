import { EX_BY_ID, type Exercise } from '../data/exercises';
import { PATTERNS, type Credits, type Pattern } from '../data/patterns';
import { GROUPS, type GroupId, type Muscle } from '../data/muscles';

export interface Lib { custom: Record<string, Exercise>; credits: Record<string, Credits> }
export const EMPTY_LIB: Lib = { custom: {}, credits: {} };
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
export const getEx = (id: string, lib: Lib = EMPTY_LIB): Exercise | undefined => EX_BY_ID[id] ?? (has(lib.custom, id) ? lib.custom[id] : undefined);
export const getCredits = (id: string, lib: Lib = EMPTY_LIB): Credits => (has(lib.credits, id) ? lib.credits[id] : undefined) ?? getEx(id, lib)?.credits ?? {};
export const patternOf = (e: Exercise): Pattern => PATTERNS[e.pattern];
/** Usual reps, or seconds for a hold. A pattern written for reps says nothing about how long to push against something that does not move. */
export const repsFor = (e: Exercise): [number, number] => { const r = PATTERNS[e.pattern].reps; return e.kind === 'hold' && r[1] < 20 ? [10, 30] : r; };

/** One set never adds more than its highest credit to a group, so flat bench is 1 chest set and not 1.5. */
export function groupCredit(c: Credits, g: GroupId): number {
  let max = 0;
  for (const m of GROUPS.find(x => x.id === g)!.muscles) max = Math.max(max, c[m] ?? 0);
  return max;
}
export type SetsByEx = Record<string, number>;
export interface Volume { groups: Record<GroupId, number>; muscles: Partial<Record<Muscle, number>>; from: Record<GroupId, { ex: string; sets: number; credit: number }[]> }

export function volumeOf(sets: SetsByEx, lib: Lib = EMPTY_LIB): Volume {
  const v: Volume = { groups: {} as never, muscles: {}, from: {} as never };
  GROUPS.forEach(g => { v.groups[g.id] = 0; v.from[g.id] = []; });
  for (const [ex, n] of Object.entries(sets)) {
    if (!(n > 0)) continue;
    const c = getCredits(ex, lib);
    for (const m in c) v.muscles[m as Muscle] = (v.muscles[m as Muscle] ?? 0) + n * c[m as Muscle]!;
    for (const g of GROUPS) {
      const k = groupCredit(c, g.id);
      if (k) { v.groups[g.id] += n * k; v.from[g.id].push({ ex, sets: n, credit: k }); }
    }
  }
  for (const g of GROUPS) v.from[g.id].sort((a, b) => b.sets * b.credit - a.sets * a.credit);
  return v;
}
/** 4 > "4", 4.25 > "4.3" */
export const fmt = (n: number) => { const r = Math.round(n * 10) / 10; return Object.is(r, -0) ? '0' : String(r); };

/** Listed apart in the library, but a press is a press. */
const KIN = [['ohp', 'hs']];
/** Same muscle group, opposite job. */
const ANTI = [['supin', 'pron'], ['er', 'ir'], ['neckf', 'necke']];
/** Lifts that do the same job, best match first. */
export function swapsFor(id: string, lib: Lib = EMPTY_LIB, all: Exercise[]): { ex: Exercise; match: number }[] {
  const a = getEx(id, lib);
  if (!a) return [];
  const ca = getCredits(id, lib);
  return all.filter(e => e.id !== id).map((e, i) => {
    const cb = getCredits(e.id, lib);
    let dot = 0, na = 0, nb = 0;
    for (const m of new Set([...Object.keys(ca), ...Object.keys(cb)]) as Set<Muscle>) {
      const x = ca[m] ?? 0, y = cb[m] ?? 0; dot += x * y; na += x * x; nb += y * y;
    }
    const cos = na && nb ? dot / Math.sqrt(na * nb) : 0;
    const same = e.pattern === a.pattern || KIN.some(k => k.includes(e.pattern) && k.includes(a.pattern));
    const holds = (e.kind === 'hold') !== (a.kind === 'hold');
    // The library lists staples first, so they win ties.
    return { ex: e, match: ANTI.some(p => p.includes(e.pattern) && p.includes(a.pattern) && e.pattern !== a.pattern) ? 0 : cos * 0.6 + (same ? 0.4 : 0), rank: Math.round(cos * 10) / 10 + (same ? 0.3 : 0) - (holds ? 0.4 : 0), i };
  }).filter(x => x.match >= 0.5).sort((x, y) => y.rank - x.rank || x.i - y.i).slice(0, 14);
}
