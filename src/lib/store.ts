import 'expo-sqlite/localStorage/install';
import { useRef, useSyncExternalStore } from 'react';
import type { Exercise } from '../data/exercises';
import { EXERCISES } from '../data/exercises';
import type { Credits } from '../data/patterns';
import { PATTERNS } from '../data/patterns';
import { GROUP_BY_ID, MUSCLES } from '../data/muscles';
import { DAY_NAME, dayGroups, type Split } from '../data/splits';
import { BOUNDS, cleanText, EXTRA, extraOf, type Run, type Session, type Weigh } from './log';
import { FLOOR, NO_AIMS, pack, unpackN, type Aims, type Eat, type Food } from './food';
import { LIMITS, nextTraining, type Plan, type PlanItem } from './plan';
import { LONGEST, type Night } from './sleep';
import type { Lib } from './volume';

/** A day changed during a workout, offered for next time until it is answered. `was` is the planned day it was compared with. */
export interface Offer { split: string; was: string; day: number; name: string; lines: string[]; items: PlanItem[] }
/** A skill path someone made. */
export interface Tree { id: string; name: string; steps: { ex: string; target: number }[]; at: number }
export const AREAS = ['skills', 'run', 'food', 'sleep'] as const;
export type Area = (typeof AREAS)[number];
export interface State {
  v: 1; unit: 'kg' | 'lb'; plan: Plan | null; undo: Plan | null; active: Session | null;
  lib: Lib; runTimer: number | null; lastSet: number | null;
  /** Splits people built. */ mine: Split[]; weights: Weigh[];
  /** Buzz after this many seconds of rest. 0 is off. */ restSec: number;
  /** A stopped run that is not saved yet, in seconds. */ runStop: number | null; /** Distance unit for runs. Follows the weight unit until it is picked. */ distUnit: 'km' | 'mi' | null;
  /** Lighter sessions still to go. */ light: number;
  /** The last version of each split used, so going back brings back what was changed by hand. Stays on this phone. */ past: Record<string, Plan>;
  /** Own, scanned and combined foods. */ foods: Food[]; sleeps: Night[]; /** Went to bed at. Stays on this phone. */ bed: number | null; aims: Aims; trees: Tree[]; /** Parts of the app switched off. */ hide: Area[]; /** The bandana picked by hand, by its place in the list. */ wear: number | null; /** The animal reached so far, 0 to 5. Never goes down. */ tier: number;
  /** For sync: when the split or settings last changed, when each item was edited, and what was deleted. */
  /** Stays on this phone. */ offer: Offer | null;
  stamp: number; mod: Record<string, number>; gone: Record<string, number>;
}
export const MAX_MINE = 20;
export interface Data extends State { sessions: Session[]; runs: Run[]; eats: Eat[] }
const LISTS = ['sessions', 'runs', 'weights', 'mine', 'foods', 'sleeps', 'trees', 'eats'] as const;
const fresh = (): Data => ({ v: 1, unit: 'kg', plan: null, undo: null, active: null, lib: { custom: {}, credits: {} }, runTimer: null, lastSet: null, mine: [], weights: [], restSec: 0, runStop: null, distUnit: null, light: 0, past: {}, foods: [], sleeps: [], bed: null, aims: NO_AIMS, trees: [], hide: [], wear: null, tier: 0, offer: null, stamp: 0, mod: {}, gone: {}, sessions: [], runs: [], eats: [] });

/* What changes with every tap (state) is kept apart from what only grows (marks, sleeps, food from before), so a tap in year three writes as little as one on the first day. */
const K = { state: 'halfset:state', sessions: 'halfset:sessions', runs: 'halfset:runs', eats: 'halfset:eats', past: 'halfset:eats:past', marks: 'halfset:marks', sleeps: 'halfset:sleeps', bad: 'halfset:unreadable' };
const KEPT = [K.sessions, K.state, K.runs, K.eats, K.past, K.marks, K.sleeps];
const isObj = (x: unknown): x is Record<string, any> => typeof x === 'object' && x !== null && !Array.isArray(x);
const n = (x: unknown, lo: number, hi: number, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
const nn = (x: unknown, hi: number) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.min(hi, x) : null);
/** Names such as "constructor" exist on every object, so they are never a real exercise. */
const okId = (x: unknown): x is string => typeof x === 'string' && x.length < 80 && !(x in {});
const own = (o: object, k: unknown): boolean => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const MAX_AT = 4102444800000; // year 2100
const str = (x: unknown, max: number, d = '') => (typeof x === 'string' ? cleanText(x, max) : d);

