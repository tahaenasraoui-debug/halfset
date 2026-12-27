import * as THREE from 'three';
/** Angles in degrees, distances in metres. Everything left out is 0, which is the model standing still. L is his own left side, R is mirrored, so the same numbers give a symmetric pose.
 *  Arm: a out to the side, f forward (minus) or back, t turn around its own length, e elbow, w wrist, v wrist turn. Foot: u, y, z moved out, up and forward, o toes out, p toes down, k knee out.
 *  Body: hx hy hz hips moved, px py pz hips turned, sx sy sz back, nx ny nz head, gx whole body to his left, gy whole body turned, gl whole body leaning. */
export type Pose = Record<string, number>;
export const BONES = 19;
const HIPS = 0, SPINE = 1, CHEST = 2, NECK = 3, HEAD = 4, CLAV = 5, ARM = 6, FORE = 7, HAND = 8, THIGH = 13, SHIN = 14, FOOT = 15, side = (b: number, right: boolean) => (right ? b + (b >= THIGH ? 3 : 4) : b);
type V3 = [number, number, number];
/** Joints of the model at rest, in its own metres, left side. */
const J = { hips: [0, 0.93, -0.02], spine: [0, 1.02, -0.03], chest: [0, 1.16, -0.05], neck: [0, 1.44, -0.03], head: [0, 1.53, -0.01], clav: [0.02, 1.4, 0], arm: [0.172, 1.372, -0.03], fore: [0.228, 1.112, -0.036], hand: [0.262, 0.855, 0.015], thigh: [0.088, 0.855, -0.01], shin: [0.08, 0.44, -0.018], foot: [0.078, 0.07, -0.04] } satisfies Record<string, V3>;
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
const D = Math.PI / 180, X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
export class Rig {
  /** One matrix per bone, in the space of the whole body. */
  mats = Array.from({ length: BONES }, () => new THREE.Matrix4());
  constructor(private at: THREE.Vector3) {}
  /** Makes a material follow the bones. `off` is where the piece sits in the body. */
  dress(mat: THREE.Material, off: THREE.Vector3) {
    mat.onBeforeCompile = s => {
      s.uniforms.bones = { value: this.mats }; s.uniforms.off = { value: off };
      s.vertexShader = `attribute vec4 bone; attribute vec4 pull; uniform mat4 bones[${BONES}]; uniform vec3 off;\n${s.vertexShader}`
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nmat4 limb = pull.x * bones[int(bone.x + 0.5)] + pull.y * bones[int(bone.y + 0.5)] + pull.z * bones[int(bone.z + 0.5)] + pull.w * bones[int(bone.w + 0.5)];\nobjectNormal = mat3(limb) * objectNormal;`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (limb * vec4(transformed + off, 1.0)).xyz - off;');
    };
    mat.customProgramCacheKey = () => 'limbs';
  }
  private j(k: keyof typeof J, right = false) { const [x, y, z] = J[k]; return new THREE.Vector3(right ? -x : x, y, z).add(this.at); }
  /** Turns around a joint. */
  private turn(at: THREE.Vector3, q: THREE.Quaternion) { return new THREE.Matrix4().makeTranslation(at.x, at.y, at.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z)); }
  set(p: Pose) {
    const g = (k: string) => p[k] ?? 0, q = (x: number, y: number, z: number, o: THREE.EulerOrder = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x * D, y * D, z * D, o)), M = this.mats, mul = (a: number, b: THREE.Matrix4, to: number) => M[to].multiplyMatrices(M[a], b);
    const floor = this.at.y, feet = [false, true].map(r => {
      const s = r ? 'R' : 'L', m = r ? -1 : 1, a = this.j('foot', r), pit = g(`${s}p`) * D, low = Math.min(...[[-0.066, 0.15], [-0.066, -0.05]].map(([y, z]) => y * Math.cos(pit) - z * Math.sin(pit))), up = -0.066 - low;
      a.x += m * g(`${s}u`); a.y += g(`${s}y`) + up; a.z += g(`${s}z`); return { a, s, r, m, on: g(`${s}y`) < 0.02, yaw: m * g(`${s}o`) * D, pit };
    });
    // The hips go where they are told, but never higher than the standing legs reach.
    const hips = this.turn(this.j('hips'), q(g('px'), g('py'), g('pz'))), L1 = this.j('thigh').distanceTo(this.j('shin')), L2 = this.j('shin').distanceTo(this.j('foot')), reach = (L1 + L2) * 0.998; let drop = g('hy');
    for (const f of feet) if (f.on) { const h = this.j('thigh', f.r).applyMatrix4(hips), dx = h.x + g('hx') - f.a.x, dz = h.z + g('hz') - f.a.z; drop = Math.min(drop, f.a.y + Math.sqrt(Math.max(0.01, reach * reach - dx * dx - dz * dz)) - h.y); }
    M[HIPS].makeTranslation(g('hx'), drop, g('hz')).multiply(hips);
    const half = q(g('sx') / 2, g('sy') / 2, g('sz') / 2), nod = q(g('nx') / 2, g('ny') / 2, g('nz') / 2); mul(HIPS, this.turn(this.j('spine'), half), SPINE); mul(SPINE, this.turn(this.j('chest'), half), CHEST); mul(CHEST, this.turn(this.j('neck'), nod), NECK); mul(NECK, this.turn(this.j('head'), nod), HEAD);
    for (const r of [false, true]) {
      const s = r ? 'R' : 'L', m = r ? -1 : 1, a = g(`${s}a`), f = g(`${s}f`), lift = Math.min(38, Math.max(0, Math.max(a, -f * 0.6) - 25) * 0.3), b = (x: number) => side(x, r);
      mul(CHEST, this.turn(this.j('clav', r), q(0, 0, m * (lift + g(`${s}s`)))), b(CLAV)); mul(b(CLAV), this.turn(this.j('arm', r), q(f, m * g(`${s}t`), m * (a - lift), 'ZXY')), b(ARM));
      // The elbow is a hinge across the arm, which hangs a little outward.
      const d = this.j('hand', r).sub(this.j('fore', r)).normalize(), hinge = new THREE.Vector3().crossVectors(Z, d).normalize(); mul(b(ARM), this.turn(this.j('fore', r), new THREE.Quaternion().setFromAxisAngle(hinge, -g(`${s}e`) * D)), b(FORE)); mul(b(FORE), this.turn(this.j('hand', r), new THREE.Quaternion().setFromAxisAngle(d, m * g(`${s}v`) * D).multiply(q(-g(`${s}w`), 0, 0))), b(HAND));
    }
    for (const f of feet) {
      const H0 = this.j('thigh', f.r), K0 = this.j('shin', f.r), A0 = this.j('foot', f.r), H = H0.clone().applyMatrix4(M[HIPS]), A = f.a, to = A.clone().sub(H), len = Math.min(to.length(), reach), dir = to.normalize(), end = H.clone().addScaledVector(dir, len);
      const out = f.yaw + f.m * g(`${f.s}k`) * D, pole = new THREE.Vector3(Math.sin(out), 0.12, Math.cos(out)); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const x = (L1 * L1 - L2 * L2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, L1 * L1 - x * x)), K = H.clone().addScaledVector(dir, x).addScaledVector(pole, h);
      const frame = (a: THREE.Vector3, b: THREE.Vector3, front: THREE.Vector3) => { const y = a.clone().sub(b).normalize(), xx = new THREE.Vector3().crossVectors(y, front).normalize(); return new THREE.Matrix4().makeBasis(xx, y, new THREE.Vector3().crossVectors(xx, y)); };
      const limb = (a0: THREE.Vector3, b0: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, to: number) => M[to].makeTranslation(a.x, a.y, a.z).multiply(frame(a, b, pole)).multiply(frame(a0, b0, Z).transpose()).multiply(new THREE.Matrix4().makeTranslation(-a0.x, -a0.y, -a0.z));
      const front = pole.clone(); void front; limb(H0, K0, H, K, side(THIGH, f.r)); limb(K0, A0, K, end, side(SHIN, f.r));
      M[side(FOOT, f.r)].makeTranslation(end.x, end.y, end.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromAxisAngle(Y, f.yaw).multiply(new THREE.Quaternion().setFromAxisAngle(X, f.pit)))).multiply(new THREE.Matrix4().makeTranslation(-A0.x, -A0.y, -A0.z));
    }
    const all = new THREE.Matrix4().makeTranslation(g('gx'), floor + g('gz'), 0).multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromAxisAngle(Z, g('gl') * D).multiply(new THREE.Quaternion().setFromAxisAngle(Y, g('gy') * D)))).multiply(new THREE.Matrix4().makeTranslation(0, -floor, 0));
    for (const m of M) m.premultiply(all);
  }
  /** Moves a group that belongs to the head, like the bandana. */
  follow(o: THREE.Object3D, at: THREE.Vector3) { const m = this.mats[HEAD].clone().multiply(new THREE.Matrix4().makeTranslation(at.x, at.y, at.z)); m.decompose(o.position, o.quaternion, new THREE.Vector3()); }
}
