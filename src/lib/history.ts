import type { Exercise } from '../data/exercises';
import { matchExercise } from './importer';
import { BOUNDS, cleanNum, cleanText, type How, type Session, type SetRow } from './log';

/** Workout history from other apps. Strong, Hevy, FitNotes and similar all export one row per set. */
export interface HistoryRow { at: number; workout: string; ex: string; w: number | null; unit: 'kg' | 'lb' | null; r: number | null; sec: number | null; warm: boolean; drop: boolean; how?: How; note: string }
export interface History { rows: HistoryRow[]; names: { raw: string; sets: number; ex: string | null; sure: boolean; options: string[] }[]; skipped: number; /** Rows with a date that does not exist or has not come yet. */ undated: number; needsUnit: boolean; guessedDates: boolean }
const MAX_ROWS = 120000;

export function parseCsv(text: string): string[][] {
  const t = text.replace(/^\ufeff/, ''), head = t.slice(0, (t.indexOf('\n') + 1 || t.length + 1) - 1);
  const sep = [',', ';', '\t'].reduce((a, b) => (head.split(b).length > head.split(a).length ? b : a));
  const out: string[][] = []; let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < t.length && out.length < MAX_ROWS; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && !cell) q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.length > 1 || row[0]) out.push(row); row = []; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}
const COL: Record<string, RegExp> = {
  date: /^(date|start ?time|start|workout ?date|datetime)$/, workout: /^(workout( ?name)?|title|routine( ?name)?|session)$/, ex: /^(exercise( ?(name|title))?)$/,
  w: /^(weight|load)?\s*\(?(kgs?|lbs?|pounds)?\)?$/, unit: /^(weight ?unit|unit)$/, r: /^(reps?|repetitions|reps or seconds)$/, sec: /^(seconds|duration ?seconds|duration ?\(?s(econds)?\)?|time)$/, type: /^(set ?type|warmup)$/, order: /^(set ?order|set ?index|set( number)?)$/, note: /^(notes?|comments?|exercise ?notes?)$/,
};
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MON_OTHER: Record<string, number> = { janv: 1, ene: 1, gen: 1, fev: 2, fevr: 2, mars: 3, mrz: 3, mar: 3, mae: 3, avr: 4, abr: 4, mai: 5, mag: 5, maj: 5, mei: 5, juin: 6, giu: 6, juil: 7, lug: 7, aou: 8, ago: 8, set: 9, ott: 10, okt: 10, out: 10, dez: 12, dic: 12 };
const month = (s: string): number => { const x = s.normalize('NFD').replace(/[\u0300-\u036f.]/g, '').toLowerCase(), i = MON.indexOf(x.slice(0, 3)); return i >= 0 ? i + 1 : MON_OTHER[x.slice(0, 4)] ?? MON_OTHER[x.slice(0, 3)] ?? 0; };
/** Dates are read by hand because phones disagree on what Date() accepts. */
export function readDate(s: string, monthFirst: boolean): number | null {
  const x = s.trim(); let m: RegExpMatchArray | null, y = 0, mo = 0, d = 0;
  if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(x)) { const n = Date.parse(x); return Number.isFinite(n) ? n : null; }
  if ((m = x.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = x.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/))) { const yy = +m[3] < 100 ? 2000 + +m[3] : +m[3]; [y, mo, d] = monthFirst ? [yy, +m[1], +m[2]] : [yy, +m[2], +m[1]]; }
  else if ((m = x.match(/^(\d{1,2})\.?\s+(?:de\s+)?(\p{L}{3,})\.?,?\s+(?:de\s+)?(\d{4})/iu))) [y, mo, d] = [+m[3], month(m[2]), +m[1]];
  else if ((m = x.match(/^(\p{L}{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/iu))) [y, mo, d] = [+m[3], month(m[1]), +m[2]];
  if (!m || y < 1990 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  if (new Date(y, mo - 1, d).getDate() !== d) return null; // 31 February
  const t = x.slice(m[0].length).match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m)?/i);
  let h = t ? +t[1] : 12; if (t?.[4]) h = (h % 12) + (/p/i.test(t[4]) ? 12 : 0);
  const n = new Date(y, mo - 1, d, h, t ? +t[2] : 0, t?.[3] ? +t[3] : 0).getTime();
  return Number.isFinite(n) ? n : null;
}
const clock = (s: string): number | null => { const p = s.trim().split(':').map(Number); return s.includes(':') && p.every(Number.isFinite) ? p.reduce((a, b) => a * 60 + b, 0) : cleanNum(s, BOUNDS.hold); };

