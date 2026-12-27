import { repsFor } from './volume';
import type { Exercise } from '../data/exercises';
import { isRest, LIMITS, type Plan } from './plan';

/** A line of text with where it sat on the screenshot. */
export interface TextLine { text: string; x: number; y: number; w: number; h: number }
export interface Found { raw: string; ex: string | null; score: number; options: string[]; sets: number; lo: number; hi: number; guessed: boolean; sure: boolean; link?: boolean }
export interface FoundDay { name: string; items: Found[]; /** Which day of the rotation, when the text says so. */ at?: number }

const SHORT: Record<string, string> = { db: 'dumbbell', dbs: 'dumbbell', dumbell: 'dumbbell', dumbbells: 'dumbbell', bb: 'barbell', kb: 'kettlebell', ohp: 'overhead press', rdl: 'romanian deadlift', sldl: 'stiff leg deadlift', cgbp: 'close grip bench press', bss: 'bulgarian split squat', ghr: 'glute ham raise', ext: 'extension', exts: 'extension', extensions: 'extension', tri: 'triceps', tricep: 'triceps', bi: 'biceps', bicep: 'biceps', lat: 'lat', lats: 'lat', raises: 'raise', rows: 'row', curls: 'curl', presses: 'press', squats: 'squat', pullup: 'pull up', pullups: 'pull up', chinup: 'chin up', chinups: 'chin up', pushup: 'push up', pushups: 'push up', pulldowns: 'pulldown', shrugs: 'shrug', dips: 'dip', ups: 'up', flyes: 'fly', flys: 'fly', flies: 'fly', flye: 'fly', crunches: 'crunch', lunges: 'lunge', deadlifts: 'deadlift', sm: 'smith', inc: 'incline', sa: 'single arm', legged: 'leg', one: 'single', unilateral: 'single', calves: 'calf', hamstrings: 'hamstring', seat: 'seated', laying: 'lying', plated: 'plate', bw: 'bodyweight', supinations: 'supination', delts: 'delt', kelsoshrug: 'kelso shrug' };
const WEAK = new Set(['machine', 'the', 'a', 'with', 'on', 'in', 'of', 'and', 'grip', 'to', 'plate', 'loaded', 'weighted', 'bodyweight', 'barbell', 'cable', 'dumbbell', 'smith', 'standing']);
const EQUIP = ['barbell', 'dumbbell', 'cable', 'smith', 'machine', 'kettlebell', 'band'];

export const tokens = (s: string): string[] =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/([a-z])\1{2,}/g, '$1$1').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).flatMap(t => (SHORT[t] ?? t).split(' '));

function lev(a: string, b: string): number {
  if (a === b) return 0;
  const p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let d = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } }
  return p[b.length];
}
/** Reads through typical misreads (l/1, O/0, rn/m) without letting short words blur together. */
const OPPOSITE = [['adduct', 'abduct'], ['supinat', 'pronat'], ['intern', 'extern'], ['flex', 'exten'], ['inclin', 'declin'], ['adductor', 'abductor']];
const near = new Map<string, number>();
const same = (a: string, b: string): number => {
  if (a === b) return 1;
  const k = `${a}|${b}`; let v = near.get(k);
  if (v === undefined) { if (near.size > 50000) near.clear(); near.set(k, (v = compareWords(a, b))); }
  return v;
};
const compareWords = (a: string, b: string): number => {
  if (a === b) return 1;
  // One letter apart and the reverse movement. Never let these stand in for each other.
  if (OPPOSITE.some(([x, y]) => (a.startsWith(x) && b.startsWith(y)) || (a.startsWith(y) && b.startsWith(x)))) return 0;
  // Too different in length to reach the bar below, so skip the slow comparison.
  if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 0.26 * Math.max(a.length, b.length)) return 0;
  const k = 1 - lev(a, b) / Math.max(a.length, b.length);
  return k >= 0.74 ? k : 0;
};
const KEY = new Set(['incline', 'decline', 'reverse', 'single', 'front', 'overhead', 'close', 'seated', 'lying', 'hammer', 'preacher']);
const weight = (t: string) => (KEY.has(t) ? 1.3 : WEAK.has(t) ? 0.45 : 1);
function score(q: string[], c: string[]): number {
  if (!q.length || !c.length) return 0;
  const used = new Set<number>(); let hit = 0;
  for (const t of q) { let best = 0, bi = -1; c.forEach((x, i) => { if (!used.has(i)) { const s = same(t, x); if (s > best) { best = s; bi = i; } } }); if (bi >= 0) { used.add(bi); hit += best * (weight(t) + weight(c[bi])); } }
  return hit / (q.reduce((s, t) => s + weight(t), 0) + c.reduce((s, t) => s + weight(t), 0));
}

