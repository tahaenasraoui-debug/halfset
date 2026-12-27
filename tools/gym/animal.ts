/** One furry animal of the website film: skin, head, shorts, belt and tail on the app's own joints, with paws that can hold a bar. */
import * as THREE from 'three';
import { ARM, BONES, CHEST, CLAV, FORE, HAND, HEAD, HIPS, J, Rig, side, type Pose } from '../../src/ui/rig';

interface Info { name: string; v: number; i: number; p: number; n: number; bone: number; pull: number; q: number; col?: number; gloss?: number; mw?: number }
interface File { name: string; at: [number, number, number]; top: number; shorts: number[]; fur: number[]; muscles: string[]; parts: Info[] }
export const HOT = new THREE.Color('#ff4a34');
/** One value for every picture sample: how high the layer of hair drawn now stands, from 0 (skin) to 1 (tips). */
export const HAIR = { value: 0 };
const SIZE = [0.93, 0.97, 1, 1.05, 1.1, 1.16], FUR = [0.017, 0.015, 0.006, 0.021, 0.023, 0.026], PAW = [0.92, 1, 1.04, 1.14, 1.2, 1.28], X = new THREE.Vector3(1, 0, 0), BACK = new THREE.Vector3(0, 0, -1);
/** Red is only for working muscles, so nobody wears it. */
const SHORTS = ['#1f6f73', '#2c4d83', '#e2b03a', '#ece6d8', '#c9b27e', '#23292d'], STRIPE = ['#e9e3d4', '#e9e3d4', '#2b3a40', '#1f6f73', '#5b3a22', '#e9e3d4'];
const NOISE = `float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);} vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float soft(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const LIMB = 'mat4 limb = pull.x*bones[int(bone.x+.5)]+pull.y*bones[int(bone.y+.5)]+pull.z*bones[int(bone.z+.5)]+pull.w*bones[int(bone.w+.5)];';
/** Two joints and the side the knee or elbow points to, as a turning matrix. */
const frame = (a: THREE.Vector3, b: THREE.Vector3, front: THREE.Vector3) => { const y = a.clone().sub(b).normalize(), x = new THREE.Vector3().crossVectors(y, front).normalize(); return new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)); };
const shift = (v: THREE.Vector3, s = 1) => new THREE.Matrix4().makeTranslation(v.x * s, v.y * s, v.z * s);

export class Animal {
  root = new THREE.Group(); inner = new THREE.Group(); rig: Rig; at: THREE.Vector3; size: number; file: File; glow = { value: 0 }; hair: THREE.Mesh[] = []; belt!: THREE.Mesh; pose: Pose = {};
  private skin!: THREE.BufferGeometry; private mw!: Uint8Array; private tail: { g: THREE.BufferGeometry; put: (t: number) => void } | null = null; private len = { value: 0 }; private mats: THREE.Matrix4[];
  constructor(buf: ArrayBuffer, public no: number) {
    const n = new DataView(buf).getUint32(0, true), f = this.file = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as File, base = 4 + n; this.at = new THREE.Vector3(...f.at); this.rig = new Rig(this.at); this.mats = this.rig.mats; this.size = SIZE[no]; this.len.value = FUR[no];
    this.root.add(this.inner); this.inner.position.y = -this.at.y; this.root.scale.setScalar(this.size);
    for (const p of f.parts) {
      const g = new THREE.BufferGeometry(), a = (name: string, x: THREE.BufferAttribute) => g.setAttribute(name, x); a('position', new THREE.BufferAttribute(new Float32Array(buf, base + p.p, p.v * 3), 3)); a('normal', new THREE.BufferAttribute(new Float32Array(buf, base + p.n, p.v * 3), 3)); a('bone', new THREE.BufferAttribute(new Uint8Array(buf, base + p.bone, p.v * 4), 4)); a('pull', new THREE.BufferAttribute(new Uint8Array(buf, base + p.pull, p.v * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, base + p.q, p.i), 1));
      const heat = new Float32Array(p.v), shine = new Float32Array(p.v), hairy = new Float32Array(p.v).fill(1), col = new Float32Array(p.v * 3).fill(1), c = new THREE.Color();
      if (p.col !== undefined) { const s = new Uint8Array(buf, base + p.col, p.v * 3); for (let i = 0; i < p.v; i++) { c.setRGB(s[i * 3] / 255, s[i * 3 + 1] / 255, s[i * 3 + 2] / 255, THREE.SRGBColorSpace).multiplyScalar(no === 3 ? 2.3 : no === 4 ? 1.55 : 1); col.set([c.r, c.g, c.b], i * 3); } }
      if (p.gloss !== undefined) { const s = new Uint8Array(buf, base + p.gloss, p.v); for (let i = 0; i < p.v; i++) { shine[i] = s[i] === 255 ? 1 : 0; hairy[i] = s[i] === 0 ? 1 : 0; } }
      a('heat', new THREE.BufferAttribute(heat, 1)); a('shine', new THREE.BufferAttribute(shine, 1)); a('hairy', new THREE.BufferAttribute(hairy, 1)); a('color', new THREE.BufferAttribute(col, 3));
      if (p.name === 'skin') { this.skin = g; this.mw = new Uint8Array(buf, base + p.mw!, p.v * f.muscles.length); }
      const cloth = p.name === 'shorts' || p.name === 'belt', m = this.add(g, cloth ? { color: p.name === 'belt' ? '#5b3a22' : SHORTS[no], roughness: p.name === 'belt' ? 0.55 : 0.92 } : { roughness: 0.88 }, !cloth, p.name === 'head' ? 0.62 : p.name === 'shorts' ? 2 : 1); if (p.name === 'belt') { this.belt = m; m.visible = false; }
    }
    this.makeTail(); this.set({});
  }
  private add(g: THREE.BufferGeometry, look: THREE.MeshStandardMaterialParameters, furry: boolean, short = 1) {
    const make = (hair: boolean) => {
      const m = new THREE.MeshStandardMaterial({ ...look, vertexColors: true, side: hair ? THREE.DoubleSide : THREE.FrontSide }), len = this.len, glow = this.glow;
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, { bones: { value: this.mats }, uGlow: glow, uHot: { value: HOT }, uH: HAIR, uLen: len, uShort: { value: short }, uStripe: { value: new THREE.Color(STRIPE[this.no]) } });
        s.vertexShader = `attribute vec4 bone,pull; attribute float heat,shine,hairy; uniform mat4 bones[${BONES}]; uniform float uH,uLen,uShort; varying float vHeat,vShine,vHairy; varying vec3 vRest,vOut;\n${s.vertexShader}`.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${LIMB} objectNormal = mat3(limb)*objectNormal;`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>\nvHeat=heat; vShine=shine; vHairy=hairy; vRest=position; vOut=normal; ${hair ? 'transformed += normal*uLen*uShort*uH*hairy;' : ''} transformed = (limb*vec4(transformed,1.)).xyz; ${hair ? 'transformed.y -= uLen*uShort*uH*uH*.45;' : ''}`);
        s.fragmentShader = `uniform float uGlow,uH; uniform vec3 uHot,uStripe; varying float vHeat,vShine,vHairy; varying vec3 vRest,vOut; ${NOISE}\n${s.fragmentShader}`
          .replace('#include <color_fragment>', `#include <color_fragment>\n${hair ? `if (vHairy<.5) discard; vec3 q=vRest*${short < 1 ? '520.' : '430.'}, id=floor(q); vec3 o=h33(id); float keep=length(fract(q)-.5-(o-.5)*.4); if (keep > (1.-uH*.92)*(.42+.34*o.x)) discard; diffuseColor.rgb *= .8+.42*uH+.16*(o.y-.5);` : furry ? 'diffuseColor.rgb *= mix(1., .74 + .16*soft(vRest*120.), step(.5,vHairy)*(1.-vShine));' : short === 2 ? `float side=smoothstep(.72,.8,abs(normalize(vOut).x)); diffuseColor.rgb = mix(diffuseColor.rgb, uStripe, side*smoothstep(.021,.0185,abs(vRest.z-(${(this.at.z - 0.022).toFixed(4)})))); diffuseColor.rgb *= .93+.07*sin(vRest.y*2600.)*sin((vRest.x+vRest.z)*2600.);` : ''}
            float hot = clamp(vHeat*uGlow,0.,1.); diffuseColor.rgb = mix(diffuseColor.rgb, uHot, hot*.84);`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .13, vShine);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uHot*hot*GLOW;').replace('void main() {', 'uniform float uPart;\nvoid main() {').replaceAll('GLOW', '.44*uPart');
        s.uniforms.uPart = PART;
      };
      m.customProgramCacheKey = () => `a${hair}${furry}${short}`; return m;
    };
    const mesh = new THREE.Mesh(g, make(false)), d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => { s.uniforms.bones = { value: this.mats }; s.vertexShader = `attribute vec4 bone,pull; uniform mat4 bones[${BONES}];\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n${LIMB} transformed = (limb*vec4(transformed,1.)).xyz;`); }; d.customProgramCacheKey = () => 'ad';
    mesh.customDepthMaterial = d; mesh.castShadow = mesh.receiveShadow = true; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(this.at.x, this.at.y + 0.95, this.at.z), 1.4); this.inner.add(mesh);
    if (furry) { const h = new THREE.Mesh(g, make(true)); h.receiveShadow = true; this.inner.add(h); this.hair.push(h); }
    return mesh;
  }
  /** Which muscles work, from 0 to 1. The same numbers as in the app. */
  work(credits: Record<string, number>) { const h = this.skin.getAttribute('heat') as THREE.BufferAttribute, k = this.file.muscles.length, w = this.file.muscles.map(m => { const c = credits[m] ?? 0; return c < 1 && this.no === 5 ? c * 0.3 : c; }); // a soft red on white fur looks like bare skin
    for (let i = 0; i < h.count; i++) { let s = 0; for (let j = 0; j < k; j++) if (w[j]) s += (this.mw[i * k + j] / 255) * w[j]; h.array[i] = s; } h.needsUpdate = true; }
  set(p: Pose, t = 0) { this.pose = p; this.rig.set(p); this.tail?.put(t); }
  /** Where a muscle is best seen from the camera, followed through the movement, in the world. The website draws its lines to these spots. */
  mark(muscle: string, cam: THREE.Camera) {
    // Shorts and belt cover these two, so they get a spot on the hip and on the waist, on the side of the labels.
    const under = ({ glutes: [0.15, 0.89, -0.05], erectors: [0.1, 1.11, -0.07] } as Record<string, [number, number, number]>)[muscle]; if (under) { const [l, r] = [false, true].map(right => this.point(under, HIPS, right)); return l.clone().project(cam).x > r.clone().project(cam).x ? l : r; }
    const g = this.skin, P = g.getAttribute('position'), N = g.getAttribute('normal'), B = g.getAttribute('bone'), W = g.getAttribute('pull'), posed = (from: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number, turn = false) => { const p = new THREE.Vector3().fromBufferAttribute(from, i), out = new THREE.Vector3(); for (let c = 0; c < 4; c++) { const w = W.getComponent(i, c), m = this.mats[B.getComponent(i, c)]; if (w) out.addScaledVector(turn ? p.clone().transformDirection(m) : p.clone().applyMatrix4(m), w); } return out; };
    const list = (this.marks[muscle] ??= (() => {
      const k = this.file.muscles.length, j = this.file.muscles.indexOf(muscle), eye = this.inner.worldToLocal(cam.position.clone()), outer = this.outside(), all: { i: number; p: THREE.Vector3; score: number }[] = []; let most = 0; for (let i = 0; i < P.count; i++) most = Math.max(most, this.mw[i * k + j]);
      for (let i = 0; i < P.count; i += 2) { if (!outer[i] || this.mw[i * k + j] < most * 0.7) continue; const p = posed(P, i), seen = posed(N, i, true).normalize().dot(eye.clone().sub(p).normalize()), x = this.inner.localToWorld(p.clone()).project(cam).x; all.push({ i, p, score: (seen < 0 ? 3 * seen : 2 * Math.min(seen, 0.35)) + 2 * x + (muscle === 'biceps' ? 2 * P.getY(i) : 0) }); // the biceps by its belly, near the elbow the brachialis shows
      } // The labels hang on the right. A muscle on the far side gets its line at the edge of the body.
      const best = all.reduce((a, b) => (b.score > a.score ? b : a)); return all.filter(a => a.p.distanceTo(best.p) < 0.045).map(a => a.i);
    })()), mid = new THREE.Vector3(); for (const i of list) mid.add(posed(P, i)); return this.inner.localToWorld(mid.divideScalar(list.length));
  }
  private marks: Record<string, number[]> = {};
  /** Which points are on the outside: the upper body and the two legs. The skin also closes around the hollow of the chest. */
  private outside() {
    const g = this.skin, P = g.getAttribute('position'), I = g.index!.array, up = Int32Array.from({ length: P.count }, (_, i) => i), top = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, parts = new Map<number, { n: number; box: THREE.Box3 }>(), p = new THREE.Vector3();
    for (let i = 0; i < I.length; i += 3) { const a = top(I[i]); up[top(I[i + 1])] = a; up[top(I[i + 2])] = a; } for (let i = 0; i < P.count; i++) { const k = top(i); if (!parts.has(k)) parts.set(k, { n: 0, box: new THREE.Box3() }); const x = parts.get(k)!; x.n++; x.box.expandByPoint(p.fromBufferAttribute(P, i)); }
    const main = [...parts.values()].reduce((a, b) => (b.n > a.n ? b : a)); return Uint8Array.from(up, (_, i) => { const x = parts.get(top(i))!; return +(x === main || (x.n > P.count * 0.05 && !main.box.containsBox(x.box))); });
  }
  /** Dogs run with the tongue out. */
  private makeTongue() {
    const N = 9, R = 12, n = (N + 1) * R, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx: number[] = [], c = new THREE.Color('#e4707f'), base = new THREE.Vector3(0, 1.43, -0.03), big = 1.55, from = new THREE.Vector3(0.006, 1.511, 0.118).sub(base).multiplyScalar(big).add(base).add(this.at);
    for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + ((j + 1) % R); idx.push(a, a + R, b, b, a + R, b + R); }
    g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3)); g.setAttribute('bone', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(HEAD), 4)); g.setAttribute('pull', new THREE.BufferAttribute(new Uint8Array(n * 4).map((_, i) => (i % 4 ? 0 : 255)), 4, true)); for (const k of ['heat', 'shine', 'hairy']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n).fill(k === 'shine' ? 0.6 : 0), 1));
    const tail = this.tail!.put; this.tail!.put = t => { tail(t); let p = from.clone(); for (let i = 0; i <= N; i++) { const k = i / N, a = -0.75 - 1.15 * k + 0.4 * k * Math.sin(t * Math.PI * 12 - k * 2.2), d = new THREE.Vector3(0, Math.sin(a), Math.cos(a)), up = new THREE.Vector3(0, Math.cos(a), -Math.sin(a)), w = 0.0185 * Math.sqrt(Math.max(0, 1 - Math.max(0, (k - 0.55) / 0.45) ** 2)) * (0.8 + 0.3 * k), h = 0.0055 * Math.sqrt(Math.max(0, 1 - k ** 6)); for (let j = 0; j < R; j++) { const q = (j / R) * Math.PI * 2, z = (i * R + j) * 3, x = Math.cos(q), y = Math.sin(q), o = up.clone().multiplyScalar(y); pos.set([p.x + x * w, p.y + o.y * h, p.z + o.z * h], z); nor.set([x * 0.3, o.y, o.z], z); } p = p.clone().addScaledVector(d, 0.078 / N); } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; };
    this.add(g, { roughness: 0.6 }, false);
  }
  /** A joint of the model at rest, moved along with a bone, in the world. */
  point(k: [number, number, number], b: number, right = false) { return this.inner.localToWorld(new THREE.Vector3(right ? -k[0] : k[0], k[1], k[2]).add(this.at).applyMatrix4(this.mats[b])); }
  /** Puts a paw on a point in the world. `elbow` is where the elbow points, in the body's own directions: x outward, y up, z forward. Returns how far it falls short. */
  reach(right: boolean, to: THREE.Vector3, elbow: [number, number, number], turn = 0) {
    const M = this.mats, r3 = (k: readonly number[]) => new THREE.Vector3(right ? -k[0] : k[0], k[1], k[2]).add(this.at), A0 = r3(J.arm), B0 = r3(J.fore), C0 = r3(J.hand), paw = 0.056 * PAW[this.no], S = A0.clone().applyMatrix4(M[side(CLAV, right)]), T = this.inner.worldToLocal(to.clone()), l1 = A0.distanceTo(B0), l2 = B0.distanceTo(C0) + paw, d = T.clone().sub(S), far = d.length(), len = Math.min(far, (l1 + l2) * 0.9985), dir = d.normalize(), end = S.clone().addScaledVector(dir, len);
    const pole = new THREE.Vector3(right ? -elbow[0] : elbow[0], elbow[1], elbow[2]); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), K = S.clone().addScaledVector(dir, x).addScaledVector(pole, h);
    M[side(ARM, right)].copy(shift(S)).multiply(frame(S, K, pole)).multiply(frame(A0, B0, BACK).transpose()).multiply(shift(A0, -1)); const F = M[side(FORE, right)].copy(shift(K)).multiply(frame(K, end, pole)).multiply(frame(B0, C0, BACK).transpose()).multiply(shift(B0, -1));
    M[side(HAND, right)].copy(F).multiply(shift(C0)).multiply(new THREE.Matrix4().makeRotationAxis(C0.clone().sub(B0).normalize(), (turn * Math.PI) / 180 * (right ? -1 : 1))).multiply(shift(C0, -1)); return far - len;
  }
  /** The middle of a paw and which way it is turned, in the world. */
  paw(right: boolean) { const C0 = new THREE.Vector3(...J.hand), B0 = new THREE.Vector3(...J.fore), d = C0.clone().sub(B0).normalize(), c = C0.addScaledVector(d, 0.056 * PAW[this.no]), m = this.inner.matrixWorld.clone().multiply(this.mats[side(HAND, right)]), at = new THREE.Vector3(right ? -c.x : c.x, c.y, c.z).add(this.at).applyMatrix4(m), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(m)); return { at, q }; }
  private makeTail() {
    const no = this.no, long = [0.62, 0.36, 0.07, 0.075, 0.08, 0.09][no], r0 = [0.02, 0.021, 0.04, 0.042, 0.046, 0.05][no], N = 26, R = 12, g = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * R * 3), nor = new Float32Array(pos.length), n = (N + 1) * R, idx: number[] = [], fur = new THREE.Color().setRGB(this.file.fur[0] / 255, this.file.fur[1] / 255, this.file.fur[2] / 255, THREE.SRGBColorSpace), dark = fur.clone().multiplyScalar(0.5), col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i <= N; i++) for (let j = 0; j < R; j++) { c.copy(fur); if (no === 0) c.lerp(dark, Math.sin(i * 1.15) > 0.35 || i > N - 4 ? 0.75 : 0); if (no === 1 && i > N - 6) c.lerp(new THREE.Color('#f0dab8'), 0.8); col.set([c.r, c.g, c.b], (i * R + j) * 3); if (i < N) { const a = i * R + j, b = i * R + ((j + 1) % R); idx.push(a, b, a + R, b, b + R, a + R); } }
    g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('bone', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(HIPS), 4)); g.setAttribute('pull', new THREE.BufferAttribute(new Uint8Array(n * 4).map((_, i) => (i % 4 ? 0 : 255)), 4, true)); for (const k of ['heat', 'shine']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('hairy', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
    const from = new THREE.Vector3(0, 0.985, -0.118 - 0.012 * no).add(this.at);
    this.tail = { g, put: (t: number) => {
      const P: THREE.Vector3[] = []; let p = from.clone(), a = no === 0 ? -0.5 : no === 1 ? 0.75 : -0.1, yaw = 0; const w = t * Math.PI * 2; for (let i = 0; i <= N; i++) { P.push(p.clone()); const k = i / N; if (no === 0) { a += (0.17 * Math.sin(k * 5.2 - 0.3 + 0.25 * Math.sin(w)) + 0.045); yaw += 0.075 * Math.sin(w - k * 5); } else if (no === 1) { a += 0.055; yaw += 0.055 * Math.sin(w * 4 - k * 1.2); } p = p.clone().add(new THREE.Vector3(Math.sin(yaw) * Math.cos(a), Math.sin(a), -Math.cos(a) * Math.cos(yaw)).multiplyScalar(long / N)); }
      for (let i = 0; i <= N; i++) { const d = P[Math.min(N, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), u = new THREE.Vector3().crossVectors(d, X).normalize(), v = new THREE.Vector3().crossVectors(d, u), k = i / N, r = r0 * (no > 1 ? Math.sqrt(Math.max(0, 1 - k ** 2.2)) : (1 - 0.35 * k) * Math.sqrt(Math.max(0, 1 - Math.max(0, (k - 0.9) / 0.1) ** 2))); for (let j = 0; j < R; j++) { const q = (j / R) * Math.PI * 2, o = u.clone().multiplyScalar(Math.cos(q)).addScaledVector(v, Math.sin(q)), z = (i * R + j) * 3; pos.set([P[i].x + o.x * r, P[i].y + o.y * r, P[i].z + o.z * r], z); nor.set([o.x, o.y, o.z], z); } }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    } };
    this.add(g, { roughness: 0.9 }, true); if (no === 1) this.makeTongue(); this.tail.put(0);
  }
  get chest() { return this.mats[CHEST]; } get head() { return this.mats[HEAD]; }
}
/** The share of the glow that one light pass carries, so all passes together add it once. */
export const PART = { value: 1 };
