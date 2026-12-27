import { NUTRIENTS } from '../data/nutrients';
import { cleanText } from './log';
import { pack, type Amounts, type Food } from './food';
/** Their name for each amount. They store everything in grams, so mg and µg are worked out here. */
const THEIRS: Record<string, string> = { protein: 'proteins', carbs: 'carbohydrates', fat: 'fat', fiber: 'fiber', sugar: 'sugars', sat: 'saturated-fat', mono: 'monounsaturated-fat', poly: 'polyunsaturated-fat', trans: 'trans-fat', omega3: 'omega-3-fat', chol: 'cholesterol', sodium: 'sodium', potassium: 'potassium', calcium: 'calcium', iron: 'iron', magnesium: 'magnesium', phosphorus: 'phosphorus', zinc: 'zinc', copper: 'copper', manganese: 'manganese', selenium: 'selenium', a: 'vitamin-a', c: 'vitamin-c', d: 'vitamin-d', e: 'vitamin-e', k: 'vitamin-k', b1: 'vitamin-b1', b2: 'vitamin-b2', b3: 'vitamin-pp', b5: 'pantothenic-acid', b6: 'vitamin-b6', b9: 'vitamin-b9', b12: 'vitamin-b12', choline: 'choline', caffeine: 'caffeine' };
const TOP = { g: 100, mg: 100_000, 'µg': 1e8, kcal: 950 };
const num = (x: unknown) => { const v = typeof x === 'string' && x.trim() ? Number(x) : x; return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null; };
export const cleanCode = (s: string) => { const d = s.replace(/\D/g, ''); return d.length === 12 ? `0${d}` : d; };
/** Digits only, with a last digit that proves it was read right. */
/** The short barcode on small American packs, written out in full. */
export function longCode(s: string): string { const m = s.match(/^([01])(\d{5})(\d)(\d)$/); if (!m) return s; const [, n, d, e, c] = m; return e < '3' ? `${n}${d.slice(0, 2)}${e}0000${d.slice(2)}${c}` : e === '3' ? `${n}${d.slice(0, 3)}00000${d.slice(3)}${c}` : e === '4' ? `${n}${d.slice(0, 4)}00000${d[4]}${c}` : `${n}${d}0000${e}${c}`; }
export const goodCode = (s: string) => { if (!/^(\d{8}|\d{12,14})$/.test(s)) return false; const d = [...s].map(Number), last = d.pop()!; return (10 - (d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0) % 10)) % 10 === last; };
type Found = Omit<Food, 'id' | 'at'>;
/** The search writes brands as "xx:la-boulangere", a product page as "La Boulangère, Another". */
const brandOf = (b: unknown): string => { const x = String((Array.isArray(b) ? b[0] : typeof b === 'string' ? b.split(',')[0] : '') ?? '').replace(/^[a-z]{2}:/, '').trim(); return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(x) ? x.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ') : x; };
function foodFrom(p: any, code: string): Found | null {
  const v = p?.nutriments; if (!p || typeof v !== 'object' || !v) return null;
  const kcal = num(v['energy-kcal_100g']) ?? ((x: number | null) => (x === null ? null : x / 4.184))(num(v['energy-kj_100g']) ?? num(v['energy_100g'])); if (kcal === null || kcal > TOP.kcal) return null;
  const n: Amounts = NUTRIENTS.map(x => { if (x.id === 'kcal') return kcal; const g = THEIRS[x.id] ? num(v[`${THEIRS[x.id]}_100g`]) : null; if (g === null) return null; const y = g * (x.unit === 'mg' ? 1000 : x.unit === 'µg' ? 1e6 : 1); return y > TOP[x.unit] ? null : y; });
  const brand = brandOf(p.brands), title = typeof p.product_name === 'string' ? p.product_name.trim() : '', name = cleanText([title, title.toLowerCase().includes(brand.toLowerCase()) ? '' : brand].filter(Boolean).join(', '), 110).trim(); if (!name) return null;
  const s = num(p.serving_quantity); return { name, n: pack(n), ...(code ? { code } : {}), por: s && s >= 1 && s <= 2000 ? [['1 serving', Math.round(s * 10) / 10]] : [] };
}
export const readProduct = (raw: any, code: string): Found | null => foodFrom(raw?.product, code);
export type Looked = { food: Found } | { why: 'offline' | 'unknown' | 'busy' };
/** They ask apps to say who they are. A browser says that itself. */
const WHO: RequestInit = typeof document === 'undefined' ? { headers: { 'User-Agent': 'Halfset/1.0 (training app; app.halfset.log)' } } : {};
/** Asks Open Food Facts about one barcode. Only the number is sent. */
export async function lookUp(code: string, get: typeof fetch = fetch): Promise<Looked> {
  const c = new AbortController(), h = setTimeout(() => c.abort(), 12000);
  try {
    const r = await get(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,nutriments,serving_quantity`, { ...WHO, signal: c.signal });
    if (r.status === 404) return { why: 'unknown' }; if (!r.ok) return { why: 'busy' };
    const food = readProduct(await r.json(), code); return food ? { food } : { why: 'unknown' };
  } catch { return { why: 'offline' }; } finally { clearTimeout(h); }
}
/** Only words. Signs that mean something to their search are taken out. */
export const askable = (q: string): string => q.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}%' ]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
/** Products from a search, without the ones that say nothing about calories or are there twice. Ones many people scanned come first among equals. */
export function readHits(raw: any): Found[] {
  const seen = new Set<string>(), hits: any[] = Array.isArray(raw?.hits) ? raw.hits : [];
  return hits.flatMap(h => { const f = typeof h?.product_name === 'string' && h.product_name.trim() ? foodFrom(h, typeof h?.code === 'string' && /^\d{8,14}$/.test(h.code) ? h.code : '') : null; return f ? [{ f, rank: (num(h._score) ?? 0) + Math.log10(1 + (num(h.unique_scans_n) ?? 0)) * 2 }] : []; })
    .sort((a, b) => b.rank - a.rank).map(x => x.f).filter(f => { const k = `${f.name.toLowerCase()}|${f.n.split(',')[0].split('.')[0]}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 25);
}
const known = new Map<string, Found[]>(); let asked: number[] = [];
/** Looks a food up by name at Open Food Facts, only when asked to. They allow ten searches a minute, so it never runs while someone types. */
export async function searchFoods(q: string, lang: string, get: typeof fetch = fetch, now = Date.now()): Promise<{ foods: Found[] } | { why: 'offline' | 'busy' | 'wait' }> {
  const words = askable(q); if (!words) return { foods: [] }; const have = known.get(words); if (have) return { foods: have };
  asked = asked.filter(t => now - t < 60000 && t <= now); if (asked.length >= 9) return { why: 'wait' }; asked.push(now);
  const c = new AbortController(), h = setTimeout(() => c.abort(), 15000), langs = [...new Set([/^[a-z]{2}$/.test(lang) ? lang : 'en', 'en'])].map(x => `&langs=${x}`).join('');
  try {
    const r = await get(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(words)}${langs}&page_size=50&fields=code,product_name,brands,nutriments,serving_quantity,unique_scans_n`, { ...WHO, signal: c.signal });
    if (!r.ok) return { why: 'busy' }; const foods = readHits(await r.json()); known.set(words, foods); if (known.size > 20) known.delete(known.keys().next().value!); return { foods };
  } catch { return { why: 'offline' }; } finally { clearTimeout(h); }
}