const cache = new WeakMap<Exercise, string[][]>();
const names = (e: Exercise) => { let n = cache.get(e); if (!n) cache.set(e, (n = [e.name, ...e.aka].map(tokens))); return n; };
export function matchExercise(raw: string, all: Exercise[]): { ex: string | null; score: number; options: string[] } {
  const q = tokens(raw);
  const eq = q.filter(t => EQUIP.includes(t));
  const res = all.map(e => {
    const mine = e.equip.toLowerCase(), hasEq = eq.includes(mine), bare = q.filter(t => t !== mine);
    let s = 0;
    for (const c of names(e)) {
      let k = score(q, c);
      // "Incline Press (Smith)" and "Incline Smith Press" are the same words in a different place.
      if (hasEq && bare.length) k = Math.max(k, score(bare, c.filter(t => t !== mine)) - 0.01);
      if (c.join() === q.join()) k += 0.1;
      s = Math.max(s, k);
    }
    // "Lateral Raise (Cable)" must not become the dumbbell version.
    if (eq.length) s += hasEq ? 0.06 : -0.14;
    return { id: e.id, s };
  }).sort((a, b) => b.s - a.s);
  const [a, b] = res;
  const options = res.filter(r => r.s > 0.35).slice(0, 6).map(r => r.id);
  if (!a || a.s < 0.55) return { ex: null, score: a?.s ?? 0, options };
  // A near tie is a guess, so it is never treated as certain.
  const tie = b && a.s - b.s < 0.04;
  return { ex: a.id, score: Math.min(1, tie ? Math.min(a.s, 0.79) : a.s), options };
}

/** Join pieces that sit on the same visual row, left to right. */
export function toRows(lines: TextLine[]): string[] {
  const rows: { y: number; h: number; parts: TextLine[] }[] = [];
  for (const l of [...lines].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2))) {
    const c = l.y + l.h / 2, r = rows.at(-1);
    if (r && Math.abs(c - r.y) < Math.min(l.h, r.h) * 0.5) { r.parts.push(l); r.y = (r.y * (r.parts.length - 1) + c) / r.parts.length; }
    else rows.push({ y: c, h: l.h, parts: [l] });
  }
  return rows.map(r => r.parts.sort((a, b) => a.x - b.x).map(p => p.text.trim()).join('  '));
}

