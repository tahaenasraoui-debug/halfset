import * as THREE from 'three';
import { PUFF, withHead, type BodyData, type Whole } from './bodyFile';
import { Rig } from './rig';
import type { Theme } from './theme';

/** How one muscle, bone piece or bit of the head looks now. `a` under 1 is see-through. */
export interface Look { key: string; deep: boolean; tint?: [string, string]; on: boolean; r: number; g: number; b: number; a: number; /** How far it swells, 1 is all the way. */ big: number }
const pick3 = new THREE.Color();
/** The whole man is one piece with a color for each point, so a picture takes one or two drawing orders instead of one per muscle. That is what a slow phone needs most. */
export class BodyScene {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20); root = new THREE.Group(); looks: Look[]; rig: Rig;
  /** Where the model's own zero point sits in the body. */
  at = new THREE.Vector3(); yaw = 0; target = 0; frame = 0; dead = false; h: number; whole: Whole;
  /** The fewest milliseconds between two pictures. 0 is as fast as the phone can. */
  gap = 0; /** Told how long each picture took while he was moving. */ onPace: (ms: number) => void = () => {};
  private solid: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>; private ghost: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private color: Uint16Array; private puff: Float32Array; private index: Uint32Array | Uint16Array; private was = ''; private drawn: string[]; private grown: number[]; private lastAt = 0;
  constructor(protected r: THREE.WebGLRenderer, data: BodyData, private after: () => void, tier = 0) {
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x7a8488, 1.7));
    const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(1.5, 2.5, 3); this.scene.add(key);
    const w = this.whole = withHead(data, tier); this.at.fromArray(data.at); this.h = data.h; this.rig = new Rig(this.at);
    this.looks = w.parts.map(p => ({ key: p.key, deep: 'deep' in p && p.deep, ...('tint' in p ? { tint: p.tint } : {}), on: true, r: 1, g: 1, b: 1, a: 1, big: 0 })); this.drawn = this.looks.map(() => ''); this.grown = this.looks.map(() => 0);
    this.color = new Uint16Array(w.count * 4).fill(65535); this.puff = new Float32Array(w.count); this.index = new (w.idx.constructor as new (n: number) => Uint16Array)(w.idx.length);
    const attrs = { position: new THREE.BufferAttribute(w.pos, 3, true), normal: new THREE.BufferAttribute(w.nor, 3, true), bone: new THREE.BufferAttribute(w.bone, 4), pull: new THREE.BufferAttribute(w.pull, 4, true), color: new THREE.BufferAttribute(this.color, 4, true), puff: new THREE.BufferAttribute(this.puff, 1) }, index = new THREE.BufferAttribute(this.index, 1);
    const mesh = (ghost: boolean) => { const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(attrs)) g.setAttribute(n, a); g.setIndex(index); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true, transparent: ghost, depthWrite: !ghost, forceSinglePass: true })); this.rig.dress(m.material); m.frustumCulled = false; m.renderOrder = ghost ? 3 : 1; this.root.add(m); return m; };
    this.solid = mesh(false); this.ghost = mesh(true); this.scene.add(this.root);
  }
  get keys(): string[] { return [...new Set(this.looks.map(l => l.key))]; }
  protected tone(l: Look, c: THREE.Color) { l.r = c.r; l.g = c.g; l.b = c.b; }
  /** Sends what changed in the looks to the drawing surface, and nothing else. */
  protected refresh() {
    const { parts, idx, data, head } = this.whole, paint = data.paint, first = head.v - 2 * data.vBody; let colors = false, sizes = false;
    this.looks.forEach((l, n) => {
      const p = parts[n], id = `${l.r},${l.g},${l.b},${l.a}`;
      if (l.on && id !== this.drawn[n]) { this.drawn[n] = id; colors = true; const c = this.color, r = Math.min(1, l.r) * 65535, g = Math.min(1, l.g) * 65535, b = Math.min(1, l.b) * 65535, a = l.a * 65535, own = p.v >= data.vBody; for (let i = p.v, end = p.v + p.vn; i < end; i++) { const q = (i + first) * 3, o = i * 4; if (own) { c[o] = (r * paint[q]) / 65535; c[o + 1] = (g * paint[q + 1]) / 65535; c[o + 2] = (b * paint[q + 2]) / 65535; } else { c[o] = r; c[o + 1] = g; c[o + 2] = b; } c[o + 3] = a; } }
      if (l.big !== this.grown[n] && p.v < data.vBody) { this.grown[n] = l.big; const k = (l.big * PUFF) / 65535; for (let i = p.v, end = p.v + p.vn; i < end; i++) this.puff[i] = data.puff[i] * k; sizes = true; }
    });
    const g = this.solid.geometry; if (colors) g.attributes.color.needsUpdate = true; if (sizes) g.attributes.puff.needsUpdate = true;
    const now = this.looks.map(l => (!l.on ? '0' : l.a < 1 ? '1' : '2')).join(''); if (now === this.was) return; this.was = now;
    let k = 0; const lay = (want: string) => { const from = k; parts.forEach((p, n) => { if (now[n] === want) { this.index.set(idx.subarray(p.i, p.i + p.in), k); k += p.in; } }); return [from, k - from] as const; }, a = lay('2'), b = lay('1');
    g.index!.needsUpdate = true; g.setDrawRange(...a); this.ghost.geometry.setDrawRange(...b); this.solid.visible = a[1] > 0; this.ghost.visible = b[1] > 0;
  }
  size(w: number, h: number) { this.r.setSize(w, h, false); this.cam.aspect = w / h; const t = Math.tan((this.cam.fov * Math.PI) / 360); this.cam.position.z = Math.max(this.h / 2, (this.h * 0.52) / 2 / this.cam.aspect) / t * 1.06; this.cam.updateProjectionMatrix(); this.draw(); }
  /** heat: muscle key to 0..1. xray fades the outer layer so deep muscles can be seen. */
  paint(heat: Record<string, number>, t: Theme, xray: boolean) {
    const base = new THREE.Color(t.flesh), hot = new THREE.Color(t.hot), bone = new THREE.Color(t.dark ? '#7C888C' : '#E9EDEA');
    for (const l of this.looks) {
      const v = heat[l.key] ?? 0, support = l.key[0] === '_', bones = support && l.key.includes('skeleton'); l.on = support || !l.deep || v > 0;
      if (l.tint) pick3.set(l.tint[t.dark ? 1 : 0]); else pick3.copy(bones ? bone : base).lerp(hot, v > 0 ? 0.22 + 0.78 * Math.min(1, v) : 0); this.tone(l, pick3); l.a = xray && v === 0 && !bones ? 0.16 : 1;
    }
    this.refresh(); this.draw();
  }
  turn(to: number, now = false) { this.target = to; if (now) this.yaw = to; this.draw(); }
  draw = () => { if (!this.frame && !this.dead) this.frame = requestAnimationFrame(this.tick); };
  /** For a scene that moves by itself. True while it has not settled. */
  protected before(): boolean { return false; }
  protected done(_busy: boolean) {}
  private busy = false;
  private tick = () => {
    this.frame = 0; if (this.dead) return; const now = Date.now(), since = now - this.lastAt; if (this.busy && since < this.gap - 4) return this.draw(); if (this.busy) this.onPace(since); this.lastAt = now; const moving = this.before();
    const d = this.target - this.yaw; this.yaw = Math.abs(d) < 0.004 ? this.target : this.yaw + d * (1 - 0.8 ** Math.min(6, Math.max(1, since / 16.7)));
    this.root.rotation.y = this.yaw; this.r.render(this.scene, this.cam); this.after();
    this.busy = moving || this.yaw !== this.target; if (this.busy) this.draw(); this.done(this.busy);
  };
  /** Which muscle is under a finger. Looks inside a muscle only when the finger is over the box around it. */
  pick(x: number, y: number): string | null {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.cam); const l = ray.ray.applyMatrix4(this.root.matrixWorld.clone().invert()), { parts, idx, pos } = this.whole, box = new THREE.Box3(), hit = new THREE.Vector3(), v = [0, 1, 2].map(() => new THREE.Vector3()); let near = Infinity, found: string | null = null;
    parts.forEach((p, n) => {
      const s = this.looks[n]; if (!s.on || s.a < 1) return; if ('lo' in p) { box.min.fromArray(p.lo); box.max.fromArray(p.hi); if (!l.intersectsBox(box)) return; }
      for (let i = p.i; i < p.i + p.in; i += 3) { for (let j = 0; j < 3; j++) v[j].fromArray(pos, idx[i + j] * 3).divideScalar(32767); if (!l.intersectTriangle(v[0], v[1], v[2], false, hit)) continue; const d = hit.distanceToSquared(l.origin); if (d < near) { near = d; found = p.key; } }
    });
    return found && found[0] !== '_' ? found : null;
  }
  free() { this.dead = true; if (this.frame) cancelAnimationFrame(this.frame); for (const m of [this.solid, this.ghost]) { m.material.dispose(); m.geometry.dispose(); } this.r.dispose(); }
}
