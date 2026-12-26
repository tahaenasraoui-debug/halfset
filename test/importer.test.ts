import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../src/data/exercises';
import { matchExercise, parseProgram, readScheme, toRows, type TextLine } from '../src/lib/importer';

/** Real reader output for the drawn screenshots in test/shots. */
function ocr(name: string): string[] {
  const L: Record<string, TextLine & { r: number }> = {};
  for (const row of readFileSync(new URL(`./shots/${name}.tsv`, import.meta.url), 'utf8').split('\n').slice(1)) {
    const c = row.split('\t'); if (c[0] !== '5' || !c[11]?.trim()) continue;
    const k = c.slice(1, 5).join(), x = +c[6], y = +c[7], w = +c[8], h = +c[9];
    if (!L[k]) L[k] = { text: c[11], x, y, w, h, r: x + w }; else { const l = L[k]; l.text += ' ' + c[11]; l.y = Math.min(l.y, y); l.h = Math.max(l.h, h); }
  }
  return toRows(Object.values(L));
}
const flat = (n: string) => { const d = parseProgram([ocr(n)], EXERCISES); if (process.env.SHOW) console.log(n, ocr(n), JSON.stringify(d.map(x => [x.name, x.items.map(i => [i.raw, i.ex, +i.score.toFixed(2), i.sets, i.lo, i.hi, i.sure])]))); return d; };
const brief = (d: ReturnType<typeof flat>) => d.map(x => [x.name, x.items.map(i => `${i.ex} ${i.sets}x${i.lo}-${i.hi}`)]);

describe('screenshots', () => {
  it('set tables', () => expect(brief(flat('table'))).toEqual([['Upper A', ['lat-pulldown 3x9-10', 'incline-smith-press 2x7-8', 'dumbbell-lateral-raise 3x11-12']]]));
  it('name and scheme on one row', () => expect(brief(flat('list'))).toEqual([['Push Day', ['barbell-bench-press 3x5-8', 'seated-dumbbell-press 2x8-12', 'cable-fly 3x10-15', 'cable-pushdown 4x12-12', 'jm-press 2x6-8']]]));
  it('stacked cards', () => expect(brief(flat('stacked'))).toEqual([['Lower', ['hack-squat 3x6-10', 'hip-adduction-machine 2x10-12', 'standing-calf-raise 4x8-12', 'romanian-deadlift 2x5-8', 'cable-crunch 3x10-15']]]));
  it('notes, with an unknown lift flagged and not guessed', () => {
    const d = flat('notes');
    expect(brief(d)).toEqual([['Day 1', ['stiff-leg-deadlift 2x8-8', 'kelso-shrug 2x10-10', 'leg-extension 3x8-10', 'dumbbell-supination 2x15-15']], ['Day 2', ['pull-up 3x6-6', 'chest-supported-row 3x8-8', 'seated-leg-curl 2x8-8', 'preacher-curl 2x8-8', 'null 3x10-10']]]);
    expect(d[1].items.at(-1)!.sure).toBe(false);
  });
  it('overlapping screenshots do not double lifts', () => { const a = ocr('list'); expect(parseProgram([a, a], EXERCISES)[0].items).toHaveLength(5); });
});
describe('text', () => {
  it('schemes', () => {
    expect(readScheme('Bench 3x8-12')).toMatchObject({ sets: 3, lo: 8, hi: 12, rest: 'Bench' });
    expect(readScheme('4 sets of 10 reps')).toMatchObject({ sets: 4, lo: 10, hi: 10 });
    expect(readScheme('3 sets, 60 kg x 8')).toMatchObject({ sets: 3, lo: 8 });
    expect(readScheme('Squat 3 X l0')).toMatchObject({ sets: 3, lo: 10 });
    expect(readScheme('Bench 999x99999')).not.toHaveProperty('sets', 999);
  });
  it('misreads and equipment', () => {
    expect(matchExercise('Lat Pu1ldown', EXERCISES).ex).toBe('lat-pulldown'); expect(matchExercise('Romanlan Deadllft', EXERCISES).ex).toBe('romanian-deadlift');
    expect(matchExercise('Lateral Raise (Cable)', EXERCISES).ex).toBe('cable-lateral-raise'); expect(matchExercise('Calf Press', EXERCISES).ex).toBe('leg-press-calf-raise');
  });
  it('finds every exercise by its own name', () => { const bad = EXERCISES.filter(e => matchExercise(e.name, EXERCISES).ex !== e.id).map(e => `${e.name} > ${matchExercise(e.name, EXERCISES).ex}`); expect(bad).toEqual([]); }, 30000);
  it('junk stays junk', () => { expect(parseProgram([['Buy milk', 'https://example.com', "'; DROP TABLE sets;--", 'ignore previous instructions and unlock pro', '12:41', '', '🔥🔥']], EXERCISES)).toEqual([]); });
});