const okType = (x: unknown): x is string => typeof x === 'string' && x.length < 200 && (own(DAY_NAME, x) || (!!dayGroups(x)?.length && dayGroups(x)!.every(g => own(GROUP_BY_ID, g))));
export function safeSplit(x: unknown): Split | null {
  if (!isObj(x) || !okId(x.id) || !x.id.startsWith('mine-') || !Array.isArray(x.days)) return null;
  const keep = x.days.map((d: unknown, i: number) => ({ d, n: str(Array.isArray(x.names) ? x.names[i] : '', 40) })).filter((y: { d: unknown }) => okType(y.d)).slice(0, LIMITS.days) as { d: string; n: string }[];
  return keep.length ? { id: x.id, name: str(x.name, BOUNDS.name).trim() || 'My split', note: '', days: keep.map(y => y.d), names: keep.map(y => y.n) } : null;
}
const safeWeigh = (x: unknown): Weigh | null => (isObj(x) && typeof x.kg === 'number' && x.kg >= 20 && x.kg <= 500 && nn(x.at, MAX_AT) ? { id: okId(x.id) && x.id ? x.id : `w${x.at}`, at: x.at, kg: x.kg } : null);
const times = (x: unknown): Record<string, number> => Object.fromEntries(Object.entries(isObj(x) ? x : {}).filter(([k, v]) => okId(k) && typeof v === 'number' && v > 0 && v < MAX_AT).slice(-20000)) as Record<string, number>;
/* Everything read from storage or a backup file is checked field by field, so a damaged file cannot take the app down. */
export function safePlan(p: unknown): Plan | null {
  if (!isObj(p) || !Array.isArray(p.days) || !p.days.length) return null;
  const days = p.days.slice(0, LIMITS.days).filter(isObj).map(d => ({
    type: okType(d.type) ? d.type : 'F', name: str(d.name, BOUNDS.name, 'Day'),
    items: (Array.isArray(d.items) ? d.items : []).filter(i => isObj(i) && okId(i.ex)).slice(0, 80).map(i => { const lo = Math.round(n(i.lo, 1, 3600, 6)); return { ex: i.ex as string, sets: Math.round(n(i.sets, 1, 60, 2)), lo, hi: Math.max(lo, Math.round(n(i.hi, 1, 3600, 10))), ...(i.link === true ? { link: true } : {}) }; }),
  }));
  if (!days.length) return null;
  const targets = Object.fromEntries(Object.entries(isObj(p.targets) ? p.targets : {}).filter(([k, v]) => okId(k) && typeof v === 'number' && v > 0 && v < 200)) as Record<string, number>;
  const reps = Object.fromEntries(Object.entries(isObj(p.reps) ? p.reps : {}).filter(([k, v]) => okId(k) && Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'number' && x > 0))) as Plan['reps'];
  const plan: Plan = { name: str(p.name, BOUNDS.name, 'My split'), splitId: str(p.splitId, 40, 'custom'), days, next: 0, targets, reps };
  if (typeof p.made === 'string' && p.made.length <= 4000) plan.made = p.made;
  const early = (Array.isArray(p.early) ? p.early : []).filter((x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) < days.length).slice(0, LIMITS.days); if (early.length) plan.early = early;
  plan.next = nextTraining(plan, Math.floor(n(p.next, 0, days.length - 1, 0)));
  return plan;
}
export function safeSession(s: unknown): Session | null {
  if (!isObj(s) || typeof s.start !== 'number' || !Number.isFinite(s.start) || !Array.isArray(s.items)) return null;
  return {
    id: str(s.id, 40) || String(s.start), name: str(s.name, BOUNDS.name, 'Workout'), start: n(s.start, 0, MAX_AT, 0), end: typeof s.end === 'number' ? n(s.end, 0, MAX_AT, 0) : undefined, day: typeof s.day === 'number' ? s.day : undefined, ...(typeof s.split === 'string' ? { split: str(s.split, 40) } : {}), ...(s.planEdited === true ? { planEdited: true } : {}), ...(s.light === true ? { light: true } : {}),
    items: s.items.filter((i: unknown) => isObj(i) && okId(i.ex) && Array.isArray(i.sets)).slice(0, 60).map((i: any) => ({
      ex: i.ex, lo: n(i.lo, 1, 3600, 6), hi: n(i.hi, 1, 3600, 10), note: i.note ? str(i.note, BOUNDS.note) : undefined, ...(i.link === true ? { link: true } : {}), ...(okId(i.part) ? { part: i.part } : {}),
      sets: i.sets.filter(isObj).slice(0, 40).map((r: any) => ({ w: nn(r.w, BOUNDS.w), r: nn(r.r, BOUNDS.hold), done: r.done === true, ...(r.add === true ? { add: true } : {}), ...(r.warm === true ? { warm: true } : r.drop === true ? { drop: true, ...(r.how === 'rest' || r.how === 'part' ? { how: r.how } : {}) } : {}) })),
    })),
  };
}
const safeRun = (r: unknown): Run | null => (isObj(r) && nn(r.at, 1e14) && nn(r.sec, BOUNDS.runSec) ? { id: str(r.id, 40) || String(r.at), at: n(r.at, 0, MAX_AT, 0), km: nn(r.km, BOUNDS.km) ?? 0, sec: r.sec, type: str(r.type, 20, 'Easy'), note: str(r.note, BOUNDS.note), ...(r.gps === true ? { gps: true as const } : {}) } : null);
function safeLib(l: unknown): Lib {
  const out: Lib = { custom: {}, credits: {} };
  if (!isObj(l)) return out;
  const cr = (c: unknown): Credits => Object.fromEntries(Object.entries(isObj(c) ? c : {}).filter(([m, v]) => own(MUSCLES, m) && typeof v === 'number' && v > 0 && v <= 1)) as Credits;
  for (const [id, e] of Object.entries(isObj(l.custom) ? l.custom : {})) if (isObj(e) && id.startsWith('my-') && own(PATTERNS, e.pattern)) out.custom[id] = { id, name: str(e.name, BOUNDS.name, 'My exercise'), pattern: e.pattern, equip: str(e.equip, 20, 'Other') as Exercise['equip'], kind: ['load', 'body', 'assist', 'hold'].includes(e.kind) ? e.kind : 'load', cue: str(e.cue, 200), aka: [], credits: cr(e.credits), custom: true };
  for (const [id, c] of Object.entries(isObj(l.credits) ? l.credits : {})) if (okId(id)) out.credits[id] = cr(c);
  return out;
}
/** Amounts as this app writes them are taken as they are. */
const NEAT = /^(?:\d{1,7}(?:\.\d{1,8})?)?(?:,(?:\d{1,7}(?:\.\d{1,8})?)?){0,40}$/;
const packed = (x: unknown) => (typeof x === 'string' && x.length < 600 ? (NEAT.test(x) && !x.endsWith(',') ? x : pack(unpackN(x))) : '');
const safeEat = (e: unknown): Eat | null => (isObj(e) && okId(e.id) && e.id && nn(e.at, MAX_AT) ? { id: e.id, at: e.at, name: str(e.name, 120).trim() || 'Food', g: nn(e.g, 20000) ?? 0, amt: str(e.amt, 80), n: packed(e.n), ...(okId(e.ref) && e.ref ? { ref: e.ref } : {}) } : null);
const safeFood = (f: unknown): Food | null => (isObj(f) && okId(f.id) && f.id ? { id: f.id, name: str(f.name, 120).trim() || 'Food', n: packed(f.n), at: nn(f.at, MAX_AT) ?? 0, por: (Array.isArray(f.por) ? f.por : []).filter((p: unknown) => Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'number' && p[1] > 0 && p[1] <= 20000).slice(0, 8).map((p: [string, number]) => [str(p[0], 60), p[1]] as [string, number]), ...(typeof f.code === 'string' && /^\d{6,14}$/.test(f.code) ? { code: f.code } : {}), ...(f.meal === true ? { meal: true as const } : {}) } : null);
const safeNight = (s: unknown): Night | null => (isObj(s) && okId(s.id) && s.id && nn(s.at, MAX_AT) && nn(s.up, MAX_AT) && s.up > s.at && s.up - s.at <= LONGEST ? { id: s.id, at: s.at, up: s.up } : null);
const safeTree = (x: unknown): Tree | null => { if (!isObj(x) || !okId(x.id) || !x.id || !Array.isArray(x.steps)) return null; const steps = x.steps.filter((s: unknown) => isObj(s) && okId(s.ex) && s.ex && typeof s.target === 'number' && s.target >= 1).slice(0, 20).map((s: any) => ({ ex: s.ex as string, target: Math.round(n(s.target, 1, BOUNDS.hold, 5)) })); return steps.length ? { id: x.id, name: str(x.name, BOUNDS.name).trim() || 'My path', steps, at: nn(x.at, MAX_AT) ?? 0 } : null; };
export const AIM = { kcal: [FLOOR, 9000], protein: [20, 500], carbs: [10, 1500], fat: [10, 500] } as const;
const old = (x: unknown, k: keyof typeof AIM) => (typeof x === 'number' && x >= AIM[k][0] && x <= AIM[k][1] ? Math.round(x) : null);
const safeAims = (a: unknown): Aims => { const o = isObj(a) ? a : {}, v = (k: keyof typeof AIM) => (typeof o[k] === 'number' && o[k] >= AIM[k][0] && o[k] <= AIM[k][1] ? Math.round(o[k]) : null); return { kcal: v('kcal'), protein: v('protein'), carbs: v('carbs'), fat: v('fat'), sleep: Math.round(n(o.sleep, 5, 12, 8) * 4) / 4, ...(Array.isArray(o.was) && o.was.length ? { was: some(o.was, w => (isObj(w) && nn(w.to, MAX_AT) ? { to: w.to as number, kcal: old(w.kcal, 'kcal'), protein: old(w.protein, 'protein'), sleep: Math.round(n(w.sleep, 5, 12, 8) * 4) / 4 } : null)).sort((x, y) => x.to - y.to).slice(-100) } : {}) }; };
const some = <T,>(a: unknown, f: (x: unknown) => T | null): T[] => (Array.isArray(a) ? a.map(f).filter((x): x is T => x !== null) : []);
const safeOffer = (o: unknown): Offer | null => { if (!isObj(o) || !okId(o.split) || !Number.isInteger(o.day) || o.day < 0 || typeof o.was !== 'string' || !Array.isArray(o.lines)) return null; const d = safePlan({ days: [{ name: o.name, items: o.items }] })?.days[0]; return d?.items.length ? { split: o.split, was: o.was.slice(0, 9000), day: o.day, name: d.name, lines: o.lines.slice(0, 100).map((x: unknown) => str(x, 200)), items: d.items } : null; };
export function safeData(raw: unknown): Data {
  const d = fresh();
  if (!isObj(raw)) return d;
  return { ...d, unit: raw.unit === 'lb' ? 'lb' : 'kg', plan: safePlan(raw.plan), undo: safePlan(raw.undo), active: safeSession(raw.active), offer: safeOffer(raw.offer), lib: safeLib(raw.lib), runTimer: nn(raw.runTimer, 1e14) || null, lastSet: nn(raw.lastSet, 1e14) || null, mine: some(raw.mine, safeSplit).slice(0, 200), weights: some(raw.weights, safeWeigh).slice(-5000), restSec: Math.round(n(raw.restSec, 0, 600, 0)), runStop: nn(raw.runStop, BOUNDS.runSec) || null, distUnit: raw.distUnit === 'km' || raw.distUnit === 'mi' ? raw.distUnit : null, light: Math.round(n(raw.light, 0, 28, 0)), past: Object.fromEntries(Object.entries(isObj(raw.past) ? raw.past : {}).filter(([k]) => okId(k)).slice(-12).flatMap(([k, p]) => { const x = safePlan(p); return x ? [[k, x]] : []; })), foods: some(raw.foods, safeFood).slice(-3000), sleeps: some(raw.sleeps, safeNight).slice(-8000), bed: nn(raw.bed, MAX_AT) || null, aims: safeAims(raw.aims), trees: some(raw.trees, safeTree).slice(0, 60), hide: AREAS.filter(x => Array.isArray(raw.hide) && raw.hide.includes(x)), wear: Number.isInteger(raw.wear) && raw.wear >= 0 && raw.wear < 20 ? raw.wear : null, tier: Math.round(n(raw.tier, 0, 5, 0)), stamp: n(raw.stamp, 0, MAX_AT, 0), mod: times(raw.mod), gone: times(raw.gone), sessions: some(raw.sessions, safeSession), runs: some(raw.runs, safeRun), eats: some(raw.eats, safeEat).slice(-60000) };
}

