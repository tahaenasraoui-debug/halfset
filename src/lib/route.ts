/** Everything about a recorded run that is only maths, so it can be tested without a phone. */
export interface Pt { /** Degrees. */ lat: number; lon: number; /** Seconds since the start. */ t: number; /** First point after a pause: nothing is counted between it and the one before. */ cut?: true }
export interface Fix { lat: number; lon: number; /** Unix time, ms. */ at: number; /** Radius in metres. */ acc: number | null }

const R = 6371008.8, rad = Math.PI / 180;
export const metres = (a: Pick<Pt, 'lat' | 'lon'>, b: Pick<Pt, 'lat' | 'lon'>): number => { const x = Math.sin(((b.lat - a.lat) * rad) / 2), y = Math.sin(((b.lon - a.lon) * rad) / 2); return 2 * R * Math.asin(Math.min(1, Math.sqrt(x * x + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * y * y))); };

/** Wider than this and the point says little about where someone is. */
export const LOOSE = 30;
const /** Faster than anyone runs, in metres a second: the signal jumped. */ TOP = 11, /** Slower than this over a while is standing still. */ STILL = 0.6, WAIT = 12;
export const MAX_PTS = 40000;
/** The new list of points, or the same one when this reading should not count. */
export function addFix(pts: Pt[], start: number, f: Fix, cut = false): Pt[] {
  if (![f.lat, f.lon, f.at].every(Number.isFinite) || Math.abs(f.lat) > 90 || Math.abs(f.lon) > 180 || (f.acc !== null && f.acc > LOOSE) || pts.length >= MAX_PTS) return pts;
  const p: Pt = { lat: f.lat, lon: f.lon, t: Math.round((f.at - start) / 100) / 10 }, last = pts.at(-1);
  if (p.t < 0) return pts;
  if (!last) return [p];
  if (p.t <= last.t) return pts;
  if (cut) return [...pts, { ...p, cut: true }];
  const d = metres(last, p), dt = p.t - last.t;
  // Standing still wobbles by a few metres. Only a step larger than the wobble is a step.
  if (d < Math.max(5, Math.min(15, (f.acc ?? 0) * 0.6))) return pts;
  // The first reading of a stretch is often the worst. If the next one is far off, the stretch starts there instead.
  if (d / dt > TOP) return pts.length === 1 ? [p] : last.cut ? [...pts.slice(0, -1), { ...p, cut: true }] : pts;
  return [...pts, p];
}
/** The phone's clock can differ from GPS time by minutes. The smallest gap ever seen between them is the difference; larger ones are only late delivery. */
export function aligner() { let gap = Infinity; return (f: Fix[], now: number): Fix[] => { for (const x of f) if (Number.isFinite(x.at)) gap = Math.min(gap, now - x.at); return Math.abs(gap) > 3000 && Number.isFinite(gap) ? f.map(x => ({ ...x, at: x.at + gap })) : f; }; }
/** Seconds that count between two points. A long wait with little movement was a stop. */
export const moved = (a: Pt, b: Pt) => { if (b.cut) return 0; const dt = b.t - a.t, d = metres(a, b); return dt > WAIT && d / dt < STILL ? Math.min(dt, d / 1.4) : dt; };

