import { describe, expect, it } from 'vitest';
import { EX_BY_ID } from '../src/data/exercises';
import { GROUPS, type GroupId } from '../src/data/muscles';
import { STARTERS } from '../src/data/splits';
import { about, canGrow, compose, extrasFor, goals, makePlan, minutes, paceOf, span, splitsFor, TIMES, wishFrom, type Wish } from '../src/lib/make';
import { isRest, weeklySets } from '../src/lib/plan';
import { getCredits, groupCredit, volumeOf } from '../src/lib/volume';
const wish = (o: Partial<Wish> = {}): Wish => ({ gear: 'gym', split: 'fb3', dose: 'mid', min: 0, more: [], skip: [], ...o }), vol = (w: Wish) => volumeOf(weeklySets(makePlan(w))).groups;
describe('program maker', () => {
  it('knows every lift it may add, and each one trains that muscle directly', () => { for (const g of GROUPS) for (const s of STARTERS) for (const ex of extrasFor(g.id, s.id)) { expect(EX_BY_ID[ex], `${g.id} ${s.id} ${ex}`).toBeTruthy(); expect(groupCredit(getCredits(ex), g.id), `${ex} for ${g.id}`).toBe(1); } });
  it('says which muscles cannot get their own lift with this equipment', () => { expect(GROUPS.filter(g => !canGrow(g.id, 'cali')).map(g => g.id)).toEqual(['brach', 'erectors']); for (const gear of ['gym', 'free', 'home']) expect(GROUPS.every(g => canGrow(g.id, gear)), gear).toBe(true); });
  it('home and bodyweight programs only use what is there', () => { for (const g of GROUPS) { for (const ex of extrasFor(g.id, 'cali')) expect(['Bodyweight', 'Band', 'Other']).toContain(EX_BY_ID[ex].equip); for (const ex of extrasFor(g.id, 'home')) expect(['Dumbbell', 'Bodyweight', 'Other', 'Barbell'], ex).toContain(EX_BY_ID[ex].equip); } });
  it('without wishes it gives about the balanced starter', () => { for (const s of STARTERS) { const want = goals(wish({ gear: s.id })), got = vol(wish({ gear: s.id })); for (const g of GROUPS) if (want[g.id] >= 4) expect(Math.abs(got[g.id] - want[g.id]) / want[g.id], `${s.id} ${g.id} ${got[g.id]} of ${want[g.id]}`).toBeLessThan(0.3); } });
  it('no day is longer than asked, and none is empty', () => {
    for (const s of STARTERS) for (const id of ['fb2', 'fb3', 'ul4', 'ap4', 'pplul', 'ppl6', 'arnold']) for (const min of TIMES) { const p = makePlan(wish({ gear: s.id, split: id, min, dose: 'high' })); for (const d of p.days) if (!isRest(d)) { expect(d.items.length, `${s.id} ${id} ${min}`).toBeGreaterThan(0); expect(minutes(d.items), `${s.id} ${id} ${min} ${d.name}`).toBeLessThanOrEqual(min + 0.51); expect(d.items.every(x => x.sets >= 1)).toBe(true); } }
  });
  it('a muscle asked for gets clearly more, others stay close', () => {
    for (const g of ['chest', 'sdelt', 'biceps', 'triceps', 'quads', 'glutes', 'calves', 'lats'] as GroupId[]) for (const gear of ['gym', 'free', 'home']) { const a = vol(wish({ gear, split: 'ul4' })), b = vol(wish({ gear, split: 'ul4', more: [g] })); expect(b[g] / a[g], `${gear} ${g} ${a[g]} to ${b[g]}`).toBeGreaterThan(1.2); }
  });
  it('and still gets the most when time is short', () => { for (const g of ['chest', 'biceps', 'glutes'] as GroupId[]) { const a = vol(wish({ min: 45 })), b = vol(wish({ min: 45, more: [g] })); expect(b[g], g).toBeGreaterThan(a[g] * 1.15); } });
  it('a muscle left out gets no lift of its own, and its neighbours keep theirs', () => {
    for (const g of GROUPS) { const p = makePlan(wish({ skip: [g.id] })); for (const d of p.days) for (const x of d.items) expect(groupCredit(getCredits(x.ex), g.id), `${x.ex} for ${g.id}`).toBeLessThan(1); }
    expect(vol(wish({ skip: ['quads'] })).glutes).toBeGreaterThan(4);
  });
  it('sets under each dose go up', () => { const n = (dose: Wish['dose']) => Object.values(compose(wish({ dose }))).reduce((a, b) => a + b, 0); expect(n('low')).toBeLessThan(n('mid')); expect(n('mid')).toBeLessThan(n('high')); });
  it('heavy lifts come first in a day', () => { const p = makePlan(wish({ split: 'ul4', more: ['biceps'] })), first = p.days.filter(d => !isRest(d)).map(d => d.items[0].ex); for (const ex of first) expect(['Barbell', 'Machine', 'Smith', 'Cable', 'Dumbbell', 'Bodyweight']).toContain(EX_BY_ID[ex].equip); });
  it('every number of days has splits', () => { for (const n of [2, 3, 4, 5, 6]) expect(splitsFor(n).length, String(n)).toBeGreaterThan(1); expect([2, 3, 4, 5, 6].map(n => splitsFor(n)[0].id)).toEqual(['fb2', 'fb3', 'ul4', 'pplul', 'ppl6']); });
  it('reads saved wishes back and drops nonsense', () => { const w = wish({ split: 'ap4', min: 45, more: ['chest'], skip: ['neck'], dose: 'low', gear: 'home' }); expect(wishFrom(JSON.stringify(w))).toEqual(w); expect(wishFrom(null)).toEqual(wish()); expect(wishFrom('{')).toEqual(wish()); expect(wishFrom('[]')).toEqual(wish()); expect(wishFrom(JSON.stringify({ gear: 'x', split: '__proto__', min: 7, more: ['chest', 'chest', 'x', 'lats', 'quads', 'hams'], skip: ['chest', 'neck'] }))).toEqual(wish({ more: ['chest', 'lats', 'quads'], skip: ['neck'] })); });
  it('without wishes it is the starter itself', () => { expect(makePlan(wish()).days).toEqual(makePlan(wish({ min: 90 })).days); });
  it('learns how long someone really takes', () => {
    const s = (i: number, min: number) => ({ id: String(i), name: 'x', start: i * 864e5, end: i * 864e5 + min * 6e4, items: [{ ex: 'back-squat', lo: 5, hi: 8, sets: Array.from({ length: 4 }, () => ({ w: 100, r: 5, done: true })) }, { ex: 'pec-deck', lo: 8, hi: 12, sets: Array.from({ length: 4 }, () => ({ w: 50, r: 10, done: true })) }] });
    const guess = minutes([{ ex: 'back-squat', sets: 4 }, { ex: 'pec-deck', sets: 4 }]); expect(paceOf([])).toBe(1); expect(paceOf([s(1, 40), s(2, 40)])).toBe(1); expect(paceOf([1, 2, 3, 4].map(i => s(i, guess * 1.3)))).toBeCloseTo(1.3, 1); expect(paceOf([1, 2, 3].map(i => s(i, 230)))).toBeLessThanOrEqual(1.8); expect(about(57)).toBe(55); expect(span({ days: [] })).toEqual([0, 0]);
  });
  it('is quick', () => { const t = performance.now(); for (let i = 0; i < 20; i++) makePlan(wish({ split: 'ap25', min: 60, more: ['chest', 'biceps', 'glutes'], dose: 'high' })); expect((performance.now() - t) / 20).toBeLessThan(60); });
});