const DAY = /^(?:(?:day|workout|session|week|jour|séance|seance|día|dia|tag|giorno|dag)\s*[a-d\d]{1,2}\b.*|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\b.{0,24}|(?:full\s*body|upper(?:\s*body)?|lower(?:\s*body)?|push|pull|legs?(?:\s*day)?|torso|limbs|anterior|posterior|arms|back|chest|shoulders?)(?:\s*(?:day|workout))?(?:\s*[-–#(]?\s*[a-d\d]\)?)?|(?:push|pull|legs|upper|lower|chest|back|arms|shoulders)(?:\s*(?:[&+/,]|and)\s*\w+)+)$/i;
const NOISE = /^(?:start|add|save|edit|cancel|done|finish|share|copy|routine|exercises?|sets?|reps?|kg|lbs?|previous|prev|rest(?:\s*timer)?|notes?|home|profile|workout|history|timer|total|volume|duration|menu|back|next|explore|library|progress|settings|superset|replace|warm ?up|update|create|view|see|log|search|today|delete|new)\b[\s\w:.%+-]*$/i;
/** A digit, or a letter that is often a misread digit. Letters alone only count when no word follows, so "3 x Lateral raise" is not 3 x 1. */
const N = '[\\dOolI]', REPS = '(?:\\d[\\dOolI]{0,2}|[OolI]\\d{1,2}|[OolI]{1,3}(?!-?[A-Za-z]))';
const num = (s: string) => +s.replace(/[Oo]/g, '0').replace(/[lI]/g, '1');
const X = '[x×X*✕]';

export interface Scheme { sets?: number; lo?: number; hi?: number; rest: string; weightOnly?: boolean }
/** Pull "3 x 8-12", "3 sets of 10", "4 sets", "8-12 reps" out of a line. */
export function readScheme(line: string): Scheme {
  let rest = line, sets: number | undefined, lo: number | undefined, hi: number | undefined;
  const take = (re: RegExp, f: (m: RegExpMatchArray) => void) => { const m = rest.match(re); if (m) { f(m); rest = rest.replace(m[0], ' '); return true; } return false; };
  rest = rest.replace(/\b\d+\s*(?:x\s*\d+\s*)?warm[- ]?ups?(?:\s*sets?)?\s*[,;+&]?/i, ' ');
  // "3 x 1:00" and "3 x 1 min" are seconds. "3 x 8/10/12" is a range.
  rest = rest.replace(/([x×]\s*)(\d{1,2}):(\d{2})(?!\d)/i, (_, a, m, s) => `${a}${+m * 60 + +s}`).replace(/([x×]\s*)(\d{1,2})\s*min(?:utes?)?\b/i, (_, a, m) => `${a}${+m * 60}`);
  rest = rest.replace(/(?<![\d.,/])\d{1,3}(?:\s*[/,]\s*\d{1,3}){2,}(?![\d.,/])(?!\s*(?:kg|lb))/, m => { const n = m.match(/\d+/g)!.map(Number), before = /\d\s*(?:[x×]|sets?(?:\s*of)?)\s*$/i.test(rest.slice(0, rest.indexOf(m))); return `${before ? '' : `${n.length} x `}${Math.min(...n)}-${Math.max(...n)}`; });
  take(/(?<![\w.,])(\d{1,2})\s*(?:[x×]|sets?\s*(?:of|to|x|×)?)\s*(?:amrap|max(?:imum)?|(?:to\s+)?failure)\b(?:\s*reps?)?/i, m => { sets = +m[1]; });
  const R = `(${REPS})(?:\\s*(?:-|–|—|to)\\s*(${REPS}))?`;
  const weightBit = '\\d+(?:[.,]\\d+)?\\s*(?:kgs?|lbs?)\\b';
  // "3 sets" next to "60 kg x 8" is sets, load and reps.
  const setsWord = sets === undefined && take(new RegExp(`(?<![\\w.,])(${N}{1,2})\\s*(?:working\\s+)?sets?\\b\\s*(?:of|${X}|,|·|•|-)?`, 'i'), m => { sets = num(m[1]); });
  take(new RegExp(`${weightBit}\\s*${X}\\s*${R}(?:\\s*reps?)?`, 'i'), m => { lo = num(m[1]); hi = m[2] ? num(m[2]) : lo; });
  if (!setsWord && sets === undefined) take(new RegExp(`(?<![\\w.,])(${N}{1,2})\\s*${X}\\s*${R}(?:\\s*(?:reps?|s|sec)\\b)?`, 'i'), m => { sets = num(m[1]); lo = num(m[2]); hi = m[3] ? num(m[3]) : lo; });
  if (lo === undefined) take(new RegExp(`(?<![\\w.,])${R}\\s*reps?\\b`, 'i'), m => { lo = num(m[1]); hi = m[2] ? num(m[2]) : lo; });
  if (lo === undefined && setsWord) take(new RegExp(`(?<![\\w.,])${R}(?!\\s*(?:kg|lb|[:.\\d]))`, 'i'), m => { lo = num(m[1]); hi = m[2] ? num(m[2]) : lo; });
  if (sets === undefined) take(new RegExp(`\\s${X}\\s*(\\d{1,2})\\s*$`, 'i'), m => { sets = +m[1]; });
  if (sets === undefined && lo === undefined) take(/^\s*(\d)\s*[x×]\s*(?=[A-Za-z]{3}|[A-Za-z]{1,2}[\s-]+[A-Za-z]{3})/i, m => { sets = +m[1]; });
  rest = rest.replace(new RegExp(`@?\\s*${weightBit}`, 'gi'), ' ').replace(/@?\s*(?:RIR|RPE)\s*:?\s*[\d.–-]+|[\d.–-]+\s*(?:RIR|RPE)/gi, ' ').replace(/\b\d+(?:[.,]\d+)?\s*(?:min|sec|s|m)\b(?:\s*rest)?/gi, ' ').replace(/\s{2,}/g, ' ').trim();
  if (sets !== undefined && (sets < 1 || sets > LIMITS.sets)) sets = undefined;
  if (lo !== undefined && hi !== undefined) { if (hi < lo) [lo, hi] = [hi, lo]; if (lo < 1 || hi > 200) lo = hi = undefined; }
  return { sets, lo, hi, rest };
}
/** "1  60 kg x 8  60  8": a row from a set table. */
const setRow = (l: string): { n: number; lo?: number; hi?: number } | null => {
  // "Set 1: 80 kg x 8", as Strong and Hevy share a workout.
  const t = l.match(/^\s*(?:set\s*(\d{1,2})|warm[- ]?up|[WDF]|(\d{1,2}))\s*:\s*(?=[-+\d]|BW|bodyweight)(.*)$/i);
  if (t) { const x = t[3].match(/[x×]\s*(\d{1,3})/i) ?? t[3].match(/(\d{1,3})\s*reps?/i), c = t[3].match(/^(\d{1,2}):(\d{2})/), s = t[3].match(/^(\d{1,3})\s*s(?:ec)?\b/i), r = x ? +x[1] : c ? +c[1] * 60 + +c[2] : s ? +s[1] : undefined; return { n: +(t[1] ?? t[2] ?? 0), lo: r, hi: r }; }
  const m = l.match(/^\s*(\d{1,2}|W|D|F)\s*[.)|]?\s+(?=[-–—\d]|kg|lb|BW|\+)(.*)$/i);
  if (!m || /[a-z]{4,}/i.test(m[2].replace(/reps?|bodyweight/gi, ''))) return null;
  const range = m[2].match(/(\d{1,3})\s*[-–]\s*(\d{1,3})/);
  const nums = (m[2].replace(/[✓✔v]\s*$/i, '').match(/\d+(?:[.,]\d+)?/g) ?? []).map(x => +x.replace(',', '.'));
  // When the last column was not read, fall back to the "60 kg x 9" beside it.
  const prev = m[2].match(/[x×]\s*(\d{1,3})/i);
  const last = prev && nums.length < 4 ? +prev[1] : nums.at(-1);
  return { n: /\d/.test(m[1]) ? +m[1] : 0, lo: range ? +range[1] : last && Number.isInteger(last) && last <= 50 ? last : undefined, hi: range ? +range[2] : last && Number.isInteger(last) && last <= 50 ? last : undefined };
};
const cleanName = (s: string) => s.replace(/^[^\p{L}\d]+/u, '').replace(/^\d{1,2}[.):]\s+/, '').replace(/^\d{1,2}\s+(?=[A-Za-z])/, '').replace(/^[A-D]\d?[.):]\s+/, '').replace(/[^\p{L})\d]+$/u, '').replace(/\s+[a-z\d]{1,2}$/i, m => (/\b(up|ups)$/i.test(m) ? m : '')).trim();

