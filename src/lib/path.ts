/** What can be done with a route once it is known: colour it by pace, mark the kilometres, race it, follow it, and read one from a file. Only maths, no phone needed. */
import { addFix, lines, MAX_PTS, metres, moved, thin, type Pt } from './route';

interface Place { lat: number; lon: number }
const rad = Math.PI / 180;
/** The direction from one place to another, in degrees from north. */
export const bearing = (a: Place, b: Place): number => { const d = (b.lon - a.lon) * rad, y = Math.sin(d) * Math.cos(b.lat * rad), x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos(d); return (Math.atan2(y, x) / rad + 360) % 360; };
/** The way someone is running, from the last dozen metres, because two readings alone wobble too much. */
export function headingOf(pts: Pt[]): number | null { const b = pts.at(-1); if (!b) return null; for (let i = pts.length - 2; i >= 0 && !pts[i + 1].cut; i--) if (metres(pts[i], b) >= 12) return bearing(pts[i], b); return null; }
/** Turns from one direction to another the short way round. `part` 1 goes all the way. */
export const turn = (from: number, to: number, part = 1): number => (from + ((((to - from) % 360) + 540) % 360 - 180) * part + 360) % 360;

/** How far and how long someone had run at each point, without pauses and stops. */
export interface Track { pts: Pt[]; m: number[]; s: number[] }
export function trackOf(pts: Pt[]): Track { const m = [0], s = [0]; for (let i = 1; i < pts.length; i++) { const cut = pts[i].cut; m.push(m[i - 1] + (cut ? 0 : metres(pts[i - 1], pts[i]))); s.push(s[i - 1] + (cut ? 0 : moved(pts[i - 1], pts[i]))); } return { pts, m, s }; }
/** The first place in a rising list that reaches x. */
const find = (xs: number[], x: number) => { let a = 0, b = xs.length - 1; while (a < b) { const c = (a + b) >> 1; if (xs[c] < x) a = c + 1; else b = c; } return a; };
export interface Spot extends Place { /** Metres and seconds into the run. */ m: number; s: number; /** The point that comes next. */ i: number }
/** Where someone was, by distance or by time. */
export function spotAt(t: Track, x: number, by: 'm' | 's' = 'm'): Spot {
  const xs = t[by], i = Math.max(1, Math.min(t.pts.length - 1, find(xs, x))), a = t.pts[i - 1], b = t.pts[i] ?? a, w = (xs[i] ?? 0) - xs[i - 1], k = b.cut ? 1 : w > 0 ? Math.max(0, Math.min(1, (x - xs[i - 1]) / w)) : 0, mix = (p: number, q: number) => p + (q - p) * k;
  return { lat: mix(a.lat, b.lat), lon: mix(a.lon, b.lon), m: mix(t.m[i - 1], t.m[i] ?? 0), s: mix(t.s[i - 1], t.s[i] ?? 0), i };
}
/** The part of a run between two distances. */
export function cutOut(t: Track, from: number, to: number): Pt[] { if (t.pts.length < 2) return []; const a = spotAt(t, from), b = spotAt(t, to), pt = (x: Spot): Pt => ({ lat: x.lat, lon: x.lon, t: x.s }); return [pt(a), ...t.pts.slice(a.i, b.i), pt(b)]; }
/** Where each full kilometre or mile was reached. */
export function marks(t: Track, unit = 1): (Place & { n: number })[] { const out = []; for (let n = 1; n * unit * 1000 <= (t.m.at(-1) ?? 0); n++) { const { lat, lon } = spotAt(t, n * unit * 1000); out.push({ n, lat, lon }); } return out; }