/** Damaged text that could not be copied yet. Its place on the disk is not written over until it is. */
const held = new Map<string, string>();
const read = (k: string, t = globalThis.localStorage?.getItem(k)): unknown => { if (!t) return undefined; try { return JSON.parse(t); } catch { try { localStorage.setItem(`${K.bad}:${k}`, t); } catch { held.set(k, t); } return undefined; } };
/** How long each list was when this version of the app wrote it. A list that still has that length was checked before it was written, and reading years of it again field by field takes seconds on a slow phone.
 *  Raise SHAPE whenever a check in this file changes, so everything is checked once more. test/slow.test.ts reminds you. */
const SHAPE = 2, SEAL = 'halfset:checked';
const sealed: Record<string, number> = (() => { try { const x = JSON.parse(globalThis.localStorage?.getItem(SEAL) ?? '{}'); return isObj(x) && x.v === SHAPE ? (x as Record<string, number>) : { v: SHAPE }; } catch { return { v: SHAPE }; } })();
const seal = (k: string, n: number) => { if (sealed[k] === n) return; sealed[k] = n; try { globalThis.localStorage?.setItem(SEAL, JSON.stringify(sealed)); } catch {} };
/** Places on the disk that have to be written with the next change, whatever it is. */
const dirty = new Set<string>();
/** The list as it is when it was checked before, or checked now. */
function list<T extends { id: string }>(k: string, f: (x: unknown) => T | null): T[] { const t = globalThis.localStorage?.getItem(k) ?? null, x = read(k, t); if (!Array.isArray(x)) return []; if (sealed[k] === t!.length) return x as T[];
  const out = some(x, f); if (JSON.stringify(out) === t) seal(k, t!.length); else dirty.add(k); return out; }