export function readHistory(text: string, all: Exercise[], order?: 'day' | 'month'): History | null {
  const t = parseCsv(text), clean = (s: string) => s.trim().toLowerCase().replace(/_/g, ' ');
  const head = t[0]?.map(clean) ?? [], at = (k: string) => head.findIndex(h => h !== '' && COL[k].test(h));
  const c = Object.fromEntries(Object.keys(COL).map(k => [k, at(k)])) as Record<string, number>;
  if (c.date < 0 || c.ex < 0 || (c.r < 0 && c.sec < 0)) return null;
  const inHead: 'kg' | 'lb' | null = c.w < 0 ? null : /kg/.test(head[c.w]) ? 'kg' : /lb|pound/.test(head[c.w]) ? 'lb' : null;
  const cell = (r: string[], k: string) => (c[k] >= 0 ? r[c[k]] ?? '' : '');
  const slash = t.slice(1).map(r => cell(r, 'date').match(/^\s*(\d{1,2})[-/.](\d{1,2})[-/.](?:\d{4}|\d{2})(?!\d)/)).filter(Boolean) as RegExpMatchArray[];
  const dayFirst = slash.some(m => +m[1] > 12), monthFirst = !dayFirst && (order === 'month' || slash.some(m => +m[2] > 12));
  const plain = (s: string) => (/^\s*\d{1,3}(,\d{3})+(\.\d+)?\s*$/.test(s) && t[0].length > 1 && !text.slice(0, 2000).includes(';') ? s.replace(/,/g, '') : s);
  const tomorrow = Date.now() + 86400000; let skipped = 0, undated = 0; const rows: HistoryRow[] = [], count = new Map<string, number>();
  for (const r of t.slice(1)) {
    const when = readDate(cell(r, 'date'), monthFirst), ex = cleanText(cell(r, 'ex'), 80).trim(), type = clean(cell(r, 'type')), order = clean(cell(r, 'order'));
    if (/rest timer|note/.test(order)) continue;
    const reps = cleanNum(cell(r, 'r'), BOUNDS.hold), sec = clock(cell(r, 'sec')), u = clean(cell(r, 'unit'));
    if (when === null || when > tomorrow) { undated++; continue; }
    if (!ex || (!reps && !sec)) { skipped++; continue; }
    const w = cleanNum(plain(cell(r, 'w')), 5000, 2);
    rows.push({ at: when, workout: cleanText(cell(r, 'workout'), BOUNDS.name).trim() || 'Workout', ex, w: w || null, unit: /^kg/.test(u) ? 'kg' : /^(lb|pound)/.test(u) ? 'lb' : inHead, r: reps || null, sec: sec || null, warm: /warm|^w$|^yes$/.test(type) || order === 'w', drop: /drop|^d$|rest.?pause|myo|partial/.test(type) || order === 'd', ...(/rest.?pause|myo/.test(type) ? { how: 'rest' as const } : /partial/.test(type) ? { how: 'part' as const } : {}), note: cleanText(cell(r, 'note'), BOUNDS.note).trim() });
    count.set(ex, (count.get(ex) ?? 0) + 1);
  }
  if (!rows.length) return null;
  const names = [...count].sort((a, b) => b[1] - a[1]).map(([raw, sets]) => { const m = matchExercise(raw, all); return { raw, sets, ex: m.ex, sure: !!m.ex && m.score >= 0.8, options: m.options }; });
  return { rows, names, skipped, undated, needsUnit: rows.some(r => r.w && !r.unit), guessedDates: slash.length > 0 && !dayFirst && !slash.some(m => +m[2] > 12) };
}
/** Rows to workouts. Ids come from the start time, so importing a file twice adds nothing. */
export function toSessions(h: History, map: Record<string, string | null>, unit: 'kg' | 'lb', kindOf: (ex: string) => string | undefined): Session[] {
  const by = new Map<string, Session>();
  for (const r of h.rows) {
    const ex = map[r.ex]; if (!ex) continue;
    const hold = kindOf(ex) === 'hold', reps = hold ? r.sec ?? r.r : r.r; if (!reps) continue;
    const key = `csv-${Math.floor(r.at / 60000).toString(36)}`;
    let s = by.get(key); if (!s) by.set(key, (s = { id: key, name: r.workout, start: r.at, items: [] }));
    let i = s.items.at(-1); if (!i || i.ex !== ex) { i = s.items.find(x => x.ex === ex); if (!i) { if (s.items.length >= 60) continue; s.items.push((i = { ex, lo: 1, hi: 1, sets: [], ...(r.note ? { note: r.note } : {}) })); } }
    if (r.note && !i.note?.includes(r.note)) i.note = i.note ? `${i.note}. ${r.note}`.slice(0, BOUNDS.note) : r.note;
    if (i.sets.length >= 40) continue;
    const row: SetRow = { w: r.w === null ? null : Math.min(BOUNDS.w, (r.unit ?? unit) === 'lb' ? r.w * 0.45359237 : r.w), r: Math.min(hold ? BOUNDS.hold : BOUNDS.r, reps), done: true, ...(r.warm ? { warm: true } : r.drop ? { drop: true, ...(r.how ? { how: r.how } : {}) } : {}) };
    i.sets.push(row); i.lo = i.sets.length === 1 ? row.r! : Math.min(i.lo, row.r!); i.hi = Math.max(i.hi, row.r!);
  }
  return [...by.values()].sort((a, b) => a.start - b.start);
}