export const PACES = 5;
export interface Paced { /** Stretches of one pace: 0 is the slowest. */ parts: { p: number; pts: Pt[] }[]; /** Seconds per unit in the slow and the fast tenth of the run. */ slow: number; fast: number }
/** Cuts a run up by pace, taken over about 100 metres so the colours do not flicker. An even run stays in the middle colours instead of having tiny differences blown up. */
export function paced(t: Track, unit = 1, most = 3000): Paced | null {
  const n = t.pts.length, v: number[] = new Array(n).fill(0); if (n < 3 || (t.m[n - 1] ?? 0) < 200) return null;
  for (let i = 1, a = 0, b = 1, from = 0; i < n; i++) {
    if (t.pts[i].cut) { from = i; a = i; continue; } if (b < i) b = i; if (a < from) a = from;
    while (a < i - 1 && t.m[i] - t.m[a + 1] >= 50) a++; while (b + 1 < n && !t.pts[b + 1].cut && t.m[b] - t.m[i] < 50) b++;
    const s = t.s[b] - t.s[a]; v[i] = s > 0 ? (t.m[b] - t.m[a]) / s : 0;
  }
  const all = v.filter(x => x > 0).sort((x, y) => x - y); if (all.length < 3) return null; const q = (k: number) => all[Math.floor((all.length - 1) * k)], lo = Math.min(q(0.1), q(0.5) * 0.94), hi = Math.max(q(0.9), q(0.5) * 1.06);
  const parts: Paced['parts'] = []; let last = -1;
  for (let i = 1; i < n; i++) { if (t.pts[i].cut) { last = -1; continue; } const p = Math.max(0, Math.min(PACES - 1, Math.floor(((v[i] - lo) / (hi - lo)) * PACES))); if (p === last) parts.at(-1)!.pts.push(t.pts[i]); else { parts.push({ p, pts: [t.pts[i - 1], t.pts[i]] }); last = p; } }
  const k = Math.min(1, most / n); return { parts: k < 1 ? parts.map(x => ({ p: x.p, pts: thin(x.pts, Math.max(2, Math.ceil(x.pts.length * k))) })) : parts, slow: (unit * 1000) / q(0.1), fast: (unit * 1000) / q(0.9) };
}

/** Farther than this from the path is off it, closer than the second number is back on it. */
export const OFF = 40, BACK = 25;
export interface On { /** Metres along the path. */ at: number; /** Metres beside it. */ off: number }
/** Where on a path someone is. `gone` is how far they ran since `last`. A place close to where they should be by now wins, so a path that crosses itself or comes back the same way is not mixed up. With `near` only that stretch is looked at, which is the way back for someone who left it. */
export function along(t: Track, p: Place, last: number, gone = 0, near = false): On {
  const k = 111195, kx = k * Math.cos(p.lat * rad), want = last + gone; let best: On = { at: last, off: Infinity }, cost = Infinity;
  const look = (from: number, to: number) => { for (let i = Math.max(1, find(t.m, from)); i < t.pts.length && t.m[i - 1] <= to; i++) {
    if (t.pts[i].cut) continue; const a = t.pts[i - 1], b = t.pts[i], ax = (a.lon - p.lon) * kx, ay = (a.lat - p.lat) * k, dx = (b.lon - a.lon) * kx, dy = (b.lat - a.lat) * k, l = dx * dx + dy * dy, u = l > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0, off = Math.hypot(ax + dx * u, ay + dy * u), m = t.m[i - 1] + (t.m[i] - t.m[i - 1]) * u, c = off + Math.min(60, Math.abs(m - want) * 0.1);
    if (c < cost) { cost = c; best = { at: m, off }; } } };
  look(last - 60, want + 400); if (!near && best.off > OFF) { cost = Infinity; best = { at: last, off: Infinity }; look(0, Infinity); }
  return best;
}
/** Which way to look to get back to the path, and how far. */
export const wayBack = (t: Track, p: Place, on: On): number => bearing(p, spotAt(t, on.at));

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** Seconds the way someone would say them. */
export const sayTime = (sec: number): string => { const s = Math.round(sec), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return [h ? many(h, 'hour') : '', m ? many(m, 'minute') : '', r || !(h || m) ? many(r, 'second') : ''].filter(Boolean).join(' '); };
/** What is said at every full kilometre or mile. */
export const splitWords = (n: number, sec: number, mile: boolean, gap: number | null): string => `${many(n, mile ? 'mile' : 'kilometre')}. Last one ${sayTime(sec)}.${gap === null ? '' : Math.abs(gap) < 1.5 ? ' Level with last time.' : ` ${sayTime(Math.abs(gap))} ${gap > 0 ? 'ahead of' : 'behind'} last time.`}`;

