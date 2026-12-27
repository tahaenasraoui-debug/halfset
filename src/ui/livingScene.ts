import * as THREE from 'three';
import { BodyScene, type Part } from './bodyScene';
import * as O from './organs';
import { BEAT, beatsOf, blend, ORDER, POSES, REST, type Move } from './moves';
import { Rig, weigh, type Pose } from './rig';
import type { Theme } from './theme';

export type Focus = 'all' | 'muscles' | 'lungs' | 'brain' | 'stomach' | 'band';
/** Everything from 0 to 1. `built` is months of work, `now` the last weeks. */
export interface Life { muscles: Record<string, number>; body: number; lungs: { built: number; now: number }; brain: { built: number; now: number }; stomach: { built: number; now: number }; band: string | null }
const PALE = '#A9B0B1';
/** How far a muscle can swell, in metres, from never trained to fully built. Thin deep muscles hardly change. */
const SWELL: [RegExp, number][] = [[/pectoralis_major|gluteus_max/, 0.021], [/deltoid|vastus|rectus_femoris|triceps|biceps_brachii/, 0.0185], [/latissimus|gastroc|trapezius|biceps_femoris|semi/, 0.015], [/brachi|soleus|adductor|teres_major|infraspin|flexor_carpi|extensor_carpi|longissimus|iliocostalis/, 0.009], [/rectus_abdominis|oblique|sternocleid|tibialis_ant/, 0.0065]];
const START = 0.4; // someone who never trained starts a little below the model's own size
export class LivingScene extends BodyScene {
  organs: { focus: Focus; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhongMaterial>; tone: string }[] = [];
  lungsAt = new THREE.Group(); brainAt = new THREE.Group(); stomachAt = new THREE.Group(); bandAt = new THREE.Group();
  life: Life | null = null; focus: Focus = 'all'; theme: Theme | null = null; still = false; t0 = Date.now();
  net: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial> | null = null; dots: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> | null = null;
  rig: Rig; private bandHome = new THREE.Vector3(); pose: Pose = REST;
  /** What he is doing now, since when, and from which pose he came. */
  private turnNo = -1; private began = 0; private from: Pose = REST; private until = 0; onMove: (m: Move) => void = () => {};
  private base = new Map<THREE.Mesh, { p: Float32Array; n: Float32Array; k: Float32Array; amount: number; g: number }>();
  private eye = { y: 0, zoom: 1 }; private aim = { y: 0, zoom: 1 }; private far = 5; private last = 0; private timer: ReturnType<typeof setTimeout> | null = null; private spots: Record<Focus, { y: number; zoom: number }>;
  constructor(r: THREE.WebGLRenderer, parts: Part[], after: () => void, tier = 0) {
    super(r, parts, after, tier); this.root.updateMatrixWorld(true); const inner = this.root.children[0];
    for (const m of this.meshes) weigh(m.geometry, m.userData.key);
    for (const m of this.meshes) { const amount = SWELL.find(([x]) => x.test(m.userData.key))?.[1] ?? 0; if (!amount) continue; const full = m.geometry, k = (full.userData.belly ??= belly(full.attributes.position.array as Float32Array)) as Float32Array; m.geometry = full.clone(); const p = m.geometry.attributes.position.array as Float32Array; this.base.set(m, { p: p.slice(), n: (m.geometry.attributes.normal.array as Float32Array).slice(), k, amount: amount / m.scale.x, g: -1 }); }
    const box = (re: RegExp) => { const b = new THREE.Box3(); for (const m of this.meshes) if (re.test(m.userData.key)) b.expandByObject(m, true); return b; };
    const chest = box(/^pectoralis_major/), abs = box(/^rectus_abdominis/), back = box(/^(longissimus|iliocostalis)_thoracis/), head = this.head();
    const C = chest.getCenter(new THREE.Vector3()), S = chest.getSize(new THREE.Vector3()), mid = (Math.max(back.max.z, back.min.z) + C.z) / 2 + 0.012;
    const add = (g: THREE.BufferGeometry, focus: Focus, tone: string, to: THREE.Group) => { const mesh = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: PALE, shininess: 26, specular: '#3a3a3a', side: focus === 'band' ? THREE.DoubleSide : THREE.FrontSide })); to.add(mesh); this.organs.push({ focus, mesh, tone }); return mesh; };
    const LR = S.y * 0.64; for (const s of [1, -1] as const) { const m = add(O.lung(s), 'lungs', '#D9607A', this.lungsAt); m.position.x = s * 0.27; } O.windpipe().forEach(g => add(g, 'lungs', '#E3B7A8', this.lungsAt));
    this.lungsAt.scale.setScalar(LR); this.lungsAt.position.set(0, C.y - S.y * 0.02, mid);
    add(O.stomach(), 'stomach', '#E2853F', this.stomachAt); this.stomachAt.scale.setScalar(0.105); this.stomachAt.position.set(0.018, chest.min.y - 0.075, (abs.max.z + mid) / 2 - 0.035);
    for (const s of [1, -1] as const) add(O.halfBrain(s), 'brain', '#E08FA6', this.brainAt); O.lowBrain().forEach(g => add(g, 'brain', '#C97790', this.brainAt));
    this.brainAt.scale.setScalar(head.depth * 0.42); this.brainAt.position.set(0, head.top - head.depth * 0.36, head.mid - 0.004);
    O.bandana(head.ring, 0, 0.034, -head.ring[Math.round(head.ring.length * 0.75)]).forEach(g => add(g, 'band', '#FFFFFF', this.bandAt)); this.bandAt.position.set(0, head.brow, head.mid);
    this.root.add(this.lungsAt, this.stomachAt, this.brainAt, this.bandAt); void inner;
    this.rig = new Rig(this.at); this.bandHome.copy(this.bandAt.position);
    for (const m of this.meshes) { this.rig.dress(m.material, m.parent === this.root ? m.position.clone() : m.position.clone().add(this.at)); m.frustumCulled = false; } this.strike(REST);
    const rim = new THREE.DirectionalLight(0xffffff, 0.9); rim.position.set(-2, 1.5, -2.5); this.scene.add(rim);
    this.spots = { all: { y: 0.15, zoom: 0.8 }, muscles: { y: 0.15, zoom: 0.8 }, lungs: { y: C.y - 0.02, zoom: 2.7 }, stomach: { y: this.stomachAt.position.y + 0.02, zoom: 3.1 }, brain: { y: head.top - 0.12, zoom: 4.4 }, band: { y: head.top - 0.13, zoom: 4.2 } };
  }
  /** The next dance or pose. He keeps going for a while, then holds a pose so the phone can rest. */
  next(start = Math.max(0, this.turnNo) + (this.turnNo < 0 ? 0 : 1), fresh = true) {
    const now = Date.now(); this.from = this.pose; this.turnNo = start; this.began = now; if (fresh) this.until = now + 45000; if (this.still) this.strike(this.move.at(0.5)); this.onMove(this.move); this.draw();
  }
  private get move(): Move { return this.still ? POSES[Math.max(0, this.turnNo) % POSES.length] : ORDER[Math.max(0, this.turnNo) % ORDER.length]; }
  /** True while he is moving. */
  private perform(): boolean {
    const whole = this.focus === 'all' || this.focus === 'muscles', now = Date.now(); if (this.still && whole) return false;
    if (!whole) { if (this.pose === REST) return false; const k = this.still ? 1 : (now - this.began) / 450; this.strike(k >= 1 ? REST : blend(this.from, REST, k)); return k < 1; }
    let b = (now - this.began) / BEAT; const done = b >= beatsOf(this.move);
    if (done && (now < this.until || this.move.dance)) { this.next(this.turnNo + 1, false); b = 0; } const p = this.move.at(done && b ? beatsOf(this.move) : b); this.strike(b < 1 ? blend(this.from, p, b) : p); return !(done && b);
  }
  strike(p: Pose) { this.pose = p; this.rig.set(p); this.rig.follow(this.bandAt, this.bandHome); }
  /** Where the head is and how far it reaches in 64 directions at brow height. */
  private head() {
    const m = this.meshes.find(x => x.userData.key === '_animal')!, p = m.geometry.attributes.position, c = m.position, N = 64, brow = c.y + 0.041, depth = 0.19, ring = new Array<number>(N).fill(0); let top = -9;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + c.y, z = p.getZ(i); top = Math.max(top, y); if (Math.abs(y - brow) < 0.02) { const a = Math.atan2(z, x), k = ((Math.round((a / (Math.PI * 2)) * N) % N) + N) % N; for (const d of [-1, 0, 1]) ring[(k + d + N) % N] = Math.max(ring[(k + d + N) % N], Math.hypot(x, z)); } }
    return { top, mid: c.z, depth, brow, ring: ring.map((_, i) => (ring[(i + N - 1) % N] + ring[i] * 2 + ring[(i + 1) % N]) / 4 + 0.001) };
  }
  size(w: number, h: number) { super.size(w, h); this.far = this.cam.position.z; this.place(); }
  live(life: Life, t: Theme, focus: Focus, still: boolean) {
    const first = !this.life, moved = this.focus !== focus || this.still !== still; this.life = life; this.theme = t; this.focus = focus; this.still = still; if (moved || first) { this.from = this.pose; this.began = Date.now(); this.until = this.began + 45000; if (focus === 'all' || focus === 'muscles') this.next(first ? 0 : this.turnNo); } this.aim = this.spots[focus]; if (first || still) this.eye = { ...this.aim };
    for (const [m, b] of this.base) { const g = life.muscles[(m.userData as { key: string }).key] ?? 0; if (g === b.g) continue; b.g = g; const p = m.geometry.attributes.position as THREE.BufferAttribute, a = p.array as Float32Array, d = b.amount * (g - START); for (let i = 0; i < b.k.length; i++) for (let j = 0; j < 3; j++) a[i * 3 + j] = b.p[i * 3 + j] + b.n[i * 3 + j] * d * b.k[i]; p.needsUpdate = true; }
    const inside = focus === 'lungs' || focus === 'brain' || focus === 'stomach', pale = new THREE.Color(t.flesh), alive = new THREE.Color(t.dark ? '#C4513F' : '#B8432F'), bone = new THREE.Color(t.dark ? '#7C888C' : '#E9EDEA'), skin = new THREE.Color(t.dark ? '#5A5F60' : '#C9CDCB');
    for (const m of this.meshes) {
      const { key, deep } = m.userData, support = key[0] === '_', mat = m.material, bones = key.includes('skeleton'); m.visible = support ? !inside || !bones || focus === 'stomach' || focus === 'lungs' : !deep || (!inside && /infraspinatus|teres/.test(key));
      mat.color.copy(support ? (bones ? bone : skin) : pale).lerp(alive, support ? 0 : Math.min(1, (life.muscles[key] ?? 0) * 1.15) * 0.92);
      if (m.userData.tint) mat.color.set(m.userData.tint[t.dark ? 1 : 0]);
      const o = inside ? (bones ? 0.1 : 0.12) : 1, fade = o < 1; if (mat.transparent !== fade) { mat.transparent = fade; mat.needsUpdate = true; } mat.opacity = o; mat.depthWrite = !fade; m.renderOrder = fade ? 3 : 1;
    }
    const grey = new THREE.Color(t.dark ? '#6B7477' : PALE);
    for (const o of this.organs) {
      if (o.focus === 'band') { o.mesh.visible = !!life.band && !inside; if (life.band) o.mesh.material.color.set(life.band); continue; }
      const part = life[o.focus as 'lungs' | 'brain' | 'stomach'], k = part.built <= 0 ? 0 : 0.25 + 0.75 * Math.min(1, part.built * 1.25), tone = new THREE.Color(o.tone);
      o.mesh.visible = focus === o.focus; o.mesh.material.color.copy(grey).lerp(tone, k); o.mesh.material.emissive.copy(tone).multiplyScalar(0.32 * part.now * k);
    }
    this.wire(life.brain, t); if (this.timer) clearTimeout(this.timer); this.timer = null; this.draw();
  }
  private wire(b: { built: number; now: number }, t: Theme) {
    if (this.net) { this.brainAt.remove(this.net, this.dots!); this.net.geometry.dispose(); this.net.material.dispose(); this.dots!.geometry.dispose(); this.dots!.material.dispose(); this.net = this.dots = null; }
    const l = O.threads(Math.round(150 * Math.min(1, b.built * 1.1))); if (!l.length || this.focus !== 'brain') return;
    const pos = l.flatMap(x => [x.from.x, x.from.y, x.from.z, x.to.x, x.to.y, x.to.z]), color = t.dark ? '#FFE9A8' : '#FFF3C4', g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.net = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5 })); this.dots = new THREE.Points(g.clone(), new THREE.PointsMaterial({ color, size: 0.0052, transparent: true, opacity: 0.9 })); this.net.renderOrder = this.dots.renderOrder = 2; this.brainAt.add(this.net, this.dots);
  }
  private place() { this.cam.position.y = this.eye.y; this.cam.position.z = this.far / this.eye.zoom; this.cam.updateProjectionMatrix(); }
  /** Breathing, and the camera moving in. About 30 pictures a second, and none at all when the phone asks for less motion. */
  protected before(): boolean {
    const dy = this.aim.y - this.eye.y, dz = this.aim.zoom - this.eye.zoom, near = Math.abs(dy) < 0.001 && Math.abs(dz) < 0.004; if (near) this.eye = { ...this.aim }; else { const now = Date.now(), k = 1 - Math.exp(-Math.min(250, Math.max(8, now - this.last)) / 95); this.last = now; this.eye.y += dy * k; this.eye.zoom += dz * k; } this.place();
    const l = this.life; if (!l) return false; const moving = this.perform(); if (this.still) return !near;
    const s = (Date.now() - this.t0) / 1000, breath = Math.sin(s * (Math.PI * 2) / (3.4 + 1.8 * l.lungs.built)) * 0.5 + 0.5, deep = (0.018 + 0.075 * l.lungs.built) * breath, L = this.lungsAt.children; for (let i = 0; i < 2; i++) L[i].scale.set(1 + deep * 1.15, 1 + deep * 0.7, 1 + deep * 1.3);
    this.stomachAt.rotation.z = Math.sin(s * 0.9) * 0.02; const q = 1 + 0.02 * Math.sin(s * 1.3) * (0.3 + l.stomach.now); this.stomachAt.children[0].scale.set(q, 1, q);
    if (this.net) { this.net.material.opacity = 0.22 + 0.5 * l.brain.now * (0.6 + 0.4 * Math.sin(s * 2.2)); this.dots!.material.opacity = 0.35 + 0.6 * l.brain.now * (0.6 + 0.4 * Math.sin(s * 3.1 + 1)); }
    return !near || moving;
  }
  /** Keeps it alive between touches. Slower on the whole body, where only the chest moves. */
  protected done(busy: boolean) { if (busy || this.still || this.dead || this.timer) return; if (this.focus === 'all' || this.focus === 'muscles' || this.focus === 'band') return; this.timer = setTimeout(() => { this.timer = null; this.draw(); }, 33); }
  free() { if (this.timer) clearTimeout(this.timer); super.free(); this.organs.forEach(o => { o.mesh.geometry.dispose(); o.mesh.material.dispose(); }); this.net?.geometry.dispose(); }
}
/** 1 in the middle of a muscle and 0 at its ends, so tendons stay thin and nothing lifts off the bone. */
function belly(p: Float32Array): Float32Array {
  const n = p.length / 3, c = [0, 0, 0], k = new Float32Array(n); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) c[j] += p[i * 3 + j] / n;
  const m = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) { const x = p[i * 3] - c[0], y = p[i * 3 + 1] - c[1], z = p[i * 3 + 2] - c[2]; m[0] += x * x; m[1] += x * y; m[2] += x * z; m[3] += y * y; m[4] += y * z; m[5] += z * z; }
  let v = [0.5, 1, 0.3]; for (let i = 0; i < 24; i++) { const w = [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[1] * v[0] + m[3] * v[1] + m[4] * v[2], m[2] * v[0] + m[4] * v[1] + m[5] * v[2]], l = Math.hypot(...w) || 1; v = w.map(x => x / l); }
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { const d = p[i * 3] * v[0] + p[i * 3 + 1] * v[1] + p[i * 3 + 2] * v[2]; k[i] = d; lo = Math.min(lo, d); hi = Math.max(hi, d); }
  for (let i = 0; i < n; i++) k[i] = Math.sin(Math.PI * Math.min(1, Math.max(0, (k[i] - lo) / (hi - lo || 1)))) ** 0.8; return k;
}