/** A split as plain text. The import screen reads the same text back. */
export const planText = (p: Plan, name: (id: string) => string | undefined): string => [`${p.name}, repeats every ${p.days.length} days`, ...p.days.flatMap((d, i) => (isRest(d) ? [] : ['', `Day ${i + 1}: ${d.name}`, ...d.items.map(x => `${name(x.ex) ?? 'Removed exercise'} ${x.sets} x ${x.lo === x.hi ? x.lo : `${x.lo}-${x.hi}`}${x.link ? ' (superset with next)' : ''}`)]))].join('\n');
export const repeats = (text: string): number | null => { const m = text.match(/repeats every (\d{1,2}) days/i), n = m ? +m[1] : 0; return n >= 1 && n <= LIMITS.days ? n : null; };
/** Takes the "[24/12, 17:31] Sam:" off chat messages, and puts "Push: bench 4x8, dips 3x10" on lines of its own. */
const STAMP = '\\d{1,2}[:.]\\d{2}(?:[:.]\\d{2})?(?:\\s*[ap]\\.?m\\.?)?', DATE = '\\d{1,4}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?', CHAT = new RegExp(`^\\s*\\[?(?:${DATE},?\\s+${STAMP}|${STAMP},?\\s+${DATE})\\]?\\s*(?:[-–]\\s*)?(?:[^:\\d]{1,40}:\\s+)?`, 'i');
/** Tables from a spreadsheet or a chat answer, and the marks chat answers put around headings. */
const HEAD = { ex: /^(?:exercises?|lifts?|movements?|exercice|name)$/i, sets: /^(?:working )?sets?$|^séries?$/i, reps: /^(?:reps?|rep(?:etition)?s?(?: range)?|répétitions?)$/i };
function untable(page: string[]): string[] {
  let at: { ex: number; sets: number; reps: number; n: number } | null = null;
  return page.flatMap(raw => {
    const l = raw.replace(/\*\*|__|`/g, '').replace(/^\s*(?:#{1,6}|>)\s+/, '').replace(/^\s*[-*•–]\s+(?=\p{L})/u, '');
    if (/^[\s|:+-]*-{2,}[\s|:+-]*$/.test(l)) return [];
    const sep = l.includes('|') ? '|' : l.includes('\t') ? '\t' : /^[^,;]*\b(?:exercise|lift|movement)s?\b.*[,;]\s*sets?\b/i.test(l) || (at && /^[^,;]{3,}[,;]\s*\d{1,2}\s*[,;]/.test(l)) ? (l.includes(';') ? ';' : ',') : '';
    if (!sep) return [l];
    const c = l.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split(sep).map(x => x.trim().replace(/^"|"$/g, '')), find = (r: RegExp) => c.findIndex(x => r.test(x));
    if (find(HEAD.ex) >= 0 && (find(HEAD.sets) >= 0 || find(HEAD.reps) >= 0)) { at = { ex: find(HEAD.ex), sets: find(HEAD.sets), reps: find(HEAD.reps), n: c.length }; return []; }
    const full = c.filter(Boolean); if (full.length < 2) return full;
    if (at && c.length >= Math.max(at.ex, at.sets, at.reps) + 1 && c[at.ex]) { const s = c[at.sets] ?? '', r = c[at.reps] ?? '', day = c.slice(0, at.ex).find(x => DAY.test(x)); return [...(day ? [day] : []), `${c[at.ex]} ${/^\d{1,2}$/.test(s) ? (r ? `${s} x ${r}` : `${s} sets`) : `${s} ${r}`}`]; }
    const k = c.findIndex((x, i) => i > 0 && /^\d{1,2}$/.test(x) && /^(?:\d|amrap|max)/i.test(c[i + 1] ?? ''));
    return [k > 0 ? `${c.slice(0, k).join(' ')} ${c[k]} x ${c[k + 1]}` : c.join('  ')];
  });
}
/** "Friday, Dec 26, 2026 at 5:14pm" under the name of a shared workout. */
const DATED = /^(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+)?(?:[a-z]{3,9}\.?\s+\d{1,2},?|\d{1,2}\s+[a-z]{3,9}\.?,?)\s+\d{4}\b/i;
const untangle = (page: string[]): string[] => untable(page).flatMap(raw => {
  const l = raw.replace(CHAT, ''), m = [/^([^:]{2,40}):\s*(.+[,;].+)$/, /^(.{2,40}?)\s+[-–—]\s+(.+[,;].+)$/].map(r => l.match(r)).find(x => x && DAY.test(x[1].trim()));
  if (!m) return [l];
  const xs = m[2].split(/[,;]\s*(?=[^\d\s])/); return xs.length > 1 && xs.filter(x => readScheme(x).sets).length > 1 ? [m[1], ...xs] : [l];
});
export const nameOf = (text: string): string | null => text.match(/^\s*(.{1,60}), repeats every \d{1,2} days/im)?.[1].trim() || null;
export function parseProgram(pages: string[][], all: Exercise[]): FoundDay[] {
  const days: FoundDay[] = [], seen = new Map<FoundDay, string[]>();
  let day: FoundDay | null = null, cur: Found | null = null, table = 0;
  const open = () => (day ??= (days.push({ name: 'Day 1', items: [] }), days.at(-1)!));
  for (const page of pages.map(untangle)) {
    cur = null; table = 0; let prior = '';
    for (const line of page) {
      const pair = /\(superset with next\)/i.test(line), l = line.replace(/\(superset with next\)/i, '').trim();
      if (l.length < 2 || /^\d{1,2}:\d{2}(\s|$)/.test(l) && !/[a-z]{4}/i.test(l)) continue;
      const head = l.replace(/[:•|]+$/, '').trim();
      const before = prior; prior = head;
      if (DATED.test(head)) {
        const own: FoundDay | null = day; if (own && !own.items.length) continue;
        // The line above it is the name, unless that was a lift.
        if (before && !readScheme(before).sets && !DATED.test(before) && !/^https?:|^@/i.test(before)) { if (cur && own?.items.at(-1) === cur && cur.raw.toLowerCase() === cleanName(before).toLowerCase()) own.items.pop(); days.push((day = { name: before.slice(0, 40), items: [] })); cur = null; table = 0; continue; }
      }
      if (DAY.test(head) && !readScheme(l).sets) {
        const name = head.replace(/\s+/g, ' ').replace(/^day \d{1,2}: (?=\S)/i, '').slice(0, 40);
        const at = +(head.match(/^day (\d{1,2}):/i)?.[1] ?? 0);
        // The next screenshot often repeats a heading. The same heading twice in one text, or under another day number, is another day.
        const again = days.find(d => d.name.toLowerCase() === name.toLowerCase() && (at && d.at ? at === d.at : (d === day && !d.items.length) || seen.get(d) !== page));
        if (again) day = again; else { day = { name, items: [], ...(at ? { at } : {}) }; days.push(day); }
        seen.set(day, page);
        cur = null; table = 0; continue;
      }
      const row = cur && setRow(l);
      if (cur && row) {
        if (row.n) { table = Math.max(table, row.n); if (table <= LIMITS.sets) cur.sets = table; if (row.lo) { cur.lo = cur.guessed ? row.lo : Math.min(cur.lo, row.lo); cur.hi = cur.guessed ? row.hi! : Math.max(cur.hi, row.hi!); } cur.guessed = false; }
        continue;
      }
      const s = readScheme(l);
      const name = cleanName(s.rest);
      const letters = name.replace(/[^\p{L}]/gu, '').length;
      if (letters >= 3) {
        const m = matchExercise(name, all);
        // "Back" is a button, "Back squat" is not.
        if (NOISE.test(name) && (!m.ex || m.score < 0.8 || !/\s/.test(name))) continue;
        const listed = s.sets !== undefined;
        // Unknown text only counts as a lift when it came with sets, so app buttons and captions are ignored.
        if (m.ex || (listed && letters >= 4)) {
          const ex = m.ex && all.find(e => e.id === m.ex);
          const [lo, hi] = ex ? repsFor(ex) : [6, 10];
          cur = { raw: name, ex: m.ex, score: m.score, options: m.options, sets: s.sets ?? 2, lo: s.lo ?? lo, hi: s.hi ?? hi, guessed: !listed, sure: false, ...(pair ? { link: true } : {}) };
          table = 0;
          const d: FoundDay = open(), prev = d.items.find(i => i.raw.toLowerCase() === cur!.raw.toLowerCase() && !(listed && !i.guessed && (i.sets !== cur!.sets || i.lo !== cur!.lo || i.hi !== cur!.hi)));
          // Overlapping screenshots repeat lifts.
          if (prev) cur = prev; else if (d.items.length < LIMITS.items) d.items.push(cur);
          continue;
        }
      }
      if (cur && (s.sets !== undefined || s.lo !== undefined)) {
        if (s.sets !== undefined) { cur.sets = s.sets; cur.guessed = false; }
        if (s.lo !== undefined) { cur.lo = s.lo; cur.hi = s.hi!; }
      }
    }
  }
  for (const d of days) for (const i of d.items) i.sure = !!i.ex && i.score >= 0.8 && !i.guessed;
  return days.filter(d => d.items.length).slice(0, LIMITS.days);
}