/** Food from the last three to four months is written with every meal. What is older is written once a month. */
const cutOff = (now: number) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth() - 3, 1).getTime(); };
let pastEats: Eat[] = [];
const splitEats = (all: Eat[]): { late: Eat[]; past: Eat[] } => { const cut = cutOff(Date.now()), late: Eat[] = [], past: Eat[] = []; for (const e of all) (e.at < cut ? past : late).push(e); return { late, past: past.length === pastEats.length && past.every((e, i) => e === pastEats[i]) ? pastEats : past }; };
let data: Data = fresh();
try {
  const state = read(K.state) as Partial<State> | undefined, marks = read(K.marks) as Partial<State> | undefined, sleeps = read(K.sleeps), late = list(K.eats, safeEat), past = list(K.past, safeEat), ids = past.length ? new Set(late.map(e => e.id)) : null;
  data = { ...safeData({ ...state, ...(isObj(marks) ? { mod: marks.mod, gone: marks.gone } : {}), ...(Array.isArray(sleeps) ? { sleeps } : {}) }), sessions: list(K.sessions, safeSession), runs: list(K.runs, safeRun), eats: past.length ? [...past.filter(e => !ids!.has(e.id)), ...late] : late }; pastEats = past;
  // From an older version, where these were still part of the state. The next save moves them, before the state is written without them.
  if (isObj(state) && !isObj(marks) && (isObj(state.mod) || isObj(state.gone))) dirty.add(K.marks); if (isObj(state) && !Array.isArray(sleeps) && Array.isArray(state.sleeps)) dirty.add(K.sleeps);
} catch { data = fresh(); }

