import { NUTRIENTS, N_AT } from '../data/nutrients';
/** Amounts in the order of NUTRIENTS. Null was never measured, which is not the same as none. */
export type Amounts = (number | null)[];
export interface Food { id: string; name: string; /** Packed amounts per 100 g. */ n: string; /** Portions: a name and its grams. */ por: [string, number][]; at: number; /** Barcode. */ code?: string; /** Made of other foods. */ meal?: true }
export interface Eat { id: string; at: number; name: string; /** Grams, 0 for a quick entry. */ g: number; /** What was picked, such as "2 x 1 large". */ amt: string; /** Packed amounts for everything eaten here. */ n: string; /** The food it came from. */ ref?: string }
export interface Aims { kcal: number | null; protein: number | null; carbs: number | null; fat: number | null; /** Hours of sleep. */ sleep: number; /** Targets from before, each valid until its day began, oldest first. */ was?: OldAims[] }
export interface OldAims { to: number; kcal: number | null; protein: number | null; sleep: number }
export const NO_AIMS: Aims = { kcal: null, protein: null, carbs: null, fat: null, sleep: 8 };
const tidy = (x: number) => (x === 0 ? '0' : String(x >= 100 ? Math.round(x) : Number(x.toPrecision(3))));
export const pack = (a: Amounts): string => NUTRIENTS.map((_, i) => (a[i] === null || a[i] === undefined || !Number.isFinite(a[i]!) || a[i]! < 0 ? '' : tidy(a[i]!))).join(',').replace(/,+$/, '');
export const unpackN = (s: string): Amounts => { const p = s.split(','); return NUTRIENTS.map((_, i) => { const v = p[i] ? Number(p[i]) : NaN; return Number.isFinite(v) && v >= 0 ? v : null; }); };
export const scale = (a: Amounts, by: number): Amounts => a.map(x => (x === null ? null : x * by));
/** `known` is how many of the foods have a value, so a gap in the data is never shown as a shortage. */
export function sum(list: Eat[]): { n: Amounts; known: number[] } {
  const n: Amounts = NUTRIENTS.map(() => null), known = NUTRIENTS.map(() => 0);
  for (const e of list) unpackN(e.n).forEach((v, i) => { if (v !== null) { n[i] = (n[i] ?? 0) + v; known[i]++; } });
  return { n, known };
}
export const kcalOf = (p: number, c: number, f: number) => p * 4 + c * 4 + f * 9;
export const of = (a: Amounts, id: string) => a[N_AT[id]] ?? 0;
export const dayKey = (at: number) => { const d = new Date(at); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
export const show = (x: number | null, unit: string) => (x === null ? 'no data' : `${x >= 100 ? Math.round(x) : x >= 10 ? Math.round(x * 10) / 10 : Math.round(x * 100) / 100} ${unit}`);
/** The lowest target Halfset takes, and the least a day has to have to count. */
export const FLOOR = 1200;
/** The targets of that day. A target changed today never rewrites what came before. */
export const aimsAt = (a: Aims, at: number): Pick<Aims, 'kcal' | 'protein' | 'sleep'> => a.was?.find(w => at < w.to) ?? a;
export function changeAims(a: Aims, p: Partial<Aims>, now: number): Aims {
  const next = { ...a, ...p }; if (next.kcal === a.kcal && next.protein === a.protein && next.sleep === a.sleep) return next;
  const d = new Date(now); d.setHours(0, 0, 0, 0); const to = d.getTime(), was = a.was ?? [];
  return was.at(-1) && was.at(-1)!.to >= to ? next : { ...next, was: [...was, { to, kcal: a.kcal, protein: a.protein, sleep: a.sleep }].slice(-100) };
}
/** Eating far too little counts as a miss, exactly like eating far too much. Null when nothing was logged or no target is set. */
export function onTarget(list: Eat[], a: Pick<Aims, 'kcal' | 'protein'>): boolean | null {
  if (!list.length || (!a.kcal && !a.protein)) return null;
  // Only the first two amounts count here, so the other thirty are not read.
  let k = 0, p = 0; for (const e of list) { const x = e.n.split(',', 2); k += Number(x[0]) || 0; p += Number(x[1]) || 0; }
  return k >= FLOOR && (!a.kcal || (k >= a.kcal * 0.88 && k <= a.kcal * 1.12)) && (!a.protein || p >= a.protein * 0.9);
}

/* The built-in list. */
export interface Entry { id: string; name: string; group: number; n: string; por: string; key: string; /** Shown before the long official name. */ plain?: string }
export interface Book { groups: string[]; all: Entry[]; by: Map<string, Entry> }
const plainText = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9%.]+/g, ' ').trim();
const bookRow = (r: string, plain: Record<string, string>) => { const [id, name, g, n, por] = r.split('|'), p = plain[id]; return { id: `u${id}`, name, group: Number(g), n: n ?? '', por: por ?? '', key: ` ${plainText(p ? `${p} ${name}` : name)}`, ...(p ? { plain: p } : {}) }; };
export function readBook(text: string, plain: Record<string, string> = {}): Book {
  const [head, ...rows] = text.split('\n'), all = rows.filter(Boolean).map(r => bookRow(r, plain)); return { groups: head.split(';'), all, by: new Map(all.map(e => [e.id, e])) };
}
/** The same in small bites, so the screen keeps answering while 7,448 foods are read. */
export async function readBookGently(text: string, plain: Record<string, string> = {}): Promise<Book> {
  const [head, ...rows] = text.split('\n'), all: Book['all'] = [], by: Book['by'] = new Map(); let t = Date.now();
  for (const r of rows) { if (!r) continue; const e = bookRow(r, plain); all.push(e); by.set(e.id, e); if (all.length % 50 === 0 && Date.now() - t > 12) { await new Promise(f => setTimeout(f, 0)); t = Date.now(); } }
  return { groups: head.split(';'), all, by };
}
export const toFood = (e: Entry): Food => ({ id: e.id, name: e.plain ?? e.name, n: e.n, at: 0, por: e.por ? e.por.split(';').map(x => { const i = x.lastIndexOf('~'); return [x.slice(0, i), Number(x.slice(i + 1))] as [string, number]; }).filter(x => x[1] > 0) : [] });
const SAME: Record<string, string> = { yoghurt: 'yogurt', prawn: 'shrimp', prawns: 'shrimp', aubergine: 'eggplant', courgette: 'zucchini', mince: 'ground', oatmeal: 'oats', porridge: 'oats', chips: 'chips', fries: 'french fried', coriander: 'coriander', rocket: 'arugula', chickpea: 'chickpeas', garbanzo: 'chickpeas', soda: 'carbonated', whey: 'whey', fibre: 'fiber', maize: 'corn', peanutbutter: 'peanut butter', capsicum: 'peppers', swede: 'rutabagas', beetroot: 'beets' };
const stem = (w: string) => (w.length > 4 && /[^s]s$/.test(w) ? w.replace(/(?<=(o|ch|sh|x))es$|s$/, '') : w);
/** Every word has to be there, at the start of a word. Plain and short names first, brands and restaurants last. */
export function find(q: string, book: Book | null, own: Food[], recent: string[] = [], limit = 60): Food[] {
  const words = plainText(q).split(' ').filter(Boolean).flatMap(w => (SAME[w] ?? w).split(' ')).map(stem); if (!words.length) return [];
  const hit = (key: string) => words.every(w => key.includes(` ${w}`)), used = new Set(recent);
  const mine = own.filter(f => hit(` ${plainText(f.name)}`)).sort((a, b) => Number(used.has(b.id)) - Number(used.has(a.id)) || b.at - a.at);
  const poor = new Set((book?.groups ?? []).flatMap((g, i) => (/American Indian|Restaurant|Fast Foods|Meals, Entrees/.test(g) ? [i] : [])));
  const rest = (book?.all ?? []).filter(e => hit(e.key)).map(e => ({ e, s: (used.has(e.id) ? 60 : 0) + (e.plain ? 30 + (stem(plainText(e.plain)) === words.join(' ') ? 20 : plainText(e.plain).startsWith(words[0]) ? 8 : 0) : 0) + (e.key.startsWith(` ${words[0]}`) ? 14 : 0) - e.name.length / 9 - (poor.has(e.group) ? 10 : 0) - (/[A-Z]{4,}/.test(e.name) ? 9 : 0) })).sort((a, b) => b.s - a.s || (a.e.id < b.e.id ? -1 : 1));
  return [...mine, ...rest.slice(0, limit).map(x => toFood(x.e))].slice(0, limit);
}
export const portion = (f: Food, g: number, amt: string, at: number, id: string): Eat => ({ id, at, name: f.name, g: Math.round(g * 10) / 10, amt, n: pack(scale(unpackN(f.n), g / 100)), ...(f.id ? { ref: f.id } : {}) });
/** One serving of everything ticked, saved as a food of its own. */
export function mealOf(name: string, list: Eat[], id: string, at: number): Food {
  // Quick entries have no grams. A meal still needs a weight, so they count as 100 g.
  const g = list.reduce((s, e) => s + (e.g || 100), 0), { n } = sum(list);
  // What is unknown for a real share of the meal stays unknown, so a gap never looks like a full measurement.
  const all = of(n, 'kcal'); NUTRIENTS.forEach((x, i) => { if (['kcal', 'protein', 'carbs', 'fat'].includes(x.id)) return; const gap = list.reduce((s, e) => { const u = unpackN(e.n); return s + (u[i] === null ? of(u, 'kcal') : 0); }, 0); if (gap > all * 0.1) n[i] = null; });
  return { id, name, n: pack(scale(n, 100 / g)), por: [['1 serving', Math.round(g * 10) / 10]], at, meal: true };
}
/** What was eaten most lately, once each. */
export function recents(eats: Eat[], limit = 30): Eat[] { const seen = new Set<string>(), out: Eat[] = []; for (let i = eats.length - 1; i >= 0 && out.length < limit; i--) { const k = eats[i].ref ?? eats[i].name; if (!seen.has(k)) { seen.add(k); out.push(eats[i]); } } return out; }
/** Protein many lifters aim for, from body weight. */
export const proteinFor = (kg: number) => Math.round((kg * 1.6) / 5) * 5;