export interface Found { name: string; /** Unix time in ms, or null for a route without times. */ start: number | null; pts: Pt[] }
const plain = (s: string) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => { const c = parseInt(n, x ? 16 : 10); return c > 31 && c < 0x110000 ? String.fromCodePoint(c) : ''; }).replace(/&(lt|gt|quot|apos|amp);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e as 'lt']!).trim();
/** Rides, swims and so on. Strava used to write 1 for a ride. */
const OTHER = /cycl|bik|ride|swim|ski|row|sail|^1$/i;
/** Reads every run and route in a GPX file, the kind Strava, Garmin and most watches export. Points go through the same sieve as this app's own GPS, so distances compare. */
export function fromGpx(text: string): { found: Found[]; /** Other sports and empty tracks. */ skipped: number } {
  const found: Found[] = []; let skipped = 0, cur: { name: string; type: string; raw: { lat: number; lon: number; at: number; cut: boolean }[] } | null = null, cut = false, pt: { lat: number; lon: number; at: number; cut: boolean } | null = null;
  const num = (s: string, k: string) => { const m = s.match(new RegExp(`\\b${k}\\s*=\\s*["']\\s*([-+0-9.eE]+)`)); return m ? Number(m[1]) : NaN; };
  const close = () => { if (!cur) return; const { raw, name, type } = cur; cur = null; const timed = raw.length > 1 && raw.every(x => Number.isFinite(x.at)), start = timed ? raw[0].at : null; let pts: Pt[] = [], next = false;
    for (const x of thin(raw, MAX_PTS)) { if (timed) { const got: Pt[] = addFix(pts, start!, { lat: x.lat, lon: x.lon, at: x.at, acc: null }, (x.cut || next) && pts.length > 0); if (got === pts) next ||= x.cut; else { next = false; pts = got; } } else { const last = pts.at(-1); if (!last || metres(last, x) > 1) pts.push({ lat: x.lat, lon: x.lon, t: 0, ...(x.cut && last ? { cut: true as const } : {}) }); } }
    const t = trackOf(pts), m = t.m.at(-1) ?? 0, s = t.s.at(-1) ?? 0; if (OTHER.test(type) || m < 20 || (timed && (s <= 0 || m / s > 6.7))) skipped++; else found.push({ name: plain(name).slice(0, 40), start, pts }); };
  for (const m of text.matchAll(/<(\/?)(?:\w+:)?(trkseg|trkpt|rtept|trk|rte|name|type|time)\b([^>]*)>([^<]*(?:<!\[CDATA\[[\s\S]*?\]\]>)?)/g)) {
    const [, end, tag, attr, body] = m;
    if (end) { if (tag === 'trk' || tag === 'rte') close(); else if (tag === 'trkpt' || tag === 'rtept') pt = null; continue; }
    if (tag === 'trk' || tag === 'rte') { close(); cur = { name: '', type: '', raw: [] }; cut = false; } else if (!cur) continue;
    else if (tag === 'trkseg') cut = cur.raw.length > 0;
    else if (tag === 'trkpt' || tag === 'rtept') { const lat = num(attr, 'lat'), lon = num(attr, 'lon'); pt = Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon, at: NaN, cut } : null; if (pt) { cur.raw.push(pt); cut = false; } if (attr.trim().endsWith('/')) pt = null; }
    else if (tag === 'time') { if (pt) pt.at = Date.parse(body.trim()); } else if (!cur.raw.length || !pt) { if (tag === 'name' && !cur.name) cur.name = body; else if (tag === 'type' && !cur.type) cur.type = body.trim(); }
  }
  close(); return { found, skipped };
}
/** Points for the map's own list format, broken where a run was paused. */
export const coords = (pts: Pt[], most = 1500): [number, number][][] => lines(pts).map(l => thin(l, most).map((p): [number, number] => [p.lon, p.lat])).filter(l => l.length > 1);
/** Metres a second over n equal stretches of a run, for a chart. A stretch without time, such as a jump, repeats the one before it. */
export function speeds(t: Track, n: number): number[] { const all = t.m.at(-1) ?? 0, at = Array.from({ length: n + 1 }, (_, i) => spotAt(t, (all * i) / n).s), out: number[] = []; for (let i = 1; i <= n; i++) out.push(at[i] > at[i - 1] ? all / n / (at[i] - at[i - 1]) : out.at(-1) ?? 0); return out; }