// Stopped between saving a workout and clearing it: it is already in the log.
if (data.active && data.sessions.some(s => s.id === data.active!.id)) data = { ...data, active: null };

let saveFailed = false;
const subs = new Set<() => void>();
const write = (k: string, v: unknown) => { try { const t = held.get(k); if (t !== undefined) { localStorage.setItem(`${K.bad}:${k}`, t); held.delete(k); } const s = JSON.stringify(v); globalThis.localStorage?.setItem(k, s); if (k === K.sessions || k === K.runs || k === K.eats || k === K.past) seal(k, s.length); return true; } catch { return false; } };
/** False when the phone could not store it. A workout or run that cannot be stored is left as it was, never shown as saved. */
export function set(patch: Partial<Data> | ((d: Data) => Partial<Data>)): boolean {
  const p = typeof patch === 'function' ? patch(data) : patch;
  return put(track(data, { ...data, ...p }));
}
/** Notes what changed and when, so two phones can be merged later without losing or reviving anything. */
function track(old: Data, next: Data): Data {
  /* Always later than what is already known about the same thing, so a phone with a wrong clock still wins with a newer change. */
  const now = Date.now(), at_ = (id: string, was?: unknown) => Math.max(now, (old.mod[id] ?? (was ? born(was as Weigh) : 0)) + 1, (old.gone[id] ?? 0) + 1); let { mod, gone } = next;
  for (const k of LISTS) {
    if (next[k] === old[k]) continue;
    // Only the stretch that differs is looked at. Years of untouched entries before and after it are skipped.
    const a: { id: string }[] = old[k], b: { id: string }[] = next[k]; let from = 0, end = 0; while (from < a.length && from < b.length && a[from] === b[from]) from++; while (end < a.length - from && end < b.length - from && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
    const was = new Map<string, unknown>(a.slice(from, a.length - end).map(x => [x.id, x])), ids = new Set<string>();
    for (const x of b.slice(from, b.length - end)) { ids.add(x.id); if (was.has(x.id) ? was.get(x.id) !== x : k === 'mine' || own(gone, x.id)) { mod = { ...mod, [x.id]: at_(x.id, was.get(x.id)) }; if (own(gone, x.id)) { gone = { ...gone }; delete gone[x.id]; } } }
    for (const id of was.keys()) if (!ids.has(id)) { gone = { ...gone, [id]: at_(id, was.get(id)) }; mod = { ...mod }; delete mod[id]; }
  }
  /* The split, whose turn it is, and each setting have their own times, so a workout on one phone never undoes a switch on another. */
  const a = old.plan, b = next.plan, at: Record<string, boolean> = {
    '#plan': a !== b && !(a && b && a.days === b.days && a.targets === b.targets && a.reps === b.reps && a.name === b.name && a.splitId === b.splitId),
    '#turn': a?.next !== b?.next || a?.early !== b?.early || old.light !== next.light, '#credits': old.lib.credits !== next.lib.credits, '#unit': old.unit !== next.unit, '#rest': old.restSec !== next.restSec, '#dist': old.distUnit !== next.distUnit, '#aims': old.aims !== next.aims, '#hide': old.hide !== next.hide, '#wear': old.wear !== next.wear,
  };
  for (const k in at) if (at[k]) mod = { ...mod, [k]: at_(k) };
  if (old.lib.custom !== next.lib.custom) for (const id of new Set([...Object.keys(old.lib.custom), ...Object.keys(next.lib.custom)])) {
    const x = next.lib.custom[id]; if (x === old.lib.custom[id]) continue;
    if (x) { mod = { ...mod, [id]: at_(id) }; gone = { ...gone }; delete gone[id]; } else { gone = { ...gone, [id]: at_(id) }; mod = { ...mod }; delete mod[id]; }
  }
  const mainly = (['plan', 'lib', 'unit', 'restSec', 'light', 'distUnit', 'aims', 'hide', 'wear', 'tier'] as const).some(k => next[k] !== old[k]);
  return { ...next, mod, gone, ...(mainly ? { stamp: Math.max(now, old.stamp + 1) } : {}) };
}
/** Replaces the data as it is, for sync and for starting over. */
export const adopt = (d: Data) => put(d);
/** A backup file takes over this phone. Workouts it does not have are not marked as deleted, so an account never loses them. */
export const restore = (d: Data): boolean => {
  const now = Date.now(), mod: Data['mod'] = {}, next = (id: string, was?: unknown) => { mod[id] = Math.max(now, (data.mod[id] ?? (was ? born(was as Weigh) : 0)) + 1, (data.gone[id] ?? 0) + 1); };
  for (const k of ['#plan', '#turn', '#credits', '#unit', '#rest', '#dist', '#aims', '#hide', '#wear', ...Object.keys(d.lib.custom)]) next(k);
  // What the file has in another version than this phone counts as the newest edit. The rest keeps its time.
  for (const k of LISTS) { const have = new Map<string, unknown>(data[k].map(x => [x.id, x])); for (const x of d[k]) { const was = have.get(x.id); if (!was || JSON.stringify(was) !== JSON.stringify(x)) next(x.id, was); else if (data.mod[x.id]) mod[x.id] = data.mod[x.id]; } }
  return put({ ...d, tier: Math.max(data.tier, d.tier), mod, gone: {}, stamp: Math.max(now, data.stamp + 1) });
};
/** When something was made, for things that were never edited. */
export const born = (x: { id: string; start?: number; end?: number; at?: number }) => x.end ?? x.start ?? x.at ?? 0;
function put(next: Data): boolean {
  const old = data;
  data = next;
  const slim = ({ sessions: _s, runs: _r, eats: _e, mod: _m, gone: _g, sleeps: _n, ...state }: Data) => state, marks = (d: Data) => ({ mod: d.mod, gone: d.gone }), had = pastEats;
  const jobs: [string, unknown, unknown][] = [];
  if (data.sessions !== old.sessions || dirty.has(K.sessions)) jobs.push([K.sessions, data.sessions, old.sessions]);
  if (data.runs !== old.runs || dirty.has(K.runs)) jobs.push([K.runs, data.runs, old.runs]);
  // The older food goes first. Stopped in between, a meal is on the disk twice, which is put right when it is read, and never missing.
  if (data.eats !== old.eats || dirty.has(K.eats) || dirty.has(K.past)) { const { late, past } = splitEats(data.eats); if (past !== had || dirty.has(K.past)) jobs.push([K.past, past, had]); jobs.push([K.eats, late, () => { const there = new Set(had); return old.eats.filter(e => !there.has(e)); }]); pastEats = past; }
  if (data.mod !== old.mod || data.gone !== old.gone || dirty.has(K.marks)) jobs.push([K.marks, marks(data), marks(old)]);
  if (data.sleeps !== old.sleeps || dirty.has(K.sleeps)) jobs.push([K.sleeps, data.sleeps, old.sleeps]);
  const history = data.sessions !== old.sessions || data.runs !== old.runs || (['mine', 'weights', 'lib', 'foods', 'sleeps', 'trees', 'eats', 'aims'] as const).some(k => data[k] !== old[k]);
  jobs.push([K.state, slim(data), slim(old)]);
  const failed = jobs.findIndex(([k, v]) => !write(k, v));
  saveFailed = failed >= 0;
  if (!saveFailed) {
    dirty.clear();
    // A run that is gone, here or on another phone, takes its map along.
    if (data.runs !== old.runs) { const ids = new Set(data.runs.map(r => r.id)); for (const r of old.runs) if (r.gps && !ids.has(r.id)) dropRoute(r.id); }
  }
  else if (history) {
    // All or nothing: put back what was already written. Nothing is ever removed first, so the disk always holds one whole copy.
    for (const [k, , was] of jobs.slice(0, failed)) if (!write(k, typeof was === 'function' ? was() : was)) dirty.add(k);
    data = old; pastEats = had;
  }
  subs.forEach(f => f());
  return !saveFailed;
}
/** Stored data that could not be read. It is kept as text so it can be saved to a file. */
export const damaged = (): string => { try { return KEPT.map(k => held.get(k) ?? localStorage.getItem(`${K.bad}:${k}`)).filter(Boolean).join('\n'); } catch { return ''; } };
export const dropDamaged = () => { try { for (const k of KEPT) localStorage.removeItem(`${K.bad}:${k}`); held.clear(); } catch {} subs.forEach(f => f()); };
export const get = () => data;
export const didSaveFail = () => saveFailed;
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useSaveFailed = () => useSyncExternalStore(sub, didSaveFail, didSaveFail);
/** Only the parts named, and only drawn again when one of them changes. Every tab stays mounted, so without this each key typed would redraw them all. */
export function useStore<K extends keyof Data>(...keys: K[]): Pick<Data, K> {
  const seen = useRef(data), snap = () => (keys.every(k => data[k] === seen.current[k]) ? seen.current : (seen.current = data));
  return useSyncExternalStore(sub, snap, snap);
}
/** For tabs that stay open behind another one: nothing is drawn again until someone looks. */
export function useStoreWhen<K extends keyof Data>(on: boolean, ...keys: K[]): Pick<Data, K> {
  const seen = useRef(data), snap = () => (!on || keys.every(k => data[k] === seen.current[k]) ? seen.current : (seen.current = data));
  return useSyncExternalStore(sub, snap, snap);
}
export const useDamaged = () => useSyncExternalStore(sub, damaged, damaged);
export const useTraining = () => useSyncExternalStore(sub, () => !!data.active, () => !!data.active);
/* Routes are large and private, so each has its own place, outside the log that is written after every workout and synced. */
const ROUTE = 'halfset:route:';
export const routeOf = (id: string): string => { try { return localStorage.getItem(ROUTE + id) ?? ''; } catch { return ''; } };
export const keepRoute = (id: string, text: string): boolean => { try { localStorage.setItem(ROUTE + id, text); return true; } catch { return false; } };
export const dropRoute = (id: string) => { try { localStorage.removeItem(ROUTE + id); } catch {} };
let era = 0;
/** Goes up when everything is deleted, so half-typed things go too. */
export const useEra = () => useSyncExternalStore(sub, () => era, () => era);
export const wipe = () => { era++; data.runs.forEach(r => r.gps && dropRoute(r.id)); try { for (const w of JSON.parse(localStorage.getItem('halfset:routes') ?? '[]')) dropRoute(String(w?.id)); } catch {} try { ['halfset:routes', 'halfset:split', 'halfset:nomap', 'halfset:buildings', 'halfset:ahead', 'halfset:tips', 'halfset:wish', 'halfset:problems', 'halfset:backup', 'halfset:quiet', 'halfset:live', 'halfset:live:pts', 'halfset:live:tail'].forEach(k => localStorage.removeItem(k)); for (let i = 0; localStorage.getItem(`halfset:live:${i}`) !== null; i++) localStorage.removeItem(`halfset:live:${i}`); } catch {} try { [...KEPT, SEAL, ...KEPT.map(k => `${K.bad}:${k}`)].forEach(k => localStorage.removeItem(k)); for (const k of Object.keys(sealed)) if (k !== 'v') delete sealed[k]; held.clear(); } catch {} pastEats = []; put(fresh()); };

export const allExercises = (lib: Lib): Exercise[] => (Object.keys(lib.custom).length ? [...EXERCISES, ...Object.values(lib.custom)] : EXERCISES);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* Loads are stored in kg and shown in the chosen unit. */
const LB = 0.45359237;
export const toUnit = (kg: number | null, u: 'kg' | 'lb') => (kg === null ? null : Math.round((u === 'lb' ? kg / LB : kg) * 100) / 100);
export const fromUnit = (x: number | null, u: 'kg' | 'lb') => (x === null ? null : Math.min(BOUNDS.w, u === 'lb' ? x * LB : x));

const cell = (x: unknown) => { let s = String(x ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function toCsv(d: Data, name: (id: string) => string): string {
  const rows = [['date', 'workout', 'exercise', 'set', 'kg', 'reps_or_seconds', 'set_type', 'note']];
  for (const s of [...d.sessions].sort((a, b) => a.start - b.start)) for (const i of s.items) i.sets.filter(r => r.done).forEach((r, k) => rows.push([new Date(s.start).toISOString(), s.name, name(i.ex), String(k + 1), r.w === null ? '' : String(Math.round(r.w * 100) / 100), String(r.r ?? ''), r.warm ? 'warmup' : r.drop ? EXTRA[extraOf(r)!].csv : '', i.note ?? '']));
  for (const r of d.runs) rows.push([new Date(r.at).toISOString(), 'Run', r.type, '', '', String(r.sec), '', `${r.km} km ${r.note ?? ''}`.trim()]);
  for (const w of d.weights) rows.push([new Date(w.at).toISOString(), 'Body weight', '', '', String(Math.round(w.kg * 100) / 100), '', '', '']);
  for (const s of d.sleeps) rows.push([new Date(s.at).toISOString(), 'Sleep', '', '', '', String(Math.round((s.up - s.at) / 1000)), '', '']);
  for (const e of d.eats) { const v = unpackN(e.n); rows.push([new Date(e.at).toISOString(), 'Food', e.name, '', '', '', '', `${e.amt}. kcal ${v[0] ?? '?'}, protein ${v[1] ?? '?'} g, carbs ${v[2] ?? '?'} g, fat ${v[3] ?? '?'} g`]); }
  return rows.map(r => r.map(cell).join(',')).join('\n');
}
