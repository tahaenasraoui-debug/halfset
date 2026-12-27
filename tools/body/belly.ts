/** How far a muscle can swell, in metres, from never trained to fully built. Thin deep muscles hardly change. */
export const SWELL: [RegExp, number][] = [[/pectoralis_major|gluteus_max/, 0.021], [/deltoid|vastus|rectus_femoris|triceps|biceps_brachii/, 0.0185], [/latissimus|gastroc|trapezius|biceps_femoris|semi/, 0.015], [/brachi|soleus|adductor|teres_major|infraspin|flexor_carpi|extensor_carpi|longissimus|iliocostalis/, 0.009], [/rectus_abdominis|oblique|sternocleid|tibialis_ant/, 0.0065]];
/** 1 in the middle of a muscle and 0 at its ends, so tendons stay thin and nothing lifts off the bone. */
export function belly(p: Float32Array): Float32Array {
  const n = p.length / 3, c = [0, 0, 0], k = new Float32Array(n); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) c[j] += p[i * 3 + j] / n;
  const m = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) { const x = p[i * 3] - c[0], y = p[i * 3 + 1] - c[1], z = p[i * 3 + 2] - c[2]; m[0] += x * x; m[1] += x * y; m[2] += x * z; m[3] += y * y; m[4] += y * z; m[5] += z * z; }
  let v = [0.5, 1, 0.3]; for (let i = 0; i < 24; i++) { const w = [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[1] * v[0] + m[3] * v[1] + m[4] * v[2], m[2] * v[0] + m[4] * v[1] + m[5] * v[2]], l = Math.hypot(...w) || 1; v = w.map(x => x / l); }
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { const d = p[i * 3] * v[0] + p[i * 3 + 1] * v[1] + p[i * 3 + 2] * v[2]; k[i] = d; lo = Math.min(lo, d); hi = Math.max(hi, d); }
  for (let i = 0; i < n; i++) k[i] = Math.sin(Math.PI * Math.min(1, Math.max(0, (k[i] - lo) / (hi - lo || 1)))) ** 0.8; return k;
}
