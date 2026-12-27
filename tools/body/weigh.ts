import * as THREE from 'three';
import { ARM, CHEST, CLAV, FOOT, FORE, HAND, HEAD, HIPS, J, NECK, SHIN, side, SPINE, THIGH, type V3 } from '../../src/ui/rig';
/** Decides once, on the computer, which bones pull each point of the model. */
const step = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
type W = [number, number][];
const ARMS = /biceps_brachii|brachialis|coracobrach|triceps|brachioradialis|carpi|palmaris|digitorum_(superficialis|profundus)|pollicis|pronator|supinator|extensor_digitorum_(left|right)?$|extensor_digitorum$|anconeus|digiti_minimi|indicis/, LEGS = /femoris|vastus|semi(tend|memb)|sartorius|adductor|gracilis|pectineus|gastroc|soleus|plantaris|tibialis|fibularis|digitorum_longus|hallucis|popliteus|gluteus|tensor|piriformis|obturator|gemellus/;
const trunk = (y: number): W => { const s = step(0.95, 1.09, y), c = step(1.09, 1.23, y), n = step(1.4, 1.48, y), h = step(1.49, 1.57, y); return [[HIPS, 1 - s], [SPINE, s * (1 - c)], [CHEST, c * (1 - n)], [NECK, n * (1 - h)], [HEAD, h]]; };
const mixed = (a: W, b: W, k: number): W => [...a.map(([i, w]): [number, number] => [i, w * (1 - k)]), ...b.map(([i, w]): [number, number] => [i, w * k])];
/** How far a point is along the upper arm, from the shoulder down. */
const along = (x: number, y: number, z: number, a: V3, b: V3) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); return ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l; };
function armAt(x: number, y: number, z: number): W { const s = along(x, y, z, J.arm, J.fore), f = along(x, y, z, J.fore, J.hand), u = step(-0.045, 0.03, s), e = step(-0.04, 0.04, f), h = step(0.235, 0.275, f); return [[CLAV, 1 - u], [ARM, u * (1 - e)], [FORE, e * (1 - h)], [HAND, e * h]]; }
function legAt(x: number, y: number): W { const t = 1 - step(0.76, 0.91, y + (x < 0.05 ? 0.02 : 0)), s = 1 - step(0.395, 0.485, y), f = 1 - step(0.055, 0.1, y); return [[HIPS, 1 - t], [THIGH, t * (1 - s)], [SHIN, s * (1 - f)], [FOOT, s * f]]; }
/** Which bones pull a point of this muscle. x is always the distance from the middle. The rule is picked once per muscle, because this runs for every point. */
type Rule = (x: number, y: number, z: number) => W;
function rule(key: string): Rule {
  if (ARMS.test(key)) return armAt; if (LEGS.test(key)) return legAt;
  if (/deltoid/.test(key)) return (x, y, z) => { const u = step(-0.06, 0.045, along(x, y, z, J.arm, J.fore)); return [[CLAV, 1 - u], [ARM, u]]; };
  if (/supraspin|infraspin|subscap|teres/.test(key)) return x => { const u = step(0.13, 0.2, x) * 0.75; return [[CLAV, 1 - u], [ARM, u]]; };
  if (/pectoralis_major/.test(key)) return (x, y) => mixed(mixed(trunk(y), [[CLAV, 1]], step(0.04, 0.12, x) * step(1.25, 1.38, y) * 0.6), [[ARM, 1]], step(0.1, 0.195, x) * 0.9);
  if (/latissimus/.test(key)) return (x, y) => mixed(trunk(y), [[ARM, 1]], step(0.115, 0.18, x) * step(1.16, 1.3, y) * 0.85);
  if (/trapezius|levator|rhomboid|pectoralis_minor|serratus_anterior/.test(key)) return (x, y) => mixed(trunk(y), [[CLAV, 1]], step(0.03, 0.12, x) * step(1.22, 1.34, y) * (1 - step(1.46, 1.54, y)));
  if (/connective/.test(key)) return (x, y) => (x > 0.2 ? [[HAND, 1]] : y < 1 && x > 0.03 ? legAt(x, y) : trunk(y));
  if (/iliacus|psoas/.test(key)) return (x, y) => mixed(trunk(y), [[THIGH, 1]], 1 - step(0.76, 0.86, y));
  return (_, y) => trunk(y);
}
/** Bones move as whole pieces, so nothing bends that should not. */
function bone(lo: V3, hi: V3, x: number, y: number): W {
  if (x > 0.2 && y < 0.88) return [[HAND, 1]]; if (x > 0.19 && y < 1.13) return [[FORE, 1]]; if (hi[0] > 0.2 && y < 1.4) return [[ARM, 1]];
  if (y > 1.2 && y < 1.44 && ((lo[0] > 0.05 && hi[0] > 0.16) || (lo[1] > 1.38 && hi[0] - lo[0] > 0.1 && hi[1] - lo[1] < 0.06))) return [[CLAV, 1]];
  if (y < 0.8 && x > 0.03) return [[y > 0.42 ? THIGH : y > 0.095 ? SHIN : FOOT, 1]]; return trunk(y);
}
/** Gives every point up to four bones. `at` is where the middle of the model sits. */
export function weigh(geo: THREE.BufferGeometry, key: string) {
  if (geo.attributes.bone) return; const p = geo.attributes.position, n = p.count, ids = new Float32Array(n * 4), ws = new Float32Array(n * 4);
  const id: number[] = [], wt: number[] = [];
  const put = (i: number, l: W, right: boolean) => {
    id.length = wt.length = 0; let sum = 0; for (const [b, w] of l) { if (w <= 0.004) continue; const k = b >= CLAV ? side(b, right) : b, at = id.indexOf(k); if (at < 0) { id.push(k); wt.push(w); } else wt[at] += w; }
    while (id.length > 4) { const least = wt.indexOf(Math.min(...wt)); id.splice(least, 1); wt.splice(least, 1); } for (const w of wt) sum += w; for (let j = 0; j < id.length; j++) { ids[i * 4 + j] = id[j]; ws[i * 4 + j] = wt[j] / sum; }
  };
  if (key[0] === '_' && !key.includes('connective')) {
    if (/animal/.test(key)) { const neck = key === '_animalneck'; for (let i = 0; i < n; i++) put(i, [[neck ? NECK : HEAD, 1]], false); } else {
      const up = Array.from({ length: n }, (_, i) => i), f = (x: number) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; }, seen = new Map<number, number>(), ix = geo.index!;
      for (let i = 0; i < n; i++) { const k = (Math.round(p.getX(i) * 1e4) + 5000) * 4e8 + Math.round(p.getY(i) * 1e4) * 1e4 + Math.round(p.getZ(i) * 1e4) + 2000, o = seen.get(k); if (o === undefined) seen.set(k, i); else up[f(i)] = f(o); }
      for (let i = 0; i < ix.count; i += 3) { const a = f(ix.getX(i)); up[f(ix.getX(i + 1))] = a; up[f(ix.getX(i + 2))] = f(a); }
      const box = new Map<number, [V3, V3]>(), P = (i: number): V3 => [p.getX(i), p.getY(i), p.getZ(i)];
      for (let i = 0; i < n; i++) { const r = f(i), q = P(i), b = box.get(r); if (!b) box.set(r, [[...q], [...q]]); else for (let j = 0; j < 3; j++) { b[0][j] = Math.min(b[0][j], q[j]); b[1][j] = Math.max(b[1][j], q[j]); } }
      const l = new Map<number, [W, boolean]>(); for (const [r, [lo, hi]] of box) { const cx = (lo[0] + hi[0]) / 2, right = cx < 0, a: V3 = right ? [-hi[0], lo[1], lo[2]] : lo, b: V3 = right ? [-lo[0], hi[1], hi[2]] : hi; l.set(r, [bone(a, b, Math.abs(cx), (lo[1] + hi[1]) / 2), right]); }
      for (let i = 0; i < n; i++) put(i, ...l.get(f(i))!);
    }
  } else { const f = rule(key); for (let i = 0; i < n; i++) { const x = p.getX(i); put(i, f(Math.abs(x), p.getY(i), p.getZ(i)), x < 0); } }
  geo.setAttribute('bone', new THREE.BufferAttribute(ids, 4)); geo.setAttribute('pull', new THREE.BufferAttribute(ws, 4));
}
