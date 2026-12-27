import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NUTRIENTS, N_AT } from '../src/data/nutrients';
import { PLAIN } from '../src/data/plainFoods';
import { askable, cleanCode, goodCode, longCode, lookUp, readHits, readProduct, searchFoods } from '../src/lib/barcode';
import { parseClock } from '../src/lib/clock';
import { changeAims, find, kcalOf, NO_AIMS, mealOf, of, onTarget, pack, portion, readBook, recents, scale, sum, toFood, unpackN, type Eat } from '../src/lib/food';
import { BANDS, bandFor, brain, form, FORMS, lungs, muscleGrowth, nextBand, stomach } from '../src/lib/growth';
import type { Session } from '../src/lib/log';
import { logSkill } from '../src/lib/session';
import { drift, hm, perDay, wrongNight } from '../src/lib/sleep';
import { restore, get, safeData, set, toCsv, wipe } from '../src/lib/store';
import { apply, merge, readDoc, toDoc } from '../src/lib/sync';
import { EMPTY_LIB } from '../src/lib/volume';

vi.mock('expo-sqlite/localStorage/install', () => ({}));
const D = 864e5, H = 36e5, NOW = new Date(2026, 11, 26, 12).getTime(), book = readBook(readFileSync('assets/data/foods.bin', 'utf8'), PLAIN), food = (n: string) => find(n, book, [])[0];
describe('food list', () => {
  it('has every food, and every everyday name points at one', () => { expect(book.all.length).toBe(7448); for (const id of Object.keys(PLAIN)) expect(book.by.has(`u${id}`), `${id} ${PLAIN[id]}`).toBe(true); });
  it('has calories that fit protein, carbs and fat', () => { const odd = book.all.filter(e => { const a = unpackN(e.n), k = of(a, 'kcal'), x = kcalOf(of(a, 'protein'), of(a, 'carbs'), of(a, 'fat')); return Math.abs(k - x) > 60 + k * 0.35; }); expect(odd.length).toBeLessThan(book.all.length * 0.02); });
  it('puts the plain food first', () => { expect(food('banana').name).toBe('Banana'); expect(food('chicken breast').name).toMatch(/^Chicken breast/); expect(food('egg').name).toMatch(/^Egg/i); expect(food('rice').name).toMatch(/rice/i); expect(food('oats').name).toMatch(/oat/i); });
  it('offers one banana before a mashed cup', () => { expect(food('banana').por[0]).toEqual(['1 medium', 118]); });
  it('has clean portions', () => { for (const e of book.all) for (const [n, g] of toFood(e).por) { expect(g).toBeGreaterThan(0); expect(n).not.toMatch(/[(~|;]|^\./); } });
  it('finds nothing for nonsense and survives symbols', () => { expect(find('zzqqxx', book, [])).toEqual([]); expect(() => find('(*+?[', book, [])).not.toThrow(); expect(() => find('', null, [])).not.toThrow(); });
});
describe('adding food up', () => {
  const eat = (id: string, n: (number | null)[], at = NOW): Eat => ({ id, at, name: id, g: 100, amt: '', n: pack(n) });
  it('keeps "not measured" apart from none', () => { const a = NUTRIENTS.map(() => null as number | null); a[0] = 100; const b = NUTRIENTS.map(() => 0 as number | null); const { n, known } = sum([eat('a', a), eat('b', b)]); expect(n[0]).toBe(100); expect(known[N_AT.iron]).toBe(1); expect(sum([eat('a', a)]).n[N_AT.iron]).toBeNull(); });
  it('packs and unpacks without losing anything that matters', () => { for (const e of book.all.slice(0, 300)) { const a = unpackN(e.n), b = unpackN(pack(a)); a.forEach((x, i) => (x === null ? expect(b[i]).toBeNull() : expect(Math.abs(b[i]! - x)).toBeLessThanOrEqual(x * 0.006 + 0.001))); } });
  it('scales a portion', () => { const e = portion(food('banana'), 236, '2 x 1 medium', NOW, 'x'); expect(of(unpackN(e.n), 'kcal')).toBeCloseTo(210, 0); });
  it('a meal is worth the same as its parts', () => { const l = [portion(food('banana'), 118, '', NOW, '1'), { ...portion(food('oats'), 60, '', NOW, '2') }], m = mealOf('Breakfast', l, 'm', NOW), back = scale(unpackN(m.n), m.por[0][1] / 100); expect(of(back, 'kcal')).toBeCloseTo(of(sum(l).n, 'kcal'), -1); });
  it('lists each food once, newest first', () => { expect(recents([eat('a', [1]), eat('b', [1]), eat('a', [1])]).map(e => e.name)).toEqual(['a', 'b']); });
  it('eating far too little is not a good day', () => { const aims = { kcal: 2500, protein: null, carbs: null, fat: null, sleep: 8 }; expect(onTarget([eat('a', [900])], aims)).toBe(false); expect(onTarget([eat('a', [2450])], aims)).toBe(true); expect(onTarget([eat('a', [3400])], aims)).toBe(false); });
});
describe('barcodes', () => {
  it('checks the last digit', () => { expect(goodCode('3017620422003')).toBe(true); expect(goodCode('3017620422004')).toBe(false); expect(cleanCode('036000291452')).toBe('0036000291452'); expect(goodCode('036000291452')).toBe(true); expect(goodCode('abc')).toBe(false); });
  it('writes short American codes out', () => { expect(longCode('04252614')).toBe('042100005264'); expect(goodCode(longCode('04252614'))).toBe(true); expect(longCode('01234565')).toBe('012345000065'); expect(goodCode('012345000065')).toBe(true); expect(longCode('3017620422003')).toBe('3017620422003'); });
  it('turns grams into the units we show', () => { const f = readProduct({ product: { product_name: 'X', nutriments: { 'energy-kcal_100g': 100, proteins_100g: 5, sodium_100g: 0.4 } } }, '1')!; expect(of(unpackN(f.n), 'sodium')).toBeCloseTo(400, 0); });
  it('refuses junk', () => { for (const x of [null, {}, [], 'x', { product_name: 'A' }, { product_name: 'A', nutriments: { 'energy-kcal_100g': 'NaN' } }, { product_name: 'A', nutriments: { 'energy-kcal_100g': -4 } }]) { expect(readProduct(x, '1')).toBeNull(); expect(readProduct({ product: x }, '1')).toBeNull(); } });
  it('tells offline, unknown and busy apart', async () => { const r = (s: number, b: unknown = {}) => (async () => new Response(JSON.stringify(b), { status: s })) as unknown as typeof fetch; expect(await lookUp('3017620422003', (async () => { throw new TypeError('x'); }) as unknown as typeof fetch)).toEqual({ why: 'offline' }); expect(await lookUp('3017620422003', r(404))).toEqual({ why: 'unknown' }); expect(await lookUp('3017620422003', r(503))).toEqual({ why: 'busy' }); });
});
describe('searching packaged foods', () => {
  const hit = (name: string, kcal: number | string | null = 60, more: Record<string, unknown> = {}) => ({ code: '5400119538442', product_name: name, brands: ['xx:la-boulangere'], serving_quantity: 45, nutriments: kcal === null ? {} : { 'energy-kcal_100g': kcal, proteins_100g: 11, sodium_100g: 0.08 }, _score: 10, ...more });
  const says = (b: unknown, status = 200) => { const asked: string[] = []; return { asked, get: (async (u: string) => { asked.push(u); return new Response(JSON.stringify(b), { status }); }) as unknown as typeof fetch }; };
  it('sends plain words only', () => { expect(askable('  Skyr "nature" AND (brand:arla) ~2 \\ */ 0% ')).toBe('skyr nature and brand arla 2 0%'); expect(askable('Crème fraîche')).toBe('crème fraîche'); expect(askable("m&m's")).toBe("m m's"); expect(askable('😀 *')).toBe(''); expect(askable('a'.repeat(300))).toHaveLength(80); });
  it('reads names, brands, servings and amounts', () => { const [f] = readHits({ hits: [hit('Pain au chocolat')] }); expect(f.name).toBe('Pain au chocolat, La Boulangere'); expect(f.por).toEqual([['1 serving', 45]]); expect(f.code).toBe('5400119538442'); expect(of(unpackN(f.n), 'sodium')).toBeCloseTo(80, 0); expect(readHits({ hits: [hit('Skyr', 60, { brands: ['xx:Arla'], code: 'x' })] })[0]).toMatchObject({ name: 'Skyr, Arla' }); expect(readHits({ hits: [hit('Skyr Arla', 60, { brands: ['xx:arla'] })] })[0].name).toBe('Skyr Arla'); });
  it('drops junk and doubles, and puts what many people scan first', () => {
    expect(readHits({ hits: [hit('A', null), hit('B', 'x'), hit(''), null, 7, { product_name: 'C' }, hit('D', 1555)] })).toEqual([]); for (const x of [null, {}, { hits: 'x' }, 'x']) expect(readHits(x)).toEqual([]);
    expect(readHits({ hits: [hit('Skyr'), hit('SKYR', 60.4, { code: '3017620422003' }), hit('Skyr nature', 57, { _score: 9.5, unique_scans_n: 1075 })] }).map(f => f.name)).toEqual(['Skyr nature, La Boulangere', 'Skyr, La Boulangere']);
  });
  it('asks once per word, at most nine times a minute, and tells what went wrong', async () => {
    const a = says({ hits: [hit('Skyr')] }), t = 1e12; const r = await searchFoods('Skyr!', 'fr', a.get, t); expect('foods' in r && r.foods).toHaveLength(1); expect(a.asked[0]).toContain('q=skyr&langs=fr&langs=en&page_size=50'); await searchFoods('skyr', 'fr', a.get, t); expect(a.asked).toHaveLength(1); expect(await searchFoods('?!', 'en', a.get, t)).toEqual({ foods: [] }); expect(a.asked).toHaveLength(1);
    expect(await searchFoods('busy one', 'en', says({}, 503).get, t)).toEqual({ why: 'busy' }); expect(await searchFoods('no net', 'xx1', (async () => { throw new TypeError('x'); }) as unknown as typeof fetch, t)).toEqual({ why: 'offline' });
    for (let i = 0; i < 6; i++) await searchFoods(`word ${i}`, 'en', a.get, t); expect(await searchFoods('one more', 'en', a.get, t + 59e3)).toEqual({ why: 'wait' }); expect('foods' in (await searchFoods('one more', 'en', a.get, t + 61e3))).toBe(true);
  });
});
describe('sleep', () => {
  const night = (ago: number, h = 8, start = 23) => { const d = new Date(NOW - ago * D); d.setHours(start, 0, 0, 0); d.setDate(d.getDate() - 1); return { id: `${ago}`, at: d.getTime(), up: d.getTime() + h * H }; };
  it('reads times the way people write them', () => { expect(['23:10', '2310', '7', '11.10 pm', '12 am', '12:30 PM', '7:05am', '24:00'].map(parseClock)).toEqual([1390, 1390, 420, 1390, 0, 750, 425, 0]); expect(['', '25', '7:75', '13 pm', 'x', '0 am'].map(parseClock)).toEqual([null, null, null, null, null, null]); });
  it('shows hours', () => { expect([8, 7.75, 0, 7.999].map(hm)).toEqual(['8 h', '7 h 45', '0 h', '8 h']); });
  it('refuses nights that cannot be', () => { const a = night(0); expect(wrongNight({ ...a, id: 'new' }, [a], NOW)).toMatch(/overlap/); expect(wrongNight(a, [a], NOW)).toBeNull(); expect(wrongNight({ at: NOW, up: NOW - 1 }, [], NOW)).toBeTruthy(); expect(wrongNight({ at: NOW - 20 * H, up: NOW }, [], NOW)).toMatch(/16/); });
  it('counts a nap with its day', () => { const nap = { id: 'n', at: NOW - 2 * H, up: NOW - H }; expect(perDay([night(0), nap], NOW, 1)[0]).toBeCloseTo(9); });
  it('bedtime around midnight does not count as a day apart', () => { expect(drift([night(0, 7, 23), night(1, 7, 24), night(2, 7, 23), night(3, 7, 24)])!).toBeLessThan(40); });
});
describe('growing', () => {
  const lift = (ago: number, sets: number): Session => ({ id: `s${ago}`, name: 'x', start: NOW - ago * D, end: NOW - ago * D + H, items: [{ ex: 'incline-smith-press', lo: 6, hi: 10, sets: Array.from({ length: sets }, () => ({ w: 60, r: 8, done: true })) }] } as Session), chest = (l: Session[], now = NOW) => muscleGrowth(l, EMPTY_LIB, now).muscles.chest_up ?? 0;
  it('one monster session does almost nothing next to steady weeks', () => { const once = chest([lift(3, 40)]), steady = chest(Array.from({ length: 20 }, (_, i) => lift(i * 7 + 1, 8))); expect(once).toBeLessThan(0.08); expect(steady).toBeGreaterThan(once * 6); });
  it('a week off takes nothing, and a year off does not reset it', () => { const l = Array.from({ length: 40 }, (_, i) => lift(i * 7 + 1, 8)), full = chest(l); expect(chest(l, NOW + 7 * D)).toBeGreaterThanOrEqual(full * 0.999); expect(chest(l, NOW + 365 * D)).toBeGreaterThanOrEqual(full * 0.59); });
  it('never leaves 0 to 1', () => { const l = Array.from({ length: 300 }, (_, i) => lift(i * 3, 30)); for (const x of Object.values(muscleGrowth(l, EMPTY_LIB, NOW).muscles)) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1); } });
  it('is empty for someone new', () => { expect(lungs([], NOW).built).toBe(0); expect(brain([], NO_AIMS, NOW).built).toBe(0); expect(stomach([], { kcal: null, protein: null, carbs: null, fat: null, sleep: 8 }, NOW).built).toBe(0); expect(bandFor(0)).toBe(-1); });
  it('starving does not feed the stomach', () => { const aims = { kcal: 2500, protein: null, carbs: null, fat: null, sleep: 8 }, days = (k: number) => Array.from({ length: 40 }, (_, i) => ({ id: `${i}`, at: NOW - i * D, name: 'x', g: 0, amt: '', n: `${k}` })); expect(stomach(days(700), aims, NOW).built).toBe(0); expect(stomach(days(2500), aims, NOW).built).toBeGreaterThan(0.2); });
  it('everyone starts as a cat, and a polar bear takes all parts', () => { const p = { body: 0, steps: 0, lungs: 0, brain: 0, stomach: 0 }; expect(form(p, []).tier).toBe(0); expect(form({ ...p, body: 1 }, []).tier).toBeLessThan(3); expect(form({ body: 1, steps: 40, lungs: 1, brain: 1, stomach: 1 }, [])).toEqual({ score: 1, tier: 5, next: null }); const off = ['skills', 'run', 'food', 'sleep']; expect(form({ ...p, body: 1 }, off).tier).toBe(2); expect(form({ ...p, body: 1, lungs: 1 }, ['skills', 'food', 'sleep']).tier).toBe(4); expect(form({ ...p, body: 0.85, lungs: 0.85, brain: 0.85 }, ['skills', 'food']).tier).toBe(5); expect(FORMS.map(f => f.at)).toEqual([...FORMS.map(f => f.at)].sort((a, b) => a - b)); });
  it('nobody jumps past dog in one week', () => { const p = { body: chest([lift(1, 40), lift(3, 40), lift(5, 40)]), steps: 3, lungs: 0.05, brain: 0.12, stomach: 0.12 }; expect(form(p, []).tier).toBeLessThanOrEqual(1); });
  it('two phones keep the higher animal', () => { set({ tier: 2 }); const a = toDoc(get()), b = readDoc({ ...a, tier: 1 }); expect(merge(b, a).tier).toBe(2); expect(merge(a, b).tier).toBe(2); expect(safeData({ v: 1, tier: 99 }).tier).toBeLessThanOrEqual(5); });
  it('an old backup never takes an animal away', () => { set({ tier: 4 }); expect(restore(safeData({ v: 1, tier: 1 }))).toBe(true); expect(get().tier).toBe(4); expect(restore(safeData({ v: 1 }))).toBe(true); expect(get().tier).toBe(4); });
  it('bandanas come in order', () => { expect(BANDS.map(b => b.at)).toEqual([...BANDS.map(b => b.at)].sort((a, b) => a - b)); expect(bandFor(999)).toBe(BANDS.length - 1); expect(nextBand(999)).toBeNull(); });
});
describe('skill sets', () => {
  beforeEach(() => { set({ sessions: [], active: null }); });
  it('share one session a day', () => { logSkill('pull-up', 8, 10, NOW); logSkill('pull-up', 9, 10, NOW + 60000); logSkill('l-sit', 12, 20, NOW + 120000); logSkill('pull-up', 9, 10, NOW + D); const s = get().sessions; expect(s.length).toBe(2); expect(s[0].items.map(i => i.sets.length)).toEqual([2, 1]); });
});
describe('keeping food, sleep and paths', () => {
  const eat = { id: 'e1', at: NOW, name: 'Rice, "white"', g: 150, amt: '150 g', n: '195,4', ref: 'u1' }, nightOne = { id: 'n1', at: NOW - 9 * H, up: NOW - H };
  beforeEach(() => { wipe(); });
  it('survives a backup and a restore', () => { set({ eats: [eat], sleeps: [nightOne], aims: { kcal: 2600, protein: 150, carbs: null, fat: null, sleep: 7.5 }, hide: ['run'], wear: 1, trees: [{ id: 't1', name: 'Mine', at: NOW, steps: [{ ex: 'pull-up', target: 5 }] }] }); const d = safeData(JSON.parse(JSON.stringify(get()))); for (const k of ['eats', 'sleeps', 'aims', 'hide', 'wear', 'trees'] as const) expect(d[k], k).toEqual(get()[k]); });
  it('two phones keep both meals, and a deletion stays deleted', () => { set({ eats: [eat] }); const a = toDoc(get()), b = readDoc({ ...a, eats: [...a.eats, { ...eat, id: 'e2' }], sleeps: [nightOne] }), m = merge(a, b); expect(m.eats.map(e => e.id).sort()).toEqual(['e1', 'e2']); expect(m.sleeps).toHaveLength(1); set(d => apply(d, m)); set(d => ({ eats: d.eats.filter(e => e.id !== 'e1') })); expect(merge(toDoc(get()), b).eats.map(e => e.id)).toEqual(['e2']); });
  it('throws out what cannot be true', () => { const d = safeData({ v: 1, eats: [eat, { ...eat, id: 'x', n: 5 }, { ...eat, id: 'y', at: 'soon' }, null], sleeps: [nightOne, { id: 'z', at: NOW, up: NOW - H }], aims: { kcal: 300, protein: 'lots' }, hide: ['run', 'constructor'], trees: [{ id: 't', name: 'x', steps: 'no' }], bed: 'x' }); expect(d.eats.length).toBeLessThanOrEqual(2); expect(d.sleeps).toHaveLength(1); expect(d.aims.kcal).toBeNull(); expect(d.hide).toEqual(['run']); expect(d.bed).toBeNull(); });
  it('writes food and sleep to the CSV without breaking it', () => { set({ eats: [eat], sleeps: [nightOne] }); const csv = toCsv(get(), x => x); expect(csv).toContain('"Rice, ""white"""'); expect(csv).toMatch(/Sleep/); });
  it('stays quick with three years of meals', () => { const l = Array.from({ length: 13000 }, (_, i) => ({ ...eat, id: `e${i}`, at: NOW - i * 2 * H })); const t = performance.now(); stomach(l, { kcal: 2600, protein: null, carbs: null, fat: null, sleep: 8 }, NOW); recents(l); expect(performance.now() - t).toBeLessThan(400); });
});
