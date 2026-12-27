import * as THREE from 'three';
/** Angles in degrees, distances in metres. Everything left out is 0, which is the model standing still. L is his own left side, R is mirrored, so the same numbers give a symmetric pose.
 *  Arm: a out to the side, f forward (minus) or back, t turn around its own length, e elbow, w wrist, v wrist turn. Foot: u, y, z moved out, up and forward, o toes out, p toes down, k knee out.
 *  Body: hx hy hz hips moved, px py pz hips turned, sx sy sz back, nx ny nz head, gx whole body to his left, gy whole body turned, gl whole body leaning. */
export type Pose = Record<string, number>;
export const BONES = 19;
export const HIPS = 0, SPINE = 1, CHEST = 2, NECK = 3, HEAD = 4, CLAV = 5, ARM = 6, FORE = 7, HAND = 8, THIGH = 13, SHIN = 14, FOOT = 15, side = (b: number, right: boolean) => (right ? b + (b >= THIGH ? 3 : 4) : b);
export type V3 = [number, number, number];
/** Joints of the model at rest, in its own metres, left side. */
export const J = { hips: [0, 0.93, -0.02], spine: [0, 1.02, -0.03], chest: [0, 1.16, -0.05], neck: [0, 1.44, -0.03], head: [0, 1.53, -0.01], clav: [0.02, 1.4, 0], arm: [0.172, 1.372, -0.03], fore: [0.228, 1.112, -0.036], hand: [0.262, 0.855, 0.015], thigh: [0.088, 0.855, -0.01], shin: [0.08, 0.44, -0.018], foot: [0.078, 0.07, -0.04] } satisfies Record<string, V3>;
const D = Math.PI / 180, X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
export class Rig {
  /** One matrix per bone, in the space of the whole body. */
  mats = Array.from({ length: BONES }, () => new THREE.Matrix4());
  constructor(private at: THREE.Vector3) {}
  /** Makes a material follow the bones. Each point also carries how far it swells outward, so a muscle can grow without its points being sent again. */
  dress(mat: THREE.Material) {
    mat.onBeforeCompile = s => {
      s.uniforms.bones = { value: this.mats };
      s.vertexShader = `attribute vec4 bone; attribute vec4 pull; attribute float puff; uniform mat4 bones[${BONES}];\n${s.vertexShader}`
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nmat4 limb = pull.x * bones[int(bone.x + 0.5)] + pull.y * bones[int(bone.y + 0.5)] + pull.z * bones[int(bone.z + 0.5)] + pull.w * bones[int(bone.w + 0.5)];\nobjectNormal = mat3(limb) * objectNormal;`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (limb * vec4(transformed + normal * puff, 1.0)).xyz;');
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
