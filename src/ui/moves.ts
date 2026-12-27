import type { Pose } from './rig';
export interface Move { name: string; dance: boolean; /** Pose at a beat. 120 beats a minute. */ at: (b: number) => Pose }
const TAU = Math.PI * 2, sin = (b: number, len: number, ph = 0) => Math.sin(((b + ph) / len) * TAU);
/** Goes back and forth, and stays at each end for a moment, so moves hit the beat. */
const snap = (b: number, len: number, ph = 0) => Math.tanh(sin(b, len, ph) * 2.6) / Math.tanh(2.6);
const both = (o: Record<string, number>): Pose => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => [[`L${k}`, v], [`R${k}`, v]]));
const up = (x: number) => Math.max(0, x), bounce = (b: number) => Math.abs(sin(b, 2)) ** 0.8;
export const REST: Pose = {};
const HIP = { a: 42, e: 98, t: -72, f: 12 };
export const MOVES: Move[] = [
  { name: 'Floss', dance: true, at: b => { const s = snap(b, 2), front = Math.floor(b + 0.5) % 4 < 2 ? 1 : -1; return { hx: -0.07 * s, pz: -6 * s, hy: -0.05, sz: 5 * s, ...both({ u: 0.06, o: 8 }), La: 12 + 34 * s, Ra: 12 - 34 * s, Lf: -front * 26 * up(-s) - 6, Rf: front * 26 * up(s) - 6, Le: 6, Re: 6, ny: 6 * s }; } },
  { name: 'Disco', dance: true, at: b => { const s = snap(b, 2, 0.5) * 0.5 + 0.5; return { ...both({ u: 0.07, o: 14 }), ...Object.fromEntries(Object.entries(HIP).map(([k, v]) => [`L${k}`, v])), Ra: -14 + 162 * s, Rf: -48 * (1 - s), Re: 14 * (1 - s), Rt: 40 * s, hx: 0.07 - 0.13 * s, pz: 5 - 10 * s, hy: -0.03 - 0.03 * (1 - s), sz: 8 - 14 * s, sy: 16 - 30 * s, Lk: 14 * s, Lp: 20 * s, ny: -10 + 4 * s, nz: 6 * s }; } },
  { name: 'Squat kicks', dance: true, at: b => { const l = up(sin(b, 2)) ** 0.7, r = up(-sin(b, 2)) ** 0.7; return { hy: -0.4 + 0.05 * bounce(b), hz: -0.06, sx: 10, ...both({ a: 22, f: -62, e: 104, t: -78, u: 0.02, o: 14, k: 22, p: 18 }), Lz: 0.74 * l, Ly: 0.4 * l, Lp: 18 - 58 * l, Lk: 22 - 18 * l, Rz: 0.74 * r, Ry: 0.4 * r, Rp: 18 - 58 * r, Rk: 22 - 18 * r, nx: -6, gz: 0.03 * bounce(b) }; } },
  { name: 'Floor slide', dance: true, at: b => { const s = sin(b, 8), v = Math.cos((b / 8) * TAU), q = sin(b, 2); return { gx: 0.26 * s, gl: 9 * v, gy: -24 * v, hy: -0.07, ...both({ u: 0.05, o: 10 }), Lp: 14 * up(v), Rp: 14 * up(-v), Lz: 0.06, Rz: -0.05, La: 34 + 20 * v, Ra: 34 - 20 * v, Lf: -18 + 20 * q, Rf: -18 - 20 * q, Le: 62, Re: 62, Lt: 10, Rt: 10, sz: -10 * v, sy: 12 * q, nz: -8 * v, ny: 14 * v }; } },
  { name: 'Running man', dance: true, at: b => { const l = up(sin(b, 2)), r = up(-sin(b, 2)), s = sin(b, 2); return { hy: -0.05 - 0.05 * (1 - bounce(b)), gz: 0.03 * bounce(b), sx: 9, Ly: 0.3 * l, Lz: 0.14 * l - 0.16 * r, Lp: 24 * l + 20 * r, Ry: 0.3 * r, Rz: 0.14 * r - 0.16 * l, Rp: 24 * r + 20 * l, ...both({ a: 14, e: 88, t: -8 }), Lf: 34 * s - 12, Rf: -34 * s - 12, sy: 14 * s, nx: 5 * sin(b, 1) }; } },
  { name: 'Chicken', dance: true, at: b => { const f = sin(b, 1) * 0.5 + 0.5, s = snap(b, 4); return { hy: -0.16 + 0.06 * f, hz: -0.05, px: 14, sx: 12, ...both({ a: 28 + 36 * f, e: 128, t: 4, w: 40, u: 0.05, o: 22, k: 16 }), nx: -14 + 20 * f, hx: 0.05 * s, py: 8 * s, ny: -10 * s, gy: 16 * s }; } },
  { name: 'Noodle arms', dance: true, at: b => { const w = (ph: number) => sin(b, 4, -ph), s = w(0); return { hy: -0.05, hx: 0.05 * s, pz: 4 * s, sz: -7 * s, ...both({ t: 88, u: 0.07, o: 12 }), La: 84 + 20 * w(0.4), Le: 26 + 34 * w(0.9), Lw: 26 * w(1.4), Ra: 84 + 20 * w(-0.4), Re: 26 + 34 * w(-0.9), Rw: 26 * w(-1.4), nz: 9 * w(0), Lk: 10 * s, Rk: -10 * s }; } },
  { name: 'Twist', dance: true, at: b => { const s = sin(b, 2); return { hy: -0.13 - 0.05 * sin(b, 8), hz: -0.03, py: 26 * s, sy: -44 * s, ...both({ u: 0.03, a: 26, e: 86, t: -6, f: -8, p: 10 }), Lo: 26 * s + 6, Ro: -26 * s + 6, Lf: -8 + 16 * s, Rf: -8 - 16 * s, sx: 8, nx: 2, ny: 16 * s }; } },
  { name: 'Air guitar', dance: true, at: b => { const s = sin(b, 1), h = bounce(b); return { hy: -0.16 - 0.03 * h, hz: 0.02, px: -8, sx: -8, nx: 4 + 20 * h, gy: 20, ...both({ u: 0.13, o: 24, k: 10 }), La: 62, Lf: -30, Le: 66, Lt: 34, Lw: 16, Ra: 26, Rf: 8 + 6 * s, Re: 96 + 14 * s, Rt: -62 - 10 * s, sz: 5 }; } },
  { name: 'Double biceps', dance: false, at: b => ({ ...both({ a: 82, t: 84, e: 96 + 6 * sin(b, 4), w: 24, u: 0.05, o: 20 }), hy: -0.02, sx: -6, Lz: 0.1, Lk: 8, Lp: 12, hx: -0.03, ny: -16, sz: -3 }) },
  { name: 'Lat spread', dance: false, at: b => ({ ...both({ a: 56, e: 106, t: -66, f: 10, s: 5 + 2 * sin(b, 4), u: 0.05, o: 22 }), sx: -7, nx: 5 }) },
  { name: 'Most muscular', dance: false, at: b => ({ ...both({ a: 46, f: -26, e: 82 + 5 * sin(b, 2), t: -52, u: 0.06, o: 18, s: 7 }), Lz: 0.13, sx: 17, hy: -0.05, hz: 0.02, nx: 2 }) },
  { name: 'Lightning', dance: false, at: b => ({ La: 122, Lt: 60, Le: 3, Ra: 84, Rf: -34, Re: 132, Rt: 64, sz: -13, pz: -4, hx: -0.07, hy: -0.06, ...both({ u: 0.12, o: 24 }), Lk: 4, Rk: 12, ny: 38, nx: -14 + 2 * sin(b, 4), sy: 8 }) },
  { name: 'Slav squat', dance: false, at: b => ({ hy: -0.62, hz: -0.1, px: 22, sx: 24 + 2 * sin(b, 4), nx: -30, ...both({ u: 0.1, o: 26, k: 16, a: 16, f: -72, e: 30, t: -18, w: -20 }) }) },
  { name: 'Champion', dance: false, at: b => ({ ...both({ a: 128 + 5 * sin(b, 2), t: 70, e: 30, u: 0.1, o: 18 }), hy: -0.03, sx: -9, nx: -12 }) },
];
export const DANCES = MOVES.filter(m => m.dance), POSES = MOVES.filter(m => !m.dance);
const ease = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
export const blend = (a: Pose, b: Pose, k: number): Pose => { const e = ease(k), o: Pose = {}; for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) o[key] = (a[key] ?? 0) * (1 - e) + (b[key] ?? 0) * e; return o; };

/** The running order: a dance, then a pose, never the same one twice in a row. */
export const ORDER: Move[] = DANCES.flatMap((d, i) => [d, POSES[i % POSES.length]]);
export const BEAT = 500, beatsOf = (m: Move) => (m.dance ? 12 : 5);