export interface Split { dist: number; sec: number }
export interface Sum { km: number; sec: number; /** Seconds for each full unit, then the rest. */ splits: Split[]; /** Seconds per unit over the last stretch. */ now: number | null }
/** A running total. One more reading costs the same after five hours as after five minutes. */
export interface Tally { /** Length of one split in km. */ unit: number; m: number; sec: number; /** Full splits only. */ splits: Split[]; /** What has been run of the split someone is in. */ inM: number; inS: number }
export const tally = (unit = 1): Tally => ({ unit, m: 0, sec: 0, splits: [], inM: 0, inS: 0 });
function add(x: Tally, a: Pt, b: Pt) {
  if (b.cut) return;
  const step = x.unit * 1000; let d = metres(a, b), s = moved(a, b); x.m += d; x.sec += s;
  while (x.inM + d >= step) { const part = d > 0 ? (step - x.inM) / d : 1; x.splits = [...x.splits, { dist: x.unit, sec: x.inS + s * part }]; d -= step - x.inM; s *= 1 - part; x.inM = 0; x.inS = 0; }
  x.inM += d; x.inS += s;
}
/** The total with one more step in it. The old one stays as it was. */
export const plus = (x: Tally, a: Pt, b: Pt): Tally => { const y = { ...x }; add(y, a, b); return y; };
/** `pts` only has to hold the last 150 metres or so, which is what the pace right now is taken from. */
export function sumOf(x: Tally, pts: Pt[]): Sum {
  const step = x.unit * 1000; let nm = 0, ns = 0; for (let i = pts.length - 1; i > 0 && nm < 150 && !pts[i].cut; i--) { nm += metres(pts[i - 1], pts[i]); ns += moved(pts[i - 1], pts[i]); }
  return { km: x.m / 1000, sec: x.sec, splits: x.inM > step * 0.02 ? [...x.splits, { dist: x.inM / 1000, sec: x.inS }] : x.splits, now: nm >= 40 && ns > 0 ? (ns / nm) * step : null };
}
/** Adds a whole run up. `unit` is the length of one split in km. */
export function sumUp(pts: Pt[], unit = 1): Sum { const x = tally(unit); for (let i = 1; i < pts.length; i++) add(x, pts[i - 1], pts[i]); return sumOf(x, pts); }
/** Time on the clock right now: what counted so far, plus the seconds since the last step until that turns into a stop. */
export const clock = (sum: { sec: number }, pts: Pt[], start: number, now: number, paused: boolean) => { const last = pts.at(-1); return sum.sec + (paused || !last ? 0 : Math.max(0, Math.min(WAIT, (now - start) / 1000 - last.t))); };
export const stopped = (pts: Pt[], start: number, now: number) => { const last = pts.at(-1); return !!last && (now - start) / 1000 - last.t > WAIT; };

/* Stored as small whole-number steps: about 9 characters a point, within a metre. */
const E = 1e5;
export function pack(pts: Pt[]): string { let a = 0, b = 0, t = 0; return pts.map(p => { const x = Math.round(p.lat * E), y = Math.round(p.lon * E), z = Math.round(p.t * 10), s = `${p.cut ? '!' : ''}${x - a},${y - b},${z - t}`; a = x; b = y; t = z; return s; }).join(';'); }
export function unpack(s: unknown): Pt[] {
  if (typeof s !== 'string' || !s || s.length > 2_000_000) return [];
  const out: Pt[] = []; let a = 0, b = 0, t = 0;
  for (const part of s.split(';')) {
    const cut = part[0] === '!', v = (cut ? part.slice(1) : part).split(',').map(Number); if (v.length !== 3 || !v.every(Number.isInteger)) return [];
    a += v[0]; b += v[1]; t += v[2]; if (Math.abs(a) > 90 * E || Math.abs(b) > 180 * E || v[2] < 0 || t > 1e7 || out.length >= MAX_PTS) return [];
    out.push({ lat: a / E, lon: b / E, t: t / 10, ...(cut ? { cut: true as const } : {}) });
  }
  return out;
}
/** The lines to draw, broken where the run was paused. */
export const lines = (pts: Pt[]): Pt[][] => { const out: Pt[][] = []; for (const p of pts) { if (p.cut || !out.length) out.push([p]); else out.at(-1)!.push(p); } return out; };
/** Fewer points for a small drawing. The ends always stay. */
export const thin = <T,>(x: T[], n: number): T[] => (x.length <= n ? x : Array.from({ length: n }, (_, i) => x[Math.round((i * (x.length - 1)) / (n - 1))]));
export type Box = [w: number, s: number, e: number, n: number];
export const boundsOf = (pts: { lat: number; lon: number }[]): Box => { const b: Box = [180, 90, -180, -90]; for (const p of pts) { if (p.lon < b[0]) b[0] = p.lon; if (p.lat < b[1]) b[1] = p.lat; if (p.lon > b[2]) b[2] = p.lon; if (p.lat > b[3]) b[3] = p.lat; } return b; };

const xml = (s: string) => s.replace(/[<>&"']/g, c => `&#${c.charCodeAt(0)};`);
/** The file Strava, Garmin and others read. */
export const toGpx = (pts: Pt[], start: number, name: string): string => `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Halfset" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${xml(name)}</name><type>running</type>${lines(pts).map(l => `<trkseg>${l.map(p => `<trkpt lat="${p.lat.toFixed(5)}" lon="${p.lon.toFixed(5)}"><time>${new Date(start + p.t * 1000).toISOString()}</time></trkpt>`).join('')}</trkseg>`).join('')}</trk></gpx>\n`;
